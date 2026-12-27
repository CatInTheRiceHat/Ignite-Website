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

    // An accessory kept for the co-founders: the account ids in the setting and nobody else. None is at the moment.
    foreach (['', '0', ',', 'elaine', false] as $setting) {
        world::$config['cofounders'] = $setting;
        $is('nobody is a co-founder when the setting is ' . var_export($setting, true),
            !catalog::cofounder(0) && !catalog::cofounder(3) && !catalog::allowed(['restricted' => 'cofounder'], 3));
    }
    world::$config['cofounders'] = '3, 4,5';
    $is('the three co-founders may wear it', !array_filter([3, 4, 5], static fn(int $id): bool => !catalog::allowed(['restricted' => 'cofounder'], $id)));
    $is('other accounts may not', !array_filter([0, 1, 2, 34, 45, 50, 345], static fn(int $id): bool => catalog::allowed(['restricted' => 'cofounder'], $id)));
    $is('an accessory with an unknown rule is for nobody', !catalog::allowed(['restricted' => 'teacher'], 3));
    $open = array_filter(catalog::config()['items'], static fn(array $item): bool => catalog::allowed($item, 50));
    $is('everyone may wear all 19', count($open) === 19);
    $is('a random hat is never a hijab or a turban', count(catalog::givable()) === 17 && !array_intersect(catalog::givable(), ['hijab', 'turban']) && catalog::find('headwear', catalog::givable()[0]) !== null);

    // Only what the list knows is taken, in the slot it belongs to.
    foreach ([['eyewear', 'monocle'], ['eyewear', 'top-hat'], ['headwear', 'beanie'], ['headwear', '../top-hat'], ['shoes', 'top-hat']] as [$slot, $id]) {
        $is("$id as $slot is refused", str_starts_with($refused($wear($slot, $id), 3), 'invalid_parameter_exception'));
    }
    foreach ([['c1' => 'red'], ['c1' => '#fff'], ['c1' => "#ffffff\n"], ['c1' => '#ffffff;x'], ['c9' => '#ffffff'], ['c1' => ['#ffffff']]] as $colors) {
        $is('colors ' . json_encode($colors) . ' are refused', str_starts_with($refused($wear('headwear', 'top-hat', $colors)), 'invalid_parameter_exception'));
    }
    $hat = catalog::find('headwear', 'top-hat');
    $default = $hat['colors'][0]['default'];
    $is('nothing chosen is a plain Sol', catalog::check(['headwear' => ['id' => ''], 'eyewear' => ['id' => '']], 50) === []);
    $is('a default color is not stored', catalog::check($wear('headwear', 'top-hat', ['c1' => strtoupper($default)]), 50)['headwear']['colors'] === []);
    $is('no color is taken while the colors are switched off', catalog::check($wear('headwear', 'top-hat', ['c1' => '#ab12cd']), 50)['headwear']['colors'] === []);
    world::$config['colors'] = '1';
    $is('a chosen color is stored in small letters', catalog::check($wear('headwear', 'top-hat', ['c1' => '#AB12CD']), 50)['headwear']['colors'] === ['c1' => '#ab12cd']);

    // The picture.
    $at = static function(string $png, int $x, int $y): string {
        return sprintf('#%06x', imagecolorat(imagecreatefromstring($png), $x, $y) & 0xffffff);
    };
    $plain = painter::files('candlelings', []);
    $is('three sizes', array_map(static fn(string $png): int => getimagesizefromstring($png)[0], $plain) === ['f1.png' => 200, 'f2.png' => 70, 'f3.png' => 512]);
    foreach (['original' => '#f07b2a', 'candlelings' => '#ffdfbd', 'forgelings' => '#ffd3ca', 'lanternlings' => '#ffefb0'] as $team => $color) {
        $is("$team on $color", $at(painter::files($team, [])['f3.png'], 4, 4) === $color);
    }
    $look = static fn(string $slot, string $id, array $colors = []): array => catalog::check([$slot => ['id' => $id, 'colors' => $colors]], 3);
    $drawn = 0;
    foreach (catalog::config()['items'] as $item) {
        $drawn += (int)(painter::files('lanternlings', $look($item['slot'], $item['id']))['f2.png'] !== painter::files('lanternlings', [])['f2.png']);
    }
    $is('every accessory shows', $drawn === 19);
    $is('a color changes the picture', painter::files('candlelings', $look('headwear', 'beret', ['c1' => '#12ab34']))['f3.png'] !== painter::files('candlelings', $look('headwear', 'beret'))['f3.png']);
    // The middle of an uncovered eye is the same navy with a hat on.
    $is('a hat leaves the eyes alone', $at($plain['f3.png'], 213, 358) === $at(painter::files('candlelings', $look('headwear', 'top-hat'))['f3.png'], 213, 358));

    echo $failed ? "$failed failed\n" : "All passed\n";
    exit($failed ? 1 : 0);
}