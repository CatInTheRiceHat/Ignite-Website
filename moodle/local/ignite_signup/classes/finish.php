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
            redirect($url);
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
            redirect($url);
        }
    }
}