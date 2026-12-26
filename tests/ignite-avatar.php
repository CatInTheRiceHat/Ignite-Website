<?php
// Checks who may wear what, and the picture itself, without a Moodle site.
// Run with: php tests/ignite-avatar.php
namespace {
    define('MOODLE_INTERNAL', true);
    final class world { public static array $config = []; }
    function get_config($plugin, $name) { return world::$config[$name] ?? false; }
    class moodle_exception extends Exception {
        public $errorcode;
        public function __construct($code, $module = '') { parent::__construct($code); $this->errorcode = $code; }
    }
    class invalid_parameter_exception extends moodle_exception {}
    class coding_exception extends moodle_exception {}

    const PLUGIN = __DIR__ . '/../moodle/local/ignite_avatar';
    require PLUGIN . '/classes/catalog.php';
    require PLUGIN . '/classes/painter.php';
    use local_ignite_avatar\catalog;
    use local_ignite_avatar\painter;

    $failed = 0;
    $is = static function(string $what, bool $ok) use (&$failed): void {
        echo $ok ? 'ok   ' : 'FAIL ', $what, "\n";
        $failed += (int)!$ok;
    };
    /** The error a choice is refused with, or an empty string. */
    $refused = static function(array $choices, int $userid = 50): string {
        try {
            catalog::check($choices, $userid);
            return '';
        } catch (moodle_exception $e) {
            return get_class($e) . ' ' . $e->errorcode;
        }
    };
    $wear = static fn(string $slot, string $id, array $colors = []): array => [$slot => ['id' => $id, 'colors' => $colors]];

    // Tiny Sol: the account ids in the setting and nobody else.
    foreach (['', '0', ',', 'elaine', false] as $setting) {
        world::$config['cofounders'] = $setting;
        $is('nobody is a co-founder when the setting is ' . var_export($setting, true),
            !catalog::cofounder(0) && !catalog::cofounder(3) && $refused($wear('headwear', 'tiny-sol'), 3) === 'moodle_exception locked');
    }
    world::$config['cofounders'] = '3, 4,5';
    $is('the three co-founders may wear Tiny Sol', !array_filter([3, 4, 5], static fn(int $id): bool => $refused($wear('headwear', 'tiny-sol'), $id) !== ''));
    $is('other accounts may not', !array_filter([0, 1, 2, 34, 45, 50, 345], static fn(int $id): bool => $refused($wear('headwear', 'tiny-sol'), $id) !== 'moodle_exception locked'));
    $is('an accessory with an unknown rule is for nobody', !catalog::allowed(['restricted' => 'teacher'], 3));
    $open = array_filter(catalog::config()['items'], static fn(array $item): bool => catalog::allowed($item, 50));
    $is('everyone may wear the other 43', count($open) === 43 && !in_array('tiny-sol', array_column($open, 'id'), true));

    // Only what the list knows is taken, in the slot it belongs to.
    foreach ([['headwear', 'monocle'], ['eyewear', 'tiny-sol'], ['headwear', '../crown'], ['shoes', 'crown']] as [$slot, $id]) {
        $is("$id as $slot is refused", str_starts_with($refused($wear($slot, $id), 3), 'invalid_parameter_exception'));
    }
    foreach ([['c1' => 'red'], ['c1' => '#fff'], ['c1' => "#ffffff\n"], ['c1' => '#ffffff;x'], ['c9' => '#ffffff'], ['c1' => ['#ffffff']]] as $colors) {
        $is('colors ' . json_encode($colors) . ' are refused', str_starts_with($refused($wear('headwear', 'crown', $colors)), 'invalid_parameter_exception'));
    }
    $crown = catalog::find('headwear', 'crown');
    $default = $crown['colors'][0]['default'];
    $is('nothing chosen is a plain Sol', catalog::check(['headwear' => ['id' => ''], 'eyewear' => ['id' => '']], 50) === []);
    $is('a default color is not stored', catalog::check($wear('headwear', 'crown', ['c1' => strtoupper($default)]), 50)['headwear']['colors'] === []);
    $is('a chosen color is stored in small letters', catalog::check($wear('headwear', 'crown', ['c1' => '#AB12CD']), 50)['headwear']['colors'] === ['c1' => '#ab12cd']);

    // The picture.
    $at = static function(string $png, int $x, int $y): string {
        return sprintf('#%06x', imagecolorat(imagecreatefromstring($png), $x, $y) & 0xffffff);
    };
    $plain = painter::files('candlelings', []);
    $is('three sizes', array_map(static fn(string $png): int => getimagesizefromstring($png)[0], $plain) === ['f1.png' => 200, 'f2.png' => 70, 'f3.png' => 512]);
    foreach (array_keys(catalog::config()['teams']) as $team) {
        $is("$team background", $at(painter::files($team, [])['f3.png'], 4, 4) === catalog::config()['teams'][$team]['background']);
    }
    $look = static fn(string $slot, string $id, array $colors = []): array => catalog::check([$slot => ['id' => $id, 'colors' => $colors]], 3);
    $drawn = 0;
    foreach (catalog::config()['items'] as $item) {
        $drawn += (int)(painter::files('lanternlings', $look($item['slot'], $item['id']))['f2.png'] !== painter::files('lanternlings', [])['f2.png']);
    }
    $is('every accessory shows', $drawn === 44);
    $is('a color changes the picture', painter::files('candlelings', $look('headwear', 'beanie', ['c1' => '#12ab34']))['f3.png'] !== painter::files('candlelings', $look('headwear', 'beanie'))['f3.png']);
    // The middle of an uncovered eye is the same navy with a hat on.
    $is('a hat leaves the eyes alone', $at($plain['f3.png'], 213, 358) === $at(painter::files('candlelings', $look('headwear', 'crown'))['f3.png'], 213, 358));

    echo $failed ? "$failed failed\n" : "All passed\n";
    exit($failed ? 1 : 0);
}
