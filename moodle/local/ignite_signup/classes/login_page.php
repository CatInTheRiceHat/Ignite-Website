<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * Three things people run into on the Log In page.
 *
 * - Many people who have no account yet try to log in. Moodle only tells them that their login info may be incorrect,
 *   so under that message comes a line that says to make an account first, with a button that goes there.
 * - Someone already signed in who opens the page is offered a Log Out button, and people pressed it. They go to Home.
 * - A second quick tap on Log In sent the form again. On an iPhone that could refuse the right password.
 */
final class login_page {
    public const SCRIPT = '/login/index.php';

    /** Moodle's number for a wrong username or password, and for an account that does not exist. */
    private const REFUSED = 3;

    /** Whether this page is about to show a message, and whether that is a refused login. */
    private static bool $message = false;
    private static bool $refused = false;

    /** Hook: the start of every page. */
    public static function arrive(\core\hook\after_config $hook): void {
        global $CFG, $SCRIPT, $SESSION, $USER;
        self::$message = self::$refused = false;
        if (($SCRIPT ?? '') !== self::SCRIPT || ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
            return;
        }
        if (isloggedin() && !isguestuser()) {
            // Moodle comes back here once right after a sign-in, to see that it worked, and then sends the person on.
            if (optional_param('testsession', 0, PARAM_INT) === (int)$USER->id) {
                return;
            }
            // A message for this page would otherwise wait for the next time someone gets here.
            unset($SESSION->loginerrormsg, $SESSION->logininfomsg, $SESSION->loginerrorcode);
            redirect(new \moodle_url('/'));
        }
        self::$message = !empty($SESSION->loginerrormsg);
        self::$refused = self::$message && !empty($CFG->registerauth) && (int)($SESSION->loginerrorcode ?? 0) === self::REFUSED;
    }

    /** Hook: the end of a page. Sends the form once, and puts the way to make an account under a refused login. */
    public static function finish(\core\hook\output\before_footer_html_generation $hook): void {
        global $PAGE;
        if ($PAGE->pagetype === 'login-index') {
            $hook->add_html(self::send_once() . (self::$refused ? self::sign_up() : '') . (self::$message ? self::script() : ''));
        }
    }

    /** A login on its way is not sent again. It can be after a few seconds, or when the person comes back to the page. */
    private static function send_once(): string {
        return \html_writer::tag('script', '(function () {
                var form = document.getElementById("login"), sent = false, again = function () { sent = false; };
                if (!form) { return; }
                form.addEventListener("submit", function (event) {
                    if (sent) { event.preventDefault(); return; }
                    sent = true;
                    setTimeout(again, 8000);
                });
                window.addEventListener("pageshow", again);
            })();');
    }

    /** The line and its button, which the script moves up to the message. */
    private static function sign_up(): string {
        $link = \html_writer::tag('a', get_string('login_signup', 'local_ignite_signup'),
            ['class' => 'btn btn-primary w-100', 'href' => (new \moodle_url('/login/signup.php'))->out(false)]);
        return \html_writer::tag('div', \html_writer::tag('p', get_string('login_new', 'local_ignite_signup'), ['class' => 'mb-2']) .
            $link, ['id' => 'ignite-login-signup', 'class' => 'text-center mb-3']);
    }

    /**
     * Moodle puts the cursor in the username box when there is a message. On a small phone that scrolled the message
     * off the screen, so the page is kept where it is.
     */
    private static function script(): string {
        return \html_writer::tag('script', '(function () {
                var box = document.getElementById("ignite-login-signup"), message = document.getElementById("loginerrormessage"),
                    name = document.getElementById("username");
                if (box && message) { message.after(box); }
                if (name) { name.focus = function () { HTMLElement.prototype.focus.call(name, {preventScroll: true}); }; }
            })();');
    }
}
