<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * Signing in and signing up with an outside account, such as Google, through Moodle's own OAuth 2 sign-in.
 *
 * Moodle does the sign-in. This adds the same button to the sign-up page, puts the login page's button at the top
 * of its card where people see it first, and mends two things Moodle does right
 * after a first sign-in that do not suit this site:
 *
 * - It joins the outside account to the first Hub account with the same email address. Brothers and sisters may
 *   share a parent's address here, so that could be the wrong child. Such a first sign-in is turned back, and the
 *   username and password still work.
 * - It lets in an account whose confirmation email was never answered but leaves it unconfirmed, and Moodle deletes
 *   unconfirmed accounts after a week. The provider has just vouched for the address, so the account is confirmed.
 *
 * It also keeps the agreements accepted on the way to the sign-up page. Moodle saves those only for its own sign-up
 * form, so a person who then picked Google was asked to read and accept every one of them again.
 */
final class provider_login {
    /** Moodle's page that finishes an outside sign-in. */
    public const SCRIPT = '/auth/oauth2/login.php';

    /** Moodle's page that Google and Microsoft send people back to. */
    private const BACK = '/admin/oauth2callback.php';

    /** Marks the login page a turned-back person lands on, so that it can say why. */
    public const NOTICE = 'ignitesharedemail';

    private const LINKS = 'auth_oauth2_linked_login';

    /** @var int[] Policy versions this visitor accepted on the way to the sign-up page. */
    private static array $agreed = [];

    /** Hook: a sign-in has just completed. Runs before the launch gate, which may end the request. */
    public static function after_login(\core_user\hook\after_login_completed $hook): void {
        global $DB, $SCRIPT, $USER;
        // Moodle signs people in here only the first time the link in the confirmation email is used.
        if (($SCRIPT ?? '') === '/login/confirm.php' && isloggedin() && !isguestuser()) {
            finish::confirmed();
            return;
        }
        if (($SCRIPT ?? '') !== self::SCRIPT || !isloggedin() || isguestuser()) {
            return;
        }
        $id = (int)$USER->id;
        self::keep_agreements();
        // A join made by this very request. An older one was made while the address had one account, or by the
        // person on their own preferences page, and stays good when a brother or sister signs up later.
        $joined = 'userid = :userid AND timecreated >= :since';
        $params = ['userid' => $id, 'since' => (int)($_SERVER['REQUEST_TIME'] ?? time())];
        // An account made by the provider has no password to fall back on, and is only made for an unused address.
        if ($USER->auth !== 'oauth2' && self::shared((string)$USER->email) &&
                $DB->record_exists_select(self::LINKS, $joined, $params)) {
            $DB->delete_records_select(self::LINKS, $joined, $params);
            require_logout();
            // Signing out has just emptied the session, so login_notice() adds the reason.
            redirect(new \moodle_url('/login/index.php', [self::NOTICE => 1]));
        }
        if (!$DB->get_field('user', 'confirmed', ['id' => $id])) {
            $DB->set_field('user', 'confirmed', 1, ['id' => $id]);
            $USER->confirmed = 1;
        }
    }

    /**
     * Hook: the start of every page. Reads the accepted agreements while the provider's sign-in is starting, because
     * Moodle empties their session cache the moment the visitor becomes a signed-in person.
     */
    public static function remember_agreements(\core\hook\after_config $hook): void {
        global $CFG, $SCRIPT;
        self::$agreed = [];
        if (($SCRIPT ?? '') !== self::SCRIPT || ($CFG->sitepolicyhandler ?? '') !== 'tool_policy' ||
                (isloggedin() && !isguestuser())) {
            return;
        }
        $cache = \cache::make('core', 'presignup');
        if ($cache->get('tool_policy_userpolicyagreed')) {
            self::$agreed = array_map('intval', $cache->get('tool_policy_policyversionidsagreed') ?: []);
        }
    }

    /**
     * Saves those agreements for the account this very request has made. Someone else's older account, signed in to on
     * the same computer, is still asked. So is a new account if an agreement has changed since.
     */
    private static function keep_agreements(): void {
        global $USER;
        $agreed = self::$agreed;
        self::$agreed = [];
        if (!$agreed || $USER->auth !== 'oauth2' || !empty($USER->policyagreed) ||
                (int)$USER->timecreated < (int)($_SERVER['REQUEST_TIME'] ?? time())) {
            return;
        }
        $current = array_map(static fn($version): int => (int)$version->id,
            \tool_policy\api::list_current_versions(\tool_policy\policy_version::AUDIENCE_LOGGEDIN));
        \tool_policy\api::accept_policies(array_values(array_intersect($agreed, $current)), (int)$USER->id);
    }

