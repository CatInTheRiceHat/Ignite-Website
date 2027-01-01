<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * Where a person goes once a new account is finished: the "Your account is ready" page on the Ignite website.
 *
 * Google Ads counts a sign-up on each visit to that page, so people are sent there once, at the moment the account
 * is ready: after the link in the confirmation email, or after the sign-up questions for an account made with Google
 * or Microsoft. Before launch the student is signed out first, because the launch gate lets no student stay in.
 */
final class finish {
    /** The page, unless the settings name another. */
    public const PAGE = 'https://ignitefindyourfire.org/confirmation';

    /** For this many seconds, answers sent again are a second tap on the same button. */
    private const SAME_PRESS = 60;

    /** The page's address, or an empty string when the settings leave it out. */
    public static function url(): string {
        $url = get_config('local_ignite_signup', 'finishedurl');
        return $url === false ? self::PAGE : trim((string)$url);
    }

    /** Whether the launch gate is keeping the person signed in out of the site for now. */
    public static function locked(): bool {
        return gate::applies() && !gate::allowed();
    }

    /**
     * Sign-up page entry point: Moodle makes the account and sends its confirmation email, then a card like the one on
     * the login page says to look for it. Moodle's own page has no card, and the name of the site for a title.
     */
    public static function sent(\stdClass $data): void {
        global $CFG, $OUTPUT, $PAGE, $SCRIPT;
        if (($SCRIPT ?? '') !== '/login/signup.php' || ($CFG->registerauth ?? '') !== 'email') {
            return;
        }
        // An email that cannot be sent ends here, on Moodle's own error page.
        get_auth_plugin('email')->user_signup($data, false);

        $title = get_string('sent_title', 'local_ignite_signup');
        $PAGE->set_pagelayout('login');
        $PAGE->set_title($title);
        $PAGE->set_heading($PAGE->course->fullname);
        echo $OUTPUT->header();
        $logo = $OUTPUT->get_logo_url(null, 200);
        echo \html_writer::div(
            ($logo ? \html_writer::empty_tag('img', ['id' => 'logoimage', 'class' => 'img-fluid mb-4', 'src' => $logo, 'alt' => '']) : '') .
            \html_writer::tag('h1', $title, ['class' => 'h2 mb-3']) .
            \html_writer::tag('p', get_string('sent_link', 'local_ignite_signup', s($data->email)), ['class' => 'text-break']) .
            \html_writer::tag('p', get_string('sent_help', 'local_ignite_signup'), ['class' => 'text-muted small mb-4']) .
            \html_writer::link(new \moodle_url('/login/index.php'), get_string('sent_back', 'local_ignite_signup'), ['class' => 'btn btn-primary w-100']),
            'ignite-email-sent text-center');
        echo $OUTPUT->footer();
        // The request ends here, so Moodle does not make the account a second time.
        exit;
    }

    /** The link in the confirmation email has just been accepted. Moodle's own page follows when no address is set. */
    public static function confirmed(): void {
        $url = self::url();
        if ($url === '') {
            return;
        }
        if (self::locked()) {
            require_logout();
        }
        redirect($url);
    }

    /**
     * The sign-up questions have just been answered. Returns when the person should carry on to the page they wanted.
     *
     * @param bool $again they finished signing up long ago and only picked a new grade, so this is no new sign-up to count
     */
    public static function answered(\stdClass $user, bool $again = false): void {
        global $SESSION;
        $url = self::url();
        if (self::locked()) {
            require_logout();
            redirect($url !== '' ? $url : new \moodle_url('/login/index.php', [gate::NOTICE => 1]));
        }
        // After launch only a new account goes there. An earlier sign-up was only catching up on new questions.
        if (!$again && $url !== '' && ($user->auth ?? '') === details::PROVIDER_AUTH) {
            $SESSION->local_ignite_signup_finished = time();
            redirect(home_first::finished($url));
        }
    }

    /**
     * Someone with no question left opens the page with the questions. After several quick taps on its button the browser
     * follows only the last one, which found the answers already saved and missed the page. It goes there too.
     */
    public static function answered_again(): void {
        global $SESSION;
        $url = self::url();
        if ($url !== '' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST' &&
                time() - (int)($SESSION->local_ignite_signup_finished ?? 0) <= self::SAME_PRESS) {
            redirect(home_first::finished($url));
        }
    }
}