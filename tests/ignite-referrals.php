<?php
// Checks Bring a Friend to Campfire without a Moodle site: the milestones, the words on the card, and that the
// parts fit together. tests/moodle-referrals.php does the rest against a real, private Moodle.
// Run with: php tests/ignite-referrals.php
namespace {
    if (PHP_SAPI !== 'cli') {
        exit(1);
    }
    define('MOODLE_INTERNAL', true);
    $config = [];
    $string = [];
    $checks = 0;
    $plugin = __DIR__ . '/../moodle/local/ignite';
    require $plugin . '/lang/en/local_ignite.php';

    function get_config(string $component, string $name) {
        global $config;
        return $config[$name] ?? false;
    }
    function get_string(string $key, string $component, $a = null): string {
        global $string;
        if (!isset($string[$key])) {
            throw new RuntimeException("FAIL There is no text for $key");
        }
        return preg_replace_callback('/\{\$a(?:->(\w+))?\}/', static fn(array $m): string => (string)(isset($m[1]) ? $a->{$m[1]} : $a), $string[$key]);
    }
    function check(bool $ok, string $message): void {
        global $checks;
        if (!$ok) {
            throw new RuntimeException('FAIL ' . $message);
        }
        $checks++;
        fwrite(STDERR, "PASS $message\n");
    }
}

namespace local_ignite {
    /** Stand-in for the switches: every one of them is on. */
    final class access {
        public static function enabled(string $feature): bool {
            return true;
        }
    }
}

namespace {
    require $plugin . '/classes/referrals.php';
    use local_ignite\referrals;

    // The table.
    check(referrals::MILESTONES === [1 => 10, 3 => 30, 5 => 50, 10 => 100, 25 => 250, 50 => 500, 100 => 1000] && referrals::WELCOME === 10,
        'The milestones and the welcome are the agreed ones');
    check(array_sum(referrals::MILESTONES) === 1940, 'All seven together are 1,940');
    foreach ([0 => 1, 1 => 3, 2 => 3, 3 => 5, 4 => 5, 5 => 10, 9 => 10, 10 => 25, 24 => 25, 25 => 50, 49 => 50, 50 => 100, 99 => 100, 100 => 0, 101 => 0] as $count => $next) {
        check(referrals::next($count) === $next, "After $count friends the next milestone is " . ($next ?: 'none'));
    }

    // The card, for every stage.
    $given = static fn(int $count, bool $welcome = false): array => ($welcome ? [0 => 10] : []) +
        array_filter(referrals::MILESTONES, static fn(int $friends): bool => $friends <= $count, ARRAY_FILTER_USE_KEY);
    foreach ([0 => '0 of 1 friend · 1 more for 10 Embers.', 1 => '1 of 3 friends · 2 more for 30 Embers.', 4 => '4 of 5 friends · 1 more for 50 Embers.',
            5 => '5 of 10 friends · 5 more for 100 Embers.', 99 => '99 of 100 friends · 1 more for 1,000 Embers.', 100 => 'All rewards earned', 101 => 'All rewards earned'] as $count => $words) {
        $view = referrals::view($count, 0, $given($count));
        check($view['progress'] === $words && $view['friends'] === $count . ($count === 1 ? ' friend' : ' friends'), "At $count the card says: $words");
        check(count($view['milestones']) === 7 && count(array_filter(array_column($view['milestones'], 'reached'))) === count($given($count)) &&
            count(array_keys(array_column($view['milestones'], 'state'), 'Next')) === ($count < 100 ? 1 : 0), "At $count the list says in words what is earned and what is next");
    }
    $view = referrals::view(5, 2, $given(5, true), 50);
    check([$view['total'], $view['waiting'], $view['won']] === ['100', '2 pending', 'You earned 50 Embers!'], 'The Embers are the milestones and the welcome together');
    // Its fuse has one bomb for each milestone, evenly apart. A bomb goes off exactly when its milestone is reached, never before.
    foreach ([0 => 0, 1 => 1, 2 => 1.5, 3 => 2, 4 => 2.5, 5 => 3, 7 => 3.4, 10 => 4, 24 => 4.933, 25 => 5, 49 => 5.96, 50 => 6, 99 => 6.98, 100 => 7, 101 => 7] as $count => $burnt) {
        check((float)referrals::view($count, 0, [])['burnt'] === (float)$burnt, "At $count friends the fuse has burnt $burnt bombs far");
    }
    check([$view['bombs'], $view['marks'], $view['drops']] === [7, '1,2,3,4,5,6,7', '10,30,50,100,250,500,1000'] &&
        str_contains($view['legend'], 'go off at 1, 3, 5, 10, 25, 50 and 100 friends'), 'The bombs and the words about them come from the one table of milestones');
    check(str_contains($view['welcome'], '10 welcome Embers'), 'The welcome is told apart from the milestones');
    check($view['lead'] === 'Share your link. When a new friend makes an account and signs in, they get 10 Embers. You earn Embers at each milestone.',
        'The offer is in the agreed words');
    check($string['referral_copy'] === 'Copy invite link' && $string['referral_earned'] === 'Embers from friends', 'So are the button and the count');

