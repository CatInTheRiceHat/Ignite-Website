<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * Connect a public sign-up to the pre-made account its owner never managed to open.
 *
 * Staff accounts are made ahead of time with the email address on file. Someone who cannot get into
 * theirs tends to sign up again with another address, which leaves a second, empty account. When the
 * sign-up name matches exactly one account that has never been signed in to, that account takes the
 * new email address and password instead, and no second account is created.
 *
 * The match is by name alone, so this hands the pre-made account to whoever types that name. It is
 * limited to never-used, non-administrator accounts, and site administrators are told about each one.
 */
final class signup_merge {
    /** The scheduled task that mails generated passwords; it rewrites a pending account's password. */
    private const PASSWORD_TASK = '\core\task\send_new_user_passwords_task';

    /** Sign-up page entry point: called once the form is valid, before Moodle creates an account. */
    public static function handle(\stdClass $data): void {
        global $SCRIPT, $PAGE, $OUTPUT;

        // Only the sign-up page can explain what happened; app and service sign-ups stay native.
        if ($SCRIPT !== '/login/signup.php' || !get_config('local_ignite_signup', 'mergesignups')) {
            return;
        }
        $account = self::merge($data);
        if (!$account) {
            return;
        }
        // No account was made here, so a friend's invite link must not wait for the next one.
        if (is_callable([\local_ignite\referral_signup::class, 'forget'])) {
            \local_ignite\referral_signup::forget();
        }
        $PAGE->set_title(get_string('signupmerged_title', 'local_ignite_signup'));
        $PAGE->set_heading($PAGE->course->fullname);
        echo $OUTPUT->header();
        // Ends the request here, so the native sign-up never creates the duplicate.
        notice(get_string('signupmerged_notice', 'local_ignite_signup', s($account->email)),
            new \moodle_url('/login/index.php'));
    }

    /**
     * Give the matching pre-made account the sign-up's email address and password.
     *
     * @param \stdClass $data validated sign-up form data, with the password as typed
     * @return \stdClass|null the updated account, or null when there is nothing safe to connect
     */
    public static function merge(\stdClass $data): ?\stdClass {
        global $CFG, $DB;
        require_once($CFG->dirroot . '/user/lib.php');

        $first = self::normalise((string)($data->firstname ?? ''));
        $last = self::normalise((string)($data->lastname ?? ''));
        $email = trim((string)($data->email ?? ''));
        $password = (string)($data->password ?? '');
        if ($first === '' || $last === '' || $password === '' || !validate_email($email)) {
            return null;
        }

        // A name held by nobody, or shared by several people, says nothing about whose account this is.
        $matches = $DB->get_records_select('user',
            'deleted = 0 AND LOWER(TRIM(firstname)) = ? AND LOWER(TRIM(lastname)) = ?',
            [$first, $last], 'id', '*', 0, 2);
        if (count($matches) !== 1) {
            return null;
        }
        $account = reset($matches);
        if (!self::is_unused_premade($account) ||
                $DB->record_exists_select('user', 'deleted = 0 AND id <> ? AND LOWER(email) = ?',
                    [$account->id, \core_text::strtolower($email)])) {
            return null;
        }

        $lock = null;
        if (get_user_preferences('create_password', null, $account->id)) {
            // Cron may be part-way through mailing this account a generated password, and would
            // overwrite the one being set here. Wait for that run rather than race it.
            $lock = \core\lock\lock_config::get_lock_factory('cron')->get_lock(self::PASSWORD_TASK, 20);
            if (!$lock) {
                return null;
            }
        }
        $previousemail = $account->email;
        try {
            $transaction = $DB->start_delegated_transaction();
            foreach (['create_password', 'auth_forcepasswordchange', 'login_failed_count_since_success'] as $name) {
                unset_user_preference($name, $account);
            }
            user_update_user((object)['id' => $account->id, 'email' => $email], false, true);
            $account = $DB->get_record('user', ['id' => $account->id], '*', MUST_EXIST);
            update_internal_user_password($account, $password);
            user_add_password_history((int)$account->id, $password);
            $transaction->allow_commit();
        } finally {
            if ($lock) {
                $lock->release();
            }
        }

        self::notify_admins($account, $previousemail);
        return $account;
    }

    /** A staff-made account that is open for use and that nobody has ever signed in to. */
    private static function is_unused_premade(\stdClass $account): bool {
        global $CFG;

        return $account->auth === 'manual' && $account->confirmed && !$account->suspended &&
            (int)$account->mnethostid === (int)$CFG->mnet_localhost_id &&
            !$account->firstaccess && !$account->lastaccess && !$account->lastlogin && !$account->currentlogin &&
            !isguestuser($account) &&
            // Never hand over an account that can administer the site, its users or their roles.
            !has_any_capability(['moodle/site:config', 'moodle/user:update', 'moodle/role:assign'],
                \context_system::instance(), $account->id);
    }

    private static function normalise(string $name): string {
        return \core_text::strtolower(trim(preg_replace('/\s+/u', ' ', $name)));
    }

    /** Leave site administrators a record of the change, including the address that was replaced. */
    private static function notify_admins(\stdClass $account, string $previousemail): void {
        $detail = (object)['name' => fullname($account), 'username' => $account->username,
            'old' => $previousemail, 'new' => $account->email];
        foreach (get_admins() as $admin) {
            $message = new \core\message\message();
            $message->component = 'local_ignite_signup';
            $message->name = 'signupmerged';
            $message->courseid = SITEID;
            $message->notification = 1;
            $message->userfrom = \core_user::get_noreply_user();
            $message->userto = $admin;
            $message->subject = get_string('signupmerged_subject', 'local_ignite_signup', $detail);
            $message->smallmessage = $message->subject;
            $message->fullmessage = get_string('signupmerged_body', 'local_ignite_signup', $detail);
            $message->fullmessageformat = FORMAT_PLAIN;
            $message->fullmessagehtml = text_to_html($message->fullmessage, false, false, true);
            $message->contexturl = (new \moodle_url('/user/profile.php', ['id' => $account->id]))->out(false);
            $message->contexturlname = $detail->name;
            try {
                message_send($message);
            } catch (\Throwable $error) {
                // The account is already connected; a missed notice must not turn that into an error page.
                error_log('Ignite staff imports: could not notify an administrator about a connected sign-up.');
            }
        }
    }
}