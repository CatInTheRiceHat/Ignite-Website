<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * Keeps a friend's invite code from the click on the link until the new account is made, with the sign-up form or with Google or
 * Microsoft. Nothing here may ever stop a sign-up or a sign-in, and nothing is said about whether a link was good.
 *
 * The code waits in a cookie of its own and not in Moodle's session. Moodle drops a visitor's session after a few quiet minutes,
 * and changes it when someone signs in.
 */
final class referral_signup {
    private const COOKIE = 'IgniteInvite';
    /** An invite link is good for a sign-up within a day. */
    private const KEEP = 86400;
    /** The pages that make an account for the visitor in front of them. */
    private const SIGNUP = ['/login/signup.php', '/auth/oauth2/login.php'];
    /** The box for a six-digit code on the sign-up page and on "Finish Your Account". local_ignite_signup draws it. */
    public const BOX = 'ignitecode';
    /** The sign-up form's question about who referred someone, by profile field short name. A six-digit code can be typed there. */
    private const FIELD = 'referredby';
    /** Unknown codes from one internet address in an hour. A whole school can share one, so links that work are not counted. */
    private const TRIES = 60;

    /** A visitor opened an invite link. The first good code stays until it is used or its day is over. */
    public static function arrive(string $code): void {
        if ($code !== '' && referrals::running() && !referrals::inviter(self::code())) {
            self::remember($code);
        }
    }

    /**
     * A visitor typed a code on the sign-up page and is about to leave for Google or Microsoft. It takes the place of a link's.
     * Returns false only for a code nobody has.
     */
    public static function choose(string $typed): bool {
        return !referrals::running() || self::remember(referrals::six($typed));
    }

    /** Keep a good code for the sign-up. Returns false for one nobody has; after too many of those none is looked up. */
    private static function remember(string $code): bool {
        $cache = \cache::make('local_ignite', 'referraltries');
        $key = sha1(get_site_identifier() . getremoteaddr());
        [$from, $tries] = $cache->get($key) ?: [time(), 0];
        if ($from < time() - 3600) {
            [$from, $tries] = [time(), 0];
        }
        if ($tries >= self::TRIES) {
            return true;
        }
        if (referrals::inviter($code)) {
            self::keep($code, time() + self::KEEP);
            return true;
        }
        $cache->set($key, [$from, $tries + 1]);
        return false;
    }

    private static function code(): string {
        return clean_param($_COOKIE[self::COOKIE] ?? '', PARAM_ALPHANUM);
    }

    private static function keep(string $code, int $until): void {
        global $CFG;
        if (!headers_sent()) {
            setcookie(self::COOKIE, $code, ['expires' => $until, 'path' => $CFG->sessioncookiepath, 'domain' => $CFG->sessioncookiedomain,
                'secure' => is_moodle_cookie_secure(), 'httponly' => true, 'samesite' => 'Lax']);
        }
    }

    /** The code is used up. */
    public static function forget(): void {
        if (isset($_COOKIE[self::COOKIE])) {
            unset($_COOKIE[self::COOKIE]);
            self::keep('', 1);
        }
    }

    /** Event: an account was made. Only one that a visitor just made for themselves can have been invited. */
    public static function created(\core\event\user_created $event): void {
        global $SCRIPT;
        if (!in_array($SCRIPT ?? '', self::SIGNUP, true) || (isloggedin() && !isguestuser())) {
            return;
        }
        $code = self::code();
        self::forget();
        try {
            // What is in the box for a code comes first: it shows the code of the link they opened, and they may have changed it.
            $userid = (int)$event->objectid;
            referrals::attribute($userid, referrals::six(optional_param(self::BOX, '', PARAM_TEXT))) ||
                referrals::attribute($userid, $code) || referrals::attribute($userid, self::typed($userid));
        } catch (\Throwable $problem) {
            error_log('Ignite referrals: a sign-up went through without its invitation (' . get_class($problem) . ').');
        }
    }

    /** The six-digit code of the link this visitor came through, or nothing. */
    public static function waiting(): string {
        $code = referrals::running() ? referrals::six(self::code()) : '';
        return $code !== '' && referrals::inviter($code) ? $code : '';
    }

    /** Whether what somebody typed is a code that counts. */
    public static function good(string $typed): bool {
        return referrals::inviter(referrals::six($typed)) !== 0;
    }

    /**
     * Whether "Finish Your Account" asks for a code. An account made with Google or Microsoft never saw the sign-up form's box,
     * and one that came through a link has its inviter already.
     */
    public static function asks(\stdClass $user): bool {
        global $DB;
        return referrals::running() && ($user->auth ?? '') === 'oauth2' &&
            !$DB->record_exists('local_ignite_referral', ['userid' => $user->id]);
    }

    /**
     * The code typed on that page. They are signed in already, so the invitation dates from when the account was made: a later
     * date would have them wait for their next sign-in to count.
     */
    public static function answered(\stdClass $user, string $typed): void {
        try {
            if (self::asks($user)) {
                referrals::attribute((int)$user->id, referrals::six($typed), (int)$user->timecreated);
            }
        } catch (\Throwable $problem) {
            error_log('Ignite referrals: an account was finished without its invitation (' . get_class($problem) . ').');
        }
    }

    /** The six-digit code in a new account's answer about who referred them, or nothing. Most people type a name there. */
    private static function typed(int $userid): string {
        global $DB;
        return referrals::running() ? referrals::six((string)$DB->get_field_sql('SELECT d.data FROM {user_info_data} d
            JOIN {user_info_field} f ON f.id = d.fieldid WHERE f.shortname = ? AND d.userid = ?', [self::FIELD, $userid])) : '';
    }

    /** Hook: someone signed in. Whoever has an account is not a new friend, and a new one has been noted by now. */
    public static function signed_in(\core_user\hook\after_login_completed $hook): void {
        global $USER;
        self::forget();
        // For most new friends this is the last step.
        referrals::look((int)$USER->id);
    }

    /** Hook: the start of every page. */
    public static function page(\core\hook\after_config $hook): void {
        global $SCRIPT;
        $script = $SCRIPT ?? '';
        if ($script === '/login/signup.php' && isset($_POST['cancel'])) {
            self::forget();
        } else if ($script === '/login/confirm.php') {
            [$secret, $username] = explode('/', optional_param('data', '', PARAM_RAW), 2) + [1 => ''];
            self::verified($secret ?: optional_param('p', '', PARAM_ALPHANUM), $username ?: optional_param('s', '', PARAM_RAW));
        } else if ($script === '/auth/oauth2/confirm-account.php') {
            self::verified(optional_param('token', '', PARAM_RAW), optional_param('username', '', PARAM_USERNAME));
        }
    }

    /** The link in the confirmation email was opened, on whatever device. Only that email has the account's secret in it. */
    private static function verified(string $secret, string $username): void {
        global $DB;
        try {
            if ($secret === '' || $username === '' || !referrals::installed()) {
                return;
            }
            $user = $DB->get_record('user', ['username' => $username, 'deleted' => 0], 'id, secret', IGNORE_MULTIPLE);
            if ($user && hash_equals((string)$user->secret, $secret)) {
                $DB->set_field_select('local_ignite_referral', 'timeverified', time(),
                    "userid = ? AND state = 'pending' AND timeverified = 0", [$user->id]);
                referrals::soon((int)$user->id);
            }
        } catch (\Throwable $problem) {
            error_log('Ignite referrals: a confirmed address could not be noted (' . get_class($problem) . ').');
        }
    }
}