    // The switch decides, once the tables are there.
    $config = ['referrals' => 1];
    check(!referrals::on(), 'Without its tables the program stays off');
    $config['referraltables'] = 1;
    check(referrals::on(), 'With them the switch turns it on');

    // The parts fit together.
    $read = static fn(string $file): string => file_get_contents($plugin . '/' . $file);
    $all = '';
    foreach (['templates/bring_friend.mustache', 'templates/campfire_home.mustache', 'report.php', 'settings.php', 'classes/referrals.php',
            'templates/bring_friend_join.mustache', 'classes/task/referrals.php'] as $file) {
        $all .= $read($file);
    }
    preg_match_all('/\{\{#str\}\}\s*(\w+), local_ignite\s*\{\{\/str\}\}|get_string\(\'(referral\w*)\'/', $all, $used);
    foreach (array_unique(array_filter([...$used[1], ...$used[2]])) as $key) {
        check(isset($string[$key]) || in_array($key, ['referral_', 'referral_report_'], true), "There is a text for $key");
    }
    foreach (['attributed', 'qualified', 'pending', 'welcomes', 'milestones', 'embers'] as $key) {
        check(isset($string["referral_report_$key"]), "The staff report has a text for $key");
    }
    check(str_contains($read('db/upgrade.php'), "set_config('referrals', 0, 'local_ignite')"), 'An update leaves the program off');
    $xml = simplexml_load_string($read('db/install.xml'));
    $unique = [];
    foreach ($xml->xpath('//INDEX[@UNIQUE="true"]') as $index) {
        $unique[(string)$index->xpath('../..')[0]['NAME']][] = str_replace(' ', '', (string)$index['FIELDS']);
    }
    check(in_array('userid', $unique['local_ignite_referral'] ?? [], true), 'The database allows one inviter for an account');
    check(in_array('userid,friends', $unique['local_ignite_refgrant'] ?? [], true), 'and one grant for each milestone and one welcome');
    check(in_array('code', $unique['local_ignite_refcode'] ?? [], true) && in_array('userid', $unique['local_ignite_refcode'] ?? [], true), 'and one code for a learner');
    // The one count of Embers takes these in once. XP, the teams and the Shop's own sums never look at them.
    check(substr_count($read('classes/fuse.php'), 'referrals::') === 1, 'fuse.php adds these Embers once');
    foreach (['shop', 'gifts', 'hall', 'xp', 'campfire'] as $class) {
        check(!preg_match('/referral|refgrant/i', $read("classes/$class.php")), "$class.php knows nothing of these Embers");
    }
    $card = $read('templates/bring_friend.mustache');
    check(!str_contains($card, '{{{') && str_contains($card, 'readonly') && str_contains($card, 'role="status"') && str_contains($card, '<details>'), 'The card is escaped, selectable, spoken and folds');

    fwrite(STDERR, "\n");
    echo "$checks checks passed\n";
}
