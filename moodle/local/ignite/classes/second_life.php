<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * Second Life, the daily game on the Ignite website, is played by people who are signed in here.
 *
 * play.php gives the browser a signed pass in a cookie that the website's server can read, and goes on to the game. The
 * pass holds a scrambled number for the account and when it ends, and nothing else: no name, email or account id. It is
 * signed with the secret the two servers already share for Sol. server/secondlife/pass.ts checks it.
 */
final class second_life {
    /** The game, unless the setting secondlifeurl names another, as on a test copy. */
    public const GAME = 'https://ignitefindyourfire.org/second-life';

    public const COOKIE = 'ignite_second_life';

    /** The only address on the website the cookie is sent to. */
    private const PATH = '/api/second-life';

    /** How long a pass is good for. Signing out ends it sooner. */
    private const LASTS = 12 * 3600;

    /** The player number of an account: always the same one, and of no use for finding the account without the secret. */
    public static function player(string $secret, int $userid): string {
        return substr(hash_hmac('sha256', 'player:' . $userid, hash_hmac('sha256', 'second-life', $secret)), 0, 32);
    }

    /** The same as signPass() on the website. */
    public static function sign(string $secret, string $player, int $until): string {
        $key = hash_hmac('sha256', 'second-life', $secret);
        return $player . '.' . $until . '.' . hash_hmac('sha256', 'pass:' . $player . '.' . $until, $key);
    }

    /** Let the person signed in play, and go to the game. */
    public static function play(): void {
        $userid = access::learner('secondlife');
        // Staff looking at the site as a student ("Log in as") play as themselves.
        if (\core\session\manager::is_loggedinas()) {
            $userid = (int)\core\session\manager::get_realuser()->id;
        }
        $secret = self::secret();
        if ($secret === '') {
            throw new \moodle_exception('disabled', 'local_ignite');
        }
        $until = time() + self::LASTS;
        self::cookie(self::sign($secret, self::player($secret, $userid), $until), $until);
        redirect(self::game());
    }

    /** Event: someone signed out. Whoever uses this browser next does not find their game open. */
    public static function signed_out(\core\event\user_loggedout $event): void {
        if (!CLI_SCRIPT && !headers_sent() && access::enabled('secondlife')) {
            self::cookie('', 1);
        }
    }

    /** What the cookie is set with. It is for the website, whose name ends this site's name; on a test copy both have the same name. */
    public static function options(string $game, string $here, int $until): array {
        $website = (string)parse_url($game, PHP_URL_HOST);
        $options = ['expires' => $until, 'path' => self::PATH, 'secure' => str_starts_with($game, 'https://'), 'httponly' => true, 'samesite' => 'Lax'];
        return str_ends_with((string)parse_url($here, PHP_URL_HOST), '.' . $website) ? $options + ['domain' => $website] : $options;
    }

    private static function cookie(string $value, int $until): void {
        global $CFG;
        setcookie(self::COOKIE, $value, self::options(self::game(), $CFG->wwwroot, $until));
    }

    private static function game(): string {
        return trim((string)get_config('local_ignite', 'secondlifeurl')) ?: self::GAME;
    }

    private static function secret(): string {
        $secret = trim((string)get_config('local_ignite_sol', 'secret'));
        return strlen($secret) >= 32 ? $secret : '';
    }
}
