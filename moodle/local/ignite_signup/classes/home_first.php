<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * Lets someone who has just signed up with Google or Microsoft see Home and the course list first.
 *
 * Such an account never saw the sign-up page, so it still owes that page's questions ("Finish Your Account"). Asked
 * straight after the sign-in, about four in ten people left. With the switch on they are asked when they press Enroll, or
 * open anything else that is not on the short list below, and then go on to what they pressed. Nothing is joined, written
 * or sent before that: the parent or guardian's email still comes before courses, Sol, comments and the Campfire.
 */
final class home_first {
    /** The pages that may be looked at. Every other page asks the questions. */
    private const OPEN = ['/index.php', '/my/index.php', '/my/courses.php', '/course/index.php', '/course/search.php'];

    /** A course's own page about joining it. It may be looked at, but its button asks the questions. */
    private const COURSE = '/enrol/index.php';

    /** Where the Enroll buttons of the course list go. */
    private const ENROL = '/local/ignite/catalog_enrol.php';

    /** What a page's own script may not ask for yet: Sol, comments, the Campfire, messages and joining a course. */
    private const SHUT = '/^(local_ignite_|core_message_(send|create)_|core_comment_|enrol_)/';

    /** Tells the website's page for finished accounts to carry on to the Hub by itself. */
    private const CARRY_ON = '#continue';

    /** Whether this account may look around now and answer later. */
    public static function looking(\stdClass $user): bool {
        return (bool)get_config('local_ignite_signup', 'homefirst') && ($user->auth ?? '') === details::PROVIDER_AUTH &&
            details::owes($user);
    }

    /** Whether the page being opened is one that may be looked at. */
    public static function open(\stdClass $user, string $script): bool {
        $look = in_array($script, self::OPEN, true) || ($script === self::COURSE && !self::joining());
        return $look && self::looking($user);
    }

    /** Hook: a sign-in has just completed. */
    public static function after_login(\core_user\hook\after_login_completed $hook): void {
        self::hold_profile_form();
    }

    /** Hook: the start of every page. */
    public static function start(\core\hook\after_config $hook): void {
        global $SCRIPT, $SESSION, $USER;
        if (!empty($SESSION->local_ignite_signup_answered) || (defined('AJAX_SCRIPT') && AJAX_SCRIPT)) {
            return;
        }
        self::hold_profile_form();
        // Moodle's page about joining a course never asks plugins whether the person may use it, so its button is caught here.
        if (($SCRIPT ?? '') === self::COURSE && self::joining() && isloggedin() && !isguestuser() &&
                !\core\session\manager::is_loggedinas() && self::looking($USER)) {
            $SESSION->wantsurl = self::back($USER, self::COURSE);
            redirect(new \moodle_url(details::PAGE));
        }
    }

    /**
     * Moodle itself sends an account with unanswered required questions to its profile form, before any plugin is asked.
     * It remembers for an hour that an account has nothing to answer, and that is what it is told here. details::enforce()
     * then decides page by page.
     */
    private static function hold_profile_form(): void {
        global $SESSION, $USER;
        if (!isloggedin() || isguestuser() || \core\session\manager::is_loggedinas() ||
                time() - (int)($SESSION->fullysetupstrict ?? 0) < HOURSECS / 2 || !self::looking($USER)) {
            return;
        }
        $SESSION->fullysetupstrict = time();
    }

    /**
     * Where to go once the questions are answered: on with what was pressed last. An Enroll button sends a form, which
     * cannot be sent again by going to its address, so its course goes into the address.
     */
    public static function back(\stdClass $user, string $script): ?string {
        if (!self::looking($user)) {
            return null;
        }
        if ($script === self::ENROL || ($script === self::COURSE && self::joining())) {
            $course = ['id' => optional_param('id', 0, PARAM_INT)];
            $key = optional_param('sesskey', '', PARAM_RAW);
            return $key !== '' && confirm_sesskey($key) ? (new \moodle_url(self::ENROL, $course + ['sesskey' => sesskey()]))->out(false) :
                (new \moodle_url(self::COURSE, $course))->out(false);
        }
        return self::sent() ? (new \moodle_url('/my/'))->out(false) : qualified_me();
    }

    /**
     * The website's page for finished accounts, which Google Ads counts. Someone on the way to a course only passes
     * through it: it sends them back to the page with the questions, which by then goes on to what they pressed.
     */
    public static function finished(string $url): string {
        global $SESSION;
        return get_config('local_ignite_signup', 'homefirst') && !empty($SESSION->wantsurl) ? $url . self::CARRY_ON : $url;
    }

    /** Before every web service function: what may not be used yet is refused here too, and not only on the pages. */
    public static function refuse_service(string $function): void {
        global $USER;
        if (preg_match(self::SHUT, $function) && isloggedin() && !isguestuser() &&
                !\core\session\manager::is_loggedinas() && self::looking($USER)) {
            throw new \moodle_exception('details_first', 'local_ignite_signup');
        }
    }

    /** Whether a course's own page is asked for more than to be looked at. Its Enroll button may be a link or a form. */
    private static function joining(): bool {
        return self::sent() || array_diff(array_keys($_GET), ['id', 'lang']) !== [];
    }

    private static function sent(): bool {
        return ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
    }
}