    /** Hook: the start of every page. On the login page someone was turned back to, say why. */
    public static function login_notice(\core\hook\after_config $hook): void {
        global $SCRIPT, $SESSION;
        if (($SCRIPT ?? '') !== '/login/index.php' || !isset($SESSION) || (isloggedin() && !isguestuser()) ||
                !optional_param(self::NOTICE, 0, PARAM_BOOL)) {
            return;
        }
        $SESSION->loginerrormsg = get_string('provider_sharedemail', 'local_ignite_signup');
    }

    /**
     * Hook: the start of every page. The Google and Microsoft buttons stop working when their page has been open too long,
     * or once a first tap has already signed the person in, and Moodle then shows an error page with no way on. Whoever
     * is signed in goes to Home, and everyone else to a fresh login page that asks them to choose again.
     */
    public static function stale_button(\core\hook\after_config $hook): void {
        global $SCRIPT;
        if (($SCRIPT ?? '') !== self::SCRIPT) {
            return;
        }
        $key = optional_param('sesskey', '', PARAM_RAW);
        if ($key !== '' && confirm_sesskey($key)) {
            return;
        }
        if (isloggedin() && !isguestuser()) {
            redirect(new \moodle_url('/'));
        }
        self::choose_again();
    }

    /**
     * Hook: the start of every page. Someone who pressed No at Google or Microsoft, or was turned away there, comes back
     * with a code such as "access_denied", which Moodle showed as it was. The login page asks them to choose again.
     */
    public static function turned_away(\core\hook\after_config $hook): void {
        global $SCRIPT;
        if (($SCRIPT ?? '') === self::BACK && (!isloggedin() || isguestuser()) && optional_param('error', '', PARAM_RAW) !== '') {
            self::choose_again();
        }
    }

    /** Ends the request at a fresh login page. */
    private static function choose_again(): void {
        global $SESSION;
        unset($SESSION->loginerrorcode);
        $SESSION->loginerrormsg = get_string('provider_again', 'local_ignite_signup');
        redirect(new \moodle_url('/login/index.php'));
    }

    /**
     * The buttons for the sign-up page, as on the login page; empty while no provider is set up. Moodle has no place
     * for them above its form, so they are printed inside it and moved up.
     */
    public static function buttons(): string {
        if (!is_enabled_auth('oauth2')) {
            return '';
        }
        $buttons = '';
        foreach (get_auth_plugin('oauth2')->loginpage_idp_list('') as $provider) {
            $icon = empty($provider['iconurl']) ? '' : \html_writer::empty_tag('img',
                ['src' => (string)$provider['iconurl'], 'alt' => '', 'width' => 24, 'height' => 24]);
            $buttons .= \html_writer::tag('a', $icon . get_string('provider_signup', 'local_ignite_signup', $provider['name']),
                ['class' => 'btn login-identityprovider-btn btn-outline-secondary w-100', 'href' => $provider['url']->out(false)]);
        }
        if ($buttons === '') {
            return '';
        }
        return \html_writer::tag('div', $buttons . 
                \html_writer::tag('div', get_string('loginseparatoror'), ['class' => 'login-separator my-4']),
                ['id' => 'ignite-signup-providers']) .
            \html_writer::tag('script', '(function () {
                var box = document.getElementById("ignite-signup-providers"), form = box && box.closest("form");
                if (form) { form.before(box); }
            })();');
    }

    /** Hook: the end of a page. The login page prints its button under everything else; this moves it above the form. */
    public static function login_page(\core\hook\output\before_footer_html_generation $hook): void {
        global $PAGE;
        if ($PAGE->pagetype === 'login-index' && is_enabled_auth('oauth2')) {
            $hook->add_html(self::login_script());
        }
    }

    /** Moves the button in the page itself, not only in the styles, so that the Tab key follows the same order. */
    public static function login_script(): string {
        return \html_writer::tag('script', '(function () {
                var box = document.querySelector(".login-identityproviders"), form = document.getElementById("login");
                if (!box || !form) { return; }
                var line = box.previousElementSibling;
                form.before(box);
                if (line && line.classList.contains("login-separator")) { box.after(line); }
            })();');
    }

    /** Whether more than one account has this email address. */
    private static function shared(string $email): bool {
        global $CFG, $DB;
        return $email !== '' && $DB->count_records_select('user',
            'mnethostid = :mnethostid AND LOWER(email) = LOWER(:email) AND deleted = 0',
            ['mnethostid' => $CFG->mnet_localhost_id, 'email' => $email]) > 1;
    }
}
