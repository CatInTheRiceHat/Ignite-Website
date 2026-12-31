<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_emails;

defined('MOODLE_INTERNAL') || die();

/**
 * The student and parent welcome emails, sent once, the first time a student is let in to the Hub.
 *
 * The words and pictures are Email Studio's "Student onboarding" and "Parent onboarding" starters, drawn ahead of
 * time into mail/student.json and mail/parent.json by scripts/build-welcome-emails.ts. A change to either
 * email reaches students only after that script has run and the plugin has been deployed again.
 */
final class mail {
    /**
     * When the emails were lined up for someone. This and SENT keep the names they had in Ignite Welcome Emails, the plugin
     * this was part of before: they are how the Hub knows who has had an email, so a new name would send every one again.
     */
    public const QUEUED = 'local_ignite_welcomemail_queued';
    /** When each email was sent. */
    public const SENT = ['student' => 'local_ignite_welcomemail_student', 'parent' => 'local_ignite_welcomemail_parent'];
    /** Where answers to these emails go. */
    public const REPLY_TO = 'contact@ignitefindyourfire.org';
    /** The kinds of role that make someone staff, the same ones the launch gate lets in early. */
    public const STAFF_ARCHETYPES = ['manager', 'coursecreator', 'editingteacher', 'teacher'];

    /** Someone has been let in to a page. Line their emails up if this is their first time. */
    public static function arrived(): void {
        global $USER, $SESSION;
        try {
            if (!get_config('local_ignite_emails', 'welcome') || !empty($SESSION->local_ignite_emails_checked) ||
                    self::flag('CLI_SCRIPT') || self::flag('WS_SERVER') || self::flag('AJAX_SCRIPT') ||
                    !isloggedin() || isguestuser() || \core\session\manager::is_loggedinas() || !self::launched()) {
                return;
            }
            // Someone who still owes sign-up answers is on the way to that page. It asks for the parent's address, so wait.
            if (class_exists('\local_ignite_signup\details') && \local_ignite_signup\details::owes($USER)) {
                return;
            }
            // Looked at once per sign-in, not on every page.
            $SESSION->local_ignite_emails_checked = true;
            if (get_user_preferences(self::QUEUED) || self::staff($USER)) {
                return;
            }
            set_user_preference(self::QUEUED, time());
            $task = new task\send();
            $task->set_component('local_ignite_emails');
            $task->set_custom_data((object)['userid' => (int)$USER->id]);
            \core\task\manager::queue_adhoc_task($task, true);
        } catch (\Throwable $error) {
            // The page must open even when an email cannot be lined up.
            error_log('Ignite welcome emails: could not line up the emails (' . get_class($error) . ').');
        }
    }

    /**
     * Send one student's emails. Each is marked as sent just before it goes, so a crash can lose one but can never
     * send it twice. One the mail server refuses is unmarked, and Moodle runs the task again later.
     */
    public static function send(int $userid): void {
        global $CFG;
        if ($userid <= 0 || !get_config('local_ignite_emails', 'welcome')) {
            if ($userid > 0) {
                unset_user_preference(self::QUEUED, $userid); // Switched off meanwhile: line them up again another day.
            }
            return;
        }
        $lock = \core\lock\lock_config::get_lock_factory('local_ignite_emails')->get_lock('user' . $userid, 10);
        if (!$lock) {
            throw new \RuntimeException('Another run is sending these welcome emails');
        }
        try {
            $user = \core_user::get_user($userid);
            if (!$user || $user->deleted || $user->suspended || !$user->confirmed) {
                return;
            }
            require_once($CFG->dirroot . '/user/profile/lib.php');
            $profile = profile_user_record($userid, false);
            $student = self::name((string)$user->firstname);
            $refused = [];
            foreach (self::people($user, $profile) as $kind => $person) {
                if (get_user_preferences(self::SENT[$kind], null, $userid)) {
                    continue;
                }
                $email = self::compose($kind, ['first_name' => $person['name'], 'student_name' => $student,
                    'dashboard_link' => $CFG->wwwroot . ($kind === 'student' ? '/my/' : '/')]);
                set_user_preference(self::SENT[$kind], time(), $userid);
                if (!email_to_user($person['to'], \core_user::get_support_user(), $email['subject'], $email['text'],
                        $email['html'], '', '', false, self::REPLY_TO, 'Ignite Education')) {
                    unset_user_preference(self::SENT[$kind], $userid);
                    $refused[] = $kind;
                }
            }
        } finally {
            $lock->release();
        }
        if ($refused) {
            throw new \RuntimeException('Not accepted by the mail server: ' . implode(', ', $refused));
        }
    }

    /** Who gets which email: the student, and the parent or guardian when the account names one. */
    private static function people(\stdClass $user, \stdClass $profile): array {
        $people = ['student' => ['to' => $user, 'name' => self::name((string)$user->firstname)]];
        $address = trim((string)($profile->parentemail ?? ''));
        if ($address !== '' && validate_email($address)) {
            $fullname = trim((string)($profile->parentname ?? ''));
            $people['parent'] = ['to' => self::stand_in($address), 'name' => self::first_name($fullname)];
        }
        return $people;
    }

