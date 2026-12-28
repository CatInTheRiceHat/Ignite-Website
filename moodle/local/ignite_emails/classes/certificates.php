<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_emails;

defined('MOODLE_INTERNAL') || die();

/**
 * The course completion email, with the certificate attached: one for each course a student finishes. The Ignite plugin
 * (\local_ignite\certificate) knows who has earned a certificate and draws it.
 *
 * The words and pictures are Email Studio's "Course completion congratulations" starter, drawn into mail/certificate.json
 * by scripts/build-welcome-emails.ts, see mail.
 */
final class certificates {
    /** When someone was sent the certificate for a course, with the course's id at the end of the name. Nobody gets the same one twice. */
    public const SENT = 'local_ignite_emails_certificate_';
    /** Work handed in last still needs its grade, which can change the one on the certificate. Wait for it no longer than this. */
    public const WAIT = 3 * DAYSECS;
    /** At most this many go out in a run. This many refusals in a row mean the mail server is down. */
    public const AT_ONCE = 20;
    public const GIVE_UP = 3;

    /** Note who has finished a course since the last run, then send the emails that are due. Returns how many went out. */
    public static function run(int $last): int {
        global $DB;
        if (!class_exists(\local_ignite\certificate::class) || !\local_ignite\access::enabled('certificates')) {
            return 0;
        }
        \local_ignite\certificate::look(max(0, $last - 10 * MINSECS));
        if (!get_config('local_ignite_emails', 'certificate')) {
            return 0;
        }
        $earned = \local_ignite\certificate::EARNED;
        $due = $DB->get_records_sql("SELECT p.id, p.userid, p.name, p.value
               FROM {user_preferences} p JOIN {user} u ON u.id = p.userid
              WHERE " . $DB->sql_like('p.name', ':earned') . " AND u.confirmed = 1 AND u.deleted = 0 AND u.suspended = 0
                    AND NOT EXISTS (SELECT 1 FROM {user_preferences} s WHERE s.userid = p.userid AND s.name = " .
                        $DB->sql_concat("'" . self::SENT . "'", $DB->sql_substr('p.name', strlen($earned) + 1)) . ")
           ORDER BY p.id", ['earned' => $DB->sql_like_escape($earned) . '%']);
        $sent = $refused = 0;
        foreach ($due as $one) {
            $course = $DB->get_record('course', ['id' => (int)substr($one->name, strlen($earned))]);
            $user = \core_user::get_user($one->userid);
            if (!$course || !validate_email($user->email) || ((int)$one->value > time() - self::WAIT &&
                    !\local_ignite\certificate::graded((int)$course->id, (int)$user->id))) {
                continue;
            }
            $accepted = self::send($user, $course);
            $sent += (int)($accepted === true);
            $refused = $accepted === false ? $refused + 1 : 0;
            if ($sent >= self::AT_ONCE || $refused >= self::GIVE_UP) {
                break;
            }
        }
        \core\cron::setup_user();
        return $sent;
    }

    /**
     * Whether the mail server took the email, or null when there is no certificate to send. Marked as sent just before it
     * goes, so a crash can lose one but can never send it twice.
     */
    private static function send(\stdClass $user, \stdClass $course): ?bool {
        global $CFG;
        // The grade on it is the one the student sees, so the certificate is drawn as the student.
        \core\cron::setup_user($user);
        if (!$certificate = \local_ignite\certificate::file($course)) {
            return null;
        }
        $path = make_request_directory() . '/certificate.pdf';
        file_put_contents($path, $certificate['content']);
        $email = mail::compose('certificate', ['first_name' => mail::name((string)$user->firstname),
            'course_name' => content_to_text(format_string($course->fullname), false), 'dashboard_link' => $CFG->wwwroot . '/my/']);
        $mark = self::SENT . $course->id;
        set_user_preference($mark, time(), (int)$user->id);
        if (email_to_user($user, \core_user::get_support_user(), $email['subject'], $email['text'], $email['html'], $path,
                $certificate['name'], false, mail::REPLY_TO, 'Ignite Education')) {
            return true;
        }
        unset_user_preference($mark, (int)$user->id); // Refused by the mail server: tried again on the next run.
        return false;
    }
}
