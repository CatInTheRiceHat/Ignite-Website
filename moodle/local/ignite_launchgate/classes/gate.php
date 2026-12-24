<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_launchgate;

defined('MOODLE_INTERNAL') || die();

/**
 * Before launch, only Ignite staff can use the site.
 *
 * The launch announcement on the login page (moodle/authentication.html) is a notice: its "I am part
 * of Ignite staff" button opens the usual form for anyone. This is the check behind that button. Until
 * the launch time in the announcement, an account gets in only if it is a site administrator or holds
 * a manager, course developer or teacher role somewhere on the site. Anyone else is signed straight
 * back out and told when student access opens.
 *
 * One thing a student may still do is finish making the account. Someone who signs up with Google or Microsoft
 * answers the sign-up questions after signing in, so until those are answered the account may use that page
 * and nothing else. Ignite Sign-Up signs them out again once they are done.
 *
 * It fails open: switched off, or with no launch time to read, it refuses nobody.
 */
final class gate {
    /** Role archetypes that count as staff: managers, course developers, teachers and mentors. */
    public const STAFF_ARCHETYPES = ['manager', 'coursecreator', 'editingteacher', 'teacher'];

    /** Marks the visit to the login page that follows a refusal, so the page can say why. */
    public const NOTICE = 'ignitelaunch';

    /** The only pages open to a student who is still finishing the account: agreements, questions, and signing out. */
    private const SETUP_PAGES = ['/local/ignite_signup/details.php', '/admin/tool/policy/', '/user/policy.php', '/login/'];

    /** Shows the words of an agreement in a box on the agreements page. */
    private const AGREEMENT_SERVICE = 'tool_policy_get_policy_version';

    /** Whether this request only reads an agreement for someone finishing the account. */
    private static bool $agreement = false;

    /** How the announcement script on the login page writes the launch time. */
    public const LAUNCH_PATTERN = '/const launch = new Date\(\'([^\']+)\'\);/';

    /**
     * The launch time, read from the announcement on the login page so the notice and this check can
     * never disagree. Null when the page has no announcement.
     */
    public static function launch(): ?\DateTimeImmutable {
        global $CFG;
        if (!preg_match(self::LAUNCH_PATTERN, (string)($CFG->additionalhtmlfooter ?? ''), $found)) {
            return null;
        }
        try {
            return new \DateTimeImmutable($found[1]);
        } catch (\Throwable $unreadable) {
            return null;
        }
    }

    /** Whether students are being refused at this moment. */
    public static function applies(?int $now = null): bool {
        if (!get_config('local_ignite_launchgate', 'enabled')) {
            return false;
        }
        $launch = self::launch();
        return $launch !== null && ($now ?? time()) < $launch->getTimestamp();
    }

    /** Whether an account may use the site before launch. With no account given, the one signed in. */
    public static function allowed(?\stdClass $user = null): bool {
        global $USER, $DB;
        $current = $user === null;
        $user = $user ?? $USER;
        $id = (int)($user->id ?? 0);
        if ($id <= 0 || isguestuser($user)) {
            return true; // Nobody is signed in, so there is nobody to refuse.
        }
        // An administrator looking at the site as a student ("Log in as") is still an administrator.
        if (is_siteadmin($user) || ($current && \core\session\manager::is_loggedinas())) {
            return true;
        }
        [$archetypes, $params] = $DB->get_in_or_equal(self::STAFF_ARCHETYPES, SQL_PARAMS_NAMED, 'arch');
        return $DB->record_exists_sql(
            "SELECT 'x'
               FROM {role_assignments} ra
               JOIN {role} r ON r.id = ra.roleid
              WHERE ra.userid = :userid AND r.archetype $archetypes",
            $params + ['userid' => $id]);
    }

    /** Whether the student signed in still owes answers to the sign-up questions. */
    public static function finishing(): bool {
        global $USER;
        return class_exists('\local_ignite_signup\details') && method_exists('\local_ignite_signup\details', 'owes') &&
            \local_ignite_signup\details::owes($USER);
    }