    /**
     * A donor's gift code, which the Ignite plugin (\local_ignite\gifts) made once Givebutter confirmed the donation. The
     * words are drawn from server/email/giftCode.ts into mail/gift.json. Whether the mail server took it.
     */
    public static function gift(string $address, array $values): bool {
        $email = self::compose('gift', $values);
        return (bool)email_to_user(self::stand_in($address), \core_user::get_support_user(), $email['subject'], $email['text'],
            $email['html'], '', '', false, self::REPLY_TO, 'Ignite Education');
    }

    /**
     * One of the emails of Ignite Family Referrals, to a learner's parent or guardian. The Ignite plugin (\local_ignite\family_mail)
     * decides who gets which. The words are Email Studio's "Family referrals" starters, drawn into mail/family-*.json. $stop is the
     * page that ends these emails. Mail programs show their own unsubscribe button for it, which works with one press (RFC 8058).
     */
    public static function family(string $kind, string $address, array $values, string $stop): bool {
        $email = self::compose('family-' . $kind, $values + ['unsubscribe_link' => $stop]);
        $from = clone \core_user::get_support_user();
        $from->customheaders = ['List-Unsubscribe: <' . $stop . '>', 'List-Unsubscribe-Post: List-Unsubscribe=One-Click'];
        return (bool)email_to_user(self::stand_in($address), $from, $email['subject'], $email['text'],
            $email['html'], '', '', false, self::REPLY_TO, 'Ignite Education');
    }

    /** A parent or a donor has no Hub account, and Moodle's mailer only takes accounts. This one is never saved. */
    private static function stand_in(string $address): \stdClass {
        $person = (object)['id' => -99, 'username' => 'ignite-parent', 'email' => $address, 'auth' => 'manual',
            'mailformat' => 1, 'maildisplay' => 0, 'deleted' => 0, 'suspended' => 0, 'confirmed' => 1, 'emailstop' => 0];
        foreach (\core_user\fields::get_name_fields() as $field) {
            $person->$field = '';
        }
        return $person;
    }

    /** One email with this person's details in it. */
    public static function compose(string $kind, array $values): array {
        $file = dirname(__DIR__) . '/mail/' . $kind . '.json';
        $email = json_decode((string)file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
        $values['current_year'] = date('Y');
        $fill = static function(string $text, bool $html) use ($values, $email): string {
            $escape = static fn(string $value): string => $html ? htmlspecialchars($value, ENT_QUOTES) : $value;
            return preg_replace_callback('/\{\{\s*([A-Za-z_]\w*)\s*(?:\|([^{}]*))?\}\}/', static function(array $found) use ($values, $email, $escape): string {
                $value = trim((string)($values[$found[1]] ?? ''));
                if ($value !== '') {
                    return $escape($value);
                }
                // Words written after the bar were escaped with the rest of the page when the email was drawn.
                return isset($found[2]) ? trim($found[2]) : $escape((string)($email['fallbacks'][$found[1]] ?? ''));
            }, $text);
        };
        return ['subject' => $fill($email['subject'], false), 'html' => $fill($email['html'], true),
            'text' => $fill($email['text'], false)];
    }

    /**
     * A name that is safe to greet someone by, or nothing. Anyone can type anything as a name on the sign-up page,
     * and the parent's address too, so a web address or an advert must never reach a stranger as "Welcome, ...".
     */
    public static function name(string $typed): string {
        $name = trim((string)preg_replace('/\s+/u', ' ', $typed));
        return preg_match('/^(?!.*\.\p{L})\p{L}[\p{L}\p{M} \'’.\-]{0,39}$/u', $name) === 1 ? $name : '';
    }

    /** "Mary Smith" is greeted as Mary, and "Mrs. Smith" as Mrs. Smith. */
    public static function first_name(string $fullname): string {
        $name = self::name($fullname);
        return preg_match('/^(mr|mrs|ms|miss|mx|dr|prof)\b/i', $name) ? $name : explode(' ', $name)[0];
    }

    /** Whether students are let in yet, by the launch time on the login page. */
    private static function launched(): bool {
        $gate = '\local_ignite_signup\gate';
        $launch = class_exists($gate) ? $gate::launch() : null;
        return $launch === null || time() >= $launch->getTimestamp();
    }

    /** Whether someone works on the site rather than learning on it. */
    private static function staff(\stdClass $user): bool {
        global $DB;
        if (is_siteadmin($user)) {
            return true;
        }
        [$archetypes, $params] = $DB->get_in_or_equal(self::STAFF_ARCHETYPES, SQL_PARAMS_NAMED, 'arch');
        return $DB->record_exists_sql("SELECT 'x' FROM {role_assignments} ra JOIN {role} r ON r.id = ra.roleid
              WHERE ra.userid = :userid AND r.archetype $archetypes", $params + ['userid' => (int)$user->id]);
    }

    private static function flag(string $constant): bool {
        return defined($constant) && constant($constant);
    }
}