<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * Two things people run into on the Log In page.
 *
 * - Many people who have no account yet try to log in. Moodle only tells them that their login info may be incorrect,
 *   so the message also says to make an account first, with a button that goes there.
 * - Someone already signed in who opens the page is offered a Log Out button, and people pressed it. They go to Home.
 */
final class login_page {
    public const SCRIPT = '/login/index.php';

    /** Moodle's number for a wrong username or password, and for an account that does not exist. */
    private const REFUSED = 3;

    /** Whether this page is about to say that the login was refused. */
    private static bool $refused = false;

    /** Hook: the start of every page. */
    public static function arrive(\core\hook\after_config $hook): void {
        global $CFG, $SCRIPT, $SESSION;
        self::$refused = false;
        if (($SCRIPT ?? '') !== self::SCRIPT || ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
            return;
        }
        if (isloggedin() && !isguestuser()) {
            // Moodle comes back here once right after a sign-in, to see that it worked, and then sends the person on.
            if (!optional_param('testsession', 0, PARAM_INT)) {
                redirect(new \moodle_url('/'));
            }
            return;
        }
        if (empty($CFG->registerauth) || empty($SESSION->loginerrormsg) || (int)($SESSION->loginerrorcode ?? 0) !== self::REFUSED) {
            return;
        }
        self::$refused = true;
        $SESSION->loginerrormsg .= ' ' . get_string('login_new', 'local_ignite_signup');
    }

    /** Hook: the end of a page. Under the refused message comes the button to make an account. */
    public static function sign_up_button(\core\hook\output\before_footer_html_generation $hook): void {
        global $PAGE;
        if (self::$refused && $PAGE->pagetype === 'login-index') {
            $hook->add_html(self::button());
        }
    }

    /**
     * The button, moved up to the message. Moodle then puts the cursor in the username box, and on a phone that
     * scrolled the message off the screen, so the page is kept where it is.
     */
    public static function button(): string {
        return \html_writer::tag('a', get_string('login_signup', 'local_ignite_signup'), ['id' => 'ignite-login-signup',
                'class' => 'btn btn-primary w-100 mb-3', 'href' => (new \moodle_url('/login/signup.php'))->out(false)]) .
            \html_writer::tag('script', '(function () {
                var button = document.getElementById("ignite-login-signup"), message = document.getElementById("loginerrormessage"),
                    name = document.getElementById("username");
                if (message) { message.after(button); }
                if (name) { name.focus = function () { HTMLElement.prototype.focus.call(name, {preventScroll: true}); }; }
            })();');
    }
}
