<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_emails;

defined('MOODLE_INTERNAL') || die();

/**
 * The "Finish your account" email: one reminder, an hour after someone made an account with Google or Microsoft and
 * stopped before answering the sign-up questions. Someone who signs up by email answers them on the form itself.
 *
 * The words and pictures are the email of that name in the Hub's Email Studio. A copy of it is kept in
 * server/email/finish-account.json and drawn into mail/finish.json by scripts/build-welcome-emails.ts, so a change
 * made in Email Studio reaches people only after that copy is renewed, drawn again and deployed.
 */
final class reminder {
    /** When the reminder was sent. Anyone who has this never gets another, so its name must never change (see mail::QUEUED). */
    public const SENT = 'local_ignite_welcomemail_finish';
    /** Accounts made before this moment (2026-12-25 21:10:05 UTC) are left alone, unless the finishsince setting says otherwise. */
    public const SINCE = 1798233005;
    /** How long someone gets to finish by themselves. */
    public const WAIT = 3600;
    /** Someone seen this recently may be answering right now. */
    public const QUIET = 3600;
    /** One goes out in each run, and the task runs every minute. This many refusals in a row mean the mail server is down. */
    public const AT_ONCE = 1;
    public const GIVE_UP = 3;

    /** Send the reminders that are due. Returns how many went out. */
    public static function run(): int {
        if (!get_config('local_ignite_emails', 'finish')) {
            return 0;
        }
        $sent = $refused = $after = 0;
        while ($sent < self::AT_ONCE && $refused < self::GIVE_UP && ($user = self::next($after))) {
            $after = (int)$user->id;
            // The sign-up plugin has the last word on whether this person still has something to answer.
            if (!validate_email($user->email) ||
                    (class_exists('\local_ignite_signup\details') && !\local_ignite_signup\details::owes($user))) {
                continue;
            }
            if (self::send($user)) {
                $sent++;
                $refused = 0;
            } else {
                $refused++;
            }
        }
        return $sent;
    }

    /** The next person who is due a reminder, looked up one at a time so that nobody who has just finished gets one. */
    public static function next(int $after): ?\stdClass {
        global $DB;
        [$archetypes, $params] = $DB->get_in_or_equal(mail::STAFF_ARCHETYPES, SQL_PARAMS_NAMED, 'arch');
        $answered = $DB->sql_isnotempty('user_info_data', 'd.data', true, true);
        $found = $DB->get_records_sql(
            "SELECT u.*
               FROM {user} u
              WHERE u.id > :after AND u.auth = :auth AND u.confirmed = 1 AND u.deleted = 0 AND u.suspended = 0 AND u.emailstop = 0
                    AND u.timecreated >= :since AND u.timecreated <= :made AND u.lastaccess <= :seen
                    AND NOT EXISTS (SELECT 1 FROM {user_preferences} p WHERE p.userid = u.id AND p.name = :sent)
                    AND NOT EXISTS (SELECT 1 FROM {role_assignments} ra JOIN {role} r ON r.id = ra.roleid
                                     WHERE ra.userid = u.id AND r.archetype $archetypes)
                    AND NOT EXISTS (SELECT 1 FROM {user} o
                                      JOIN {user_info_data} d ON d.userid = o.id
                                      JOIN {user_info_field} f ON f.id = d.fieldid AND f.shortname = :grade
                                     WHERE o.deleted = 0 AND LOWER(o.email) = LOWER(u.email) AND $answered)
           ORDER BY u.id",
            $params + ['after' => $after, 'auth' => 'oauth2', 'since' => self::since(), 'made' => time() - self::WAIT,
                'seen' => time() - self::QUIET, 'sent' => self::SENT, 'grade' => 'grade'], 0, 1);
        return $found ? reset($found) : null;
    }

    /** Marked as sent just before it goes, so a crash can lose one but can never send it twice. */
    private static function send(\stdClass $user): bool {
        global $CFG;
        $stop = 'mailto:' . mail::REPLY_TO . '?subject=Unsubscribe';
        $email = mail::compose('finish', ['first_name' => mail::name((string)$user->firstname),
            'dashboard_link' => $CFG->wwwroot . '/my/', 'unsubscribe_link' => $stop]);
        $from = clone \core_user::get_support_user();
        $from->customheaders = ["List-Unsubscribe: <$stop>"];
        set_user_preference(self::SENT, time(), (int)$user->id);
        if (email_to_user($user, $from, $email['subject'], $email['text'], $email['html'], '', '', false,
                mail::REPLY_TO, 'Ignite Education')) {
            return true;
        }
        unset_user_preference(self::SENT, (int)$user->id); // Refused by the mail server: tried again on a later run.
        return false;
    }

    private static function since(): int {
        return (int)get_config('local_ignite_emails', 'finishsince') ?: self::SINCE;
    }
}