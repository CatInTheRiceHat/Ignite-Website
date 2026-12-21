<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sharedemail;

defined('MOODLE_INTERNAL') || die();

/**
 * Sign-in by email for accounts that share an address, such as brothers and sisters on a parent's email.
 *
 * Moodle signs someone in by email only when exactly one account has that address. When a few do, this finds
 * the one account the typed password fits and hands its username to Moodle's own sign-in, which then checks
 * the password, the account and everything else as it always does. So this never signs anyone in: the most it
 * does is swap the typed email for a username before the login page reads its form.
 *
 * When the password fits no account, or more than one, the form is left as typed and Moodle answers with its
 * usual "Invalid login" message. Nothing says which of the two happened: a notice such as "that password fits
 * two accounts" would tell one child that it is also their brother's or sister's password.
 *
 * It fails towards Moodle's own behaviour: switched off, or with anything out of the ordinary, it changes nothing.
 */
final class resolver {
    /** An address with more accounts than this is left to usernames, so one request tests only a few passwords. */
    public const MOST = 10;

    /** The sign-in methods whose passwords Moodle keeps itself. */
    public const AUTHS = ['manual', 'email'];

    /** Hook: the start of every page. Acts only when the login form is sent. */
    public static function before_login(\core\hook\after_config $hook): void {
        global $SCRIPT;
        if (($SCRIPT ?? '') !== '/login/index.php' || ($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
            return;
        }
        try {
            $username = self::username_for($_POST['username'] ?? null, $_POST['password'] ?? null, $_POST['logintoken'] ?? null);
        } catch (\Throwable $problem) {
            error_log('local_ignite_sharedemail left a sign-in to Moodle: ' . get_class($problem));
            return;
        }
        if ($username !== null) {
            $_POST['username'] = $username;
        }
    }

    /**
     * The username to sign in with, when the typed text is an address that a few accounts share and the typed
     * password fits exactly one of them. Null leaves the form as typed.
     *
     * @param mixed $typed what was typed as the username
     * @param mixed $password what was typed as the password
     * @param mixed $token the login token the form carried
     */
    public static function username_for($typed, #[\SensitiveParameter] $password, $token): ?string {
        global $CFG, $DB, $PAGE;
        if (!get_config('local_ignite_sharedemail', 'enabled') || empty($CFG->authloginviaemail)) {
            return null;
        }
        if (!is_string($typed) || !is_string($password) || $password === '' || (isloggedin() && !isguestuser())) {
            return null;
        }
        if (!function_exists('login_attempt_failed')) {
            require_once($CFG->libdir . '/authlib.php');
        }
        // Moodle tests a password only for a request that carries this visit's login token, and only after the
        // login CAPTCHA when there is one. Keep to that: no token, or a CAPTCHA to answer, and nothing is tested here.
        if (login_captcha_enabled() || !self::token_matches($token)) {
            return null;
        }
        $typed = trim(\core_text::strtolower($typed));
        $email = clean_param($typed, PARAM_EMAIL);
        if ($typed === '' || $email === '') {
            return null;
        }
        $here = ['mnethostid' => $CFG->mnet_localhost_id];
        if ($DB->record_exists('user', ['username' => $typed] + $here)) {
            return null; // It is somebody's username, and Moodle looks for a username first.
        }
        // Whole rows: when Moodle locks an account after repeated failures it writes to its owner, by name and address.
        $accounts = $DB->get_records_select('user', 'mnethostid = :mnethostid AND LOWER(email) = LOWER(:email) AND deleted = 0',
            $here + ['email' => $email], 'id', '*', 0, self::MOST + 1);
        if (count($accounts) < 2 || count($accounts) > self::MOST) {
            return null; // One account: Moodle signs it in by email itself. Too many: usernames only.
        }
        $open = array_filter($accounts, static fn(\stdClass $account): bool => self::can_sign_in($account));
        $fits = array_filter($open, static fn(\stdClass $account): bool => self::fits($password, (string)$account->password));
        if (count($fits) === 1) {
            return reset($fits)->username;
        }
        if (!$fits && $open) {
            // A wrong password counts against every account it was tried on, as it does for one account, so the
            // lockout after repeated failures cannot be sidestepped by typing the shared address. Locking an
            // account writes to its owner, which needs the page's context: the login page sets this same one next.
            $PAGE->set_context(\context_system::instance());
            foreach ($open as $account) {
                login_attempt_failed($account);
            }
        }
        return null;
    }

    /** Whether Moodle would get as far as testing a password for this account. */
    private static function can_sign_in(\stdClass $account): bool {
        $auth = empty($account->auth) ? 'manual' : $account->auth;
        return empty($account->suspended) && in_array($auth, self::AUTHS, true) && is_enabled_auth($auth)
            && !login_is_lockedout($account);
    }

    /**
     * Whether the password is the account's. The same test as Moodle's validate_internal_user_password(), without
     * its side effect of saving a fresh hash: only Moodle's own sign-in, which follows, changes anything.
     */
    private static function fits(#[\SensitiveParameter] string $password, string $hash): bool {
        if ($hash === '' || $hash === AUTH_PASSWORD_NOT_CACHED || exceeds_password_length($password)) {
            return false;
        }
        foreach (array_merge([''], array_values(get_password_peppers())) as $pepper) {
            if (password_verify($password . $pepper, $hash)) {
                return true;
            }
        }
        return false;
    }

    /** Whether the form carried this visit's login token, on a site that asks for one. */
    private static function token_matches($token): bool {
        global $CFG;
        if (!empty($CFG->alternateloginurl) || !empty($CFG->disablelogintoken)) {
            return true; // Moodle asks for no token on such a site.
        }
        $current = \core\session\manager::get_login_token();
        return is_string($token) && is_string($current) && $current !== '' && hash_equals($current, $token);
    }
}
