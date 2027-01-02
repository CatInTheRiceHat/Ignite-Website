<?php
// Checks the pass for Second Life, the daily game on the website, without a Moodle site: the plugin's own class runs against the
// small stand-ins below. tests/secondlife/server.test.ts reads the same pass on the website's side.
// Run with: php tests/ignite-second-life.php
namespace core\event { class user_loggedout {} }
namespace core\session {
    final class manager {
        public static ?\stdClass $staff = null;
        public static function is_loggedinas(): bool { return self::$staff !== null; }
        public static function get_realuser(): \stdClass { return self::$staff; }
    }
}
namespace local_ignite {
    final class access {
        public static bool $on = true;
        public static function enabled(?string $feature = null): bool { return self::$on && $feature === 'secondlife'; }
        public static function learner(string $feature): int { if (!self::enabled($feature)) { throw new \moodle_exception('disabled', 'local_ignite'); } return 7; }
    }
    /** Catches the cookie in place of PHP's own. */
    function setcookie(string $name, string $value, array $options): bool { \world::$cookie = [$name, $value, $options]; return true; }
    function headers_sent(): bool { return false; }
}
namespace {
    define('MOODLE_INTERNAL', true);
    define('CLI_SCRIPT', false);
    final class world { public static array $config = [], $cookie = []; }
    final class moodle_exception extends \Exception { public function __construct(string $code, string $plugin) { parent::__construct("$plugin/$code"); } }
    final class went extends \Exception {}
    function get_config(string $plugin, string $name) { return world::$config["$plugin/$name"] ?? false; }
    function redirect(string $url): void { throw new went($url); }
    $CFG = (object)['wwwroot' => 'https://learn.ignitefindyourfire.org'];
    require __DIR__ . '/../moodle/local/ignite/classes/second_life.php';
    use local_ignite\second_life;

    function check(bool $ok, string $message): void {
        if (!$ok) { fwrite(STDERR, "FAILED: $message\n"); exit(1); }
        echo "PASS $message\n";
    }
    function play(): string { try { second_life::play(); } catch (\Exception $stop) { return $stop instanceof went ? $stop->getMessage() : 'refused: ' . $stop->getMessage(); } return 'nothing'; }

    const SECRET = '0123456789abcdef0123456789abcdef';
    $player = second_life::player(SECRET, 7);
    check($player === '5390b0c1cb090d634f75545c5795a0f2' && $player !== second_life::player(SECRET, 8) && $player !== second_life::player(strrev(SECRET), 7), 'an account always has the same player number, and nobody else has it');
    check(second_life::sign(SECRET, 'bf38a6fdf02a2a5ad1d6b4bd9bd7e9b0', 1800000000) === 'bf38a6fdf02a2a5ad1d6b4bd9bd7e9b0.1800000000.a620f12b8ed47da36dabd3c262bda02348f4edcd9f7da8466204bc114423588c', 'the Hub signs a pass the way the website reads it');

    world::$config = ['local_ignite_sol/secret' => SECRET];
    check(play() === 'https://ignitefindyourfire.org/second-life', 'someone signed in goes on to the game');
    [$name, $value, $options] = world::$cookie;
    [$who, $until] = explode('.', $value);
    check($name === 'ignite_second_life' && $value === second_life::sign(SECRET, $player, (int)$until) && $who === $player, 'the cookie holds a signed pass for that account');
    check(abs((int)$until - time() - 12 * 3600) < 5 && $options['expires'] === (int)$until, 'the pass and its cookie last twelve hours');
    unset($options['expires']);
    check($options === ['path' => '/api/second-life', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax', 'domain' => 'ignitefindyourfire.org'], 'only the website\'s own game address gets the cookie, and no script can read it');
    check(!isset(second_life::options('http://127.0.0.1:5191/second-life', 'http://127.0.0.1:8981', 1)['domain']) && !isset(second_life::options('https://ignitefindyourfire.org/second-life', 'https://notignitefindyourfire.org', 1)['domain']), 'a test copy keeps the cookie to its own name');

    \core\session\manager::$staff = (object)['id' => 2];
    play();
    check(str_starts_with(world::$cookie[1], second_life::player(SECRET, 2) . '.'), 'staff looking at the site as a student play as themselves');
    \core\session\manager::$staff = null;

    second_life::signed_out(new \core\event\user_loggedout());
    check(world::$cookie[1] === '' && world::$cookie[2]['expires'] === 1 && world::$cookie[2]['domain'] === 'ignitefindyourfire.org', 'logging out of the Hub takes the pass away');

    world::$cookie = [];
    world::$config = ['local_ignite_sol/secret' => 'too short'];
    check(str_starts_with(play(), 'refused') && world::$cookie === [], 'without a good secret nobody is sent round in circles: they get an error');
    world::$config = ['local_ignite_sol/secret' => SECRET];
    \local_ignite\access::$on = false;
    second_life::signed_out(new \core\event\user_loggedout());
    check(str_starts_with(play(), 'refused') && world::$cookie === [], 'nothing happens while the game is switched off');
}