    /**
     * Sign a student back out and say why. Runs right after a sign-in and on every page that needs one.
     *
     * @param bool $noredirect the request cannot follow a redirect, so it gets an error instead
     */
    public static function enforce(bool $noredirect = false): void {
        global $SCRIPT;
        if (self::flag('CLI_SCRIPT') || !isloggedin() || self::$agreement || !self::applies() || self::allowed()) {
            return;
        }
        $day = self::day();
        if (!self::flag('WS_SERVER') && self::finishing()) {
            foreach (self::SETUP_PAGES as $page) {
                if (str_starts_with((string)($SCRIPT ?? ''), $page)) {
                    return;
                }
            }
            // Still signed in, so the questions can be answered, but nothing else opens.
            if ($noredirect || self::flag('AJAX_SCRIPT')) {
                throw new \moodle_exception('studentslocked', 'local_ignite_launchgate', '', $day);
            }
            redirect(new \moodle_url(\local_ignite_signup\details::PAGE));
        }
        if (!self::flag('WS_SERVER')) {
            require_logout(); // A web service call has no browser session to end.
        }
        if ($noredirect || self::flag('WS_SERVER') || self::flag('AJAX_SCRIPT')) {
            throw new \moodle_exception('studentslocked', 'local_ignite_launchgate', '', $day);
        }
        // Signing out has just emptied the session, so the reason cannot travel in it: login_notice() adds it.
        redirect(new \moodle_url('/login/index.php', [self::NOTICE => 1]));
    }

    /** Hook: a sign-in has just completed. */
    public static function after_login(\core_user\hook\after_login_completed $hook): void {
        // Moodle completes the sign-in of someone still finishing the account; their next page is the questions.
        if (isloggedin() && self::applies() && !self::allowed() && !self::flag('WS_SERVER') && self::finishing()) {
            return;
        }
        self::enforce();
    }

    /**
     * Hook: on the login page a refused student lands on, say when access opens. The account is fine, so this
     * goes in Moodle's information box (green in the Ignite theme), not the red one for sign-in problems.
     */
    public static function login_notice(\core\hook\after_config $hook): void {
        global $SCRIPT, $SESSION;
        if (($SCRIPT ?? '') !== '/login/index.php' || !isset($SESSION) || (isloggedin() && !isguestuser()) ||
                !optional_param(self::NOTICE, 0, PARAM_BOOL) || !self::applies()) {
            return;
        }
        $SESSION->logininfomsg = get_string('studentslocked', 'local_ignite_launchgate', self::day());
    }

    /** Web service and app calls: a student's account gets the same answer before launch. */
    public static function refuse_service(string $function = ''): void {
        self::$agreement = false;
        if (!isloggedin() || !self::applies() || self::allowed()) {
            return;
        }
        if ($function === self::AGREEMENT_SERVICE && self::finishing()) {
            self::$agreement = true;
            return;
        }
        throw new \moodle_exception('studentslocked', 'local_ignite_launchgate', '', self::day());
    }

    /** One sentence for the settings page saying what the gate is doing now. */
    public static function status(): string {
        $launch = self::launch();
        if ($launch === null) {
            return get_string('status_nolaunch', 'local_ignite_launchgate');
        }
        $when = userdate($launch->getTimestamp(), get_string('strftimedatetime', 'langconfig'));
        if (!get_config('local_ignite_launchgate', 'enabled')) {
            return get_string('status_off', 'local_ignite_launchgate', $when);
        }
        return get_string(self::applies() ? 'status_locked' : 'status_open', 'local_ignite_launchgate', $when);
    }

    /** The launch day as the announcement words it, such as "December 25". */
    private static function day(): string {
        $launch = self::launch();
        return $launch ? $launch->format('F j') : '';
    }

    private static function flag(string $constant): bool {
        return defined($constant) && constant($constant);
    }
}
