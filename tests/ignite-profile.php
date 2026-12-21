<?php
// Checks the account menu setting and the learner's profile page without a Moodle site: the plugin's own classes run
// against small stand-ins for the Moodle classes and functions they call. Run with: php tests/ignite-profile.php
namespace core_user\output\myprofile {
    /** Stand-ins for Moodle's profile tree, with the same private lists and the same rules for adding and sorting. */
    class node {
        public function __construct(public readonly string $parentcat, public readonly string $name, public readonly string $title,
            public readonly ?string $after = null, public readonly ?string $url = null, public readonly ?string $content = null) {
        }
    }
    class category {
        private array $nodes = [];
        public function __construct(public readonly string $name, public readonly string $title,
            public readonly ?string $after = null, public readonly ?string $classes = null) {
        }
        public function add_node(node $node): void {
            $this->nodes[$node->name] = $node;
        }
        public function nodes(): array {
            return $this->nodes;
        }
    }
    class tree {
        private $categories = [];
        private $nodes = [];
        public function add_node(node $node): void {
            if (isset($this->nodes[$node->name])) {
                throw new \RuntimeException('Node name already used: ' . $node->name);
            }
            $this->nodes[$node->name] = $node;
        }
        public function add_category(category $category): void {
            $this->categories[$category->name] = $category;
        }
        /** As Moodle's: an entry whose section is missing is an error, and sections keep the order they are held in. */
        public function sort_categories(): array {
            foreach ($this->nodes as $node) {
                if (!isset($this->categories[$node->parentcat])) {
                    throw new \RuntimeException('Category does not exist: ' . $node->parentcat);
                }
                $this->categories[$node->parentcat]->add_node($node);
            }
            // What the page draws: each section that has entries, with the names of its entries.
            return array_filter(array_map(static fn(category $category): array => array_keys($category->nodes()), $this->categories));
        }
    }
}

namespace local_ignite {
    /** Stand-ins for the plugin's other classes: one signed-in learner, with switches the checks can flip. */
    final class access {
        public static array $off = [];
        public static function enabled(?string $feature = null): bool {
            return !in_array($feature ?? 'enabled', self::$off, true);
        }
    }
    final class xp {
        public static int $points = 240;
        public static function profile_current(): \stdClass {
            return (object)['xp' => self::$points, 'level' => 1 + intdiv(self::$points, 100), 'nextlevel' => 2 + intdiv(self::$points, 100),
                'withinlevel' => self::$points % 100, 'levelstep' => 100];
        }
    }
    final class fuse {
        public static array $collection = [];
        public static function current(): array {
            return ['ember' => 'ember.png', 'embers' => '120 Embers', 'shopurl' => '/local/ignite/shop.php', 'collection' => self::$collection];
        }
    }
    final class houses {
        public static ?\stdClass $house = null;
        public static function get_current(): ?\stdClass {
            return self::$house;
        }
    }
    final class campfire {
        public const TEAMS = ['lanternlings' => 'Lanternlings', 'forgelings' => 'Forgelings', 'candlelings' => 'Candlelings'];
        public static function ids(): array {
            return ['lanternlings' => 10, 'forgelings' => 11, 'candlelings' => 12];
        }
    }
    final class passport {
        public static array $earned = [];
        public static function collection_current(): array {
            return ['earned' => self::$earned];
        }
    }
}

namespace {
    if (PHP_SAPI !== 'cli') {
        exit(1);
    }
    define('MOODLE_INTERNAL', true);
    define('SITEID', 1);
    define('DEBUG_DEVELOPER', 32767);
    $plugin = __DIR__ . '/../moodle/local/ignite';
    $string = [];
    require $plugin . '/lang/en/local_ignite.php';
    $signedin = true;
    $allowed = true;

    function isloggedin(): bool {
        global $signedin;
        return $signedin;
    }
    function isguestuser(): bool {
        return false;
    }
    function has_capability(string $capability, $context): bool {
        global $allowed;
        return $capability === 'local/ignite:use' && $allowed;
    }
    /** As Moodle's: a missing string is an error, so a mistyped identifier fails the run. */
    function get_string(string $id, string $component, $a = null): string {
        global $string;
        if (!isset($string[$id])) {
            throw new RuntimeException("Missing language string: $id");
        }
        return preg_replace_callback('/\{\$a(?:->(\w+))?\}/', static fn($match) =>
            (string)(isset($match[1]) ? $a->{$match[1]} : $a), $string[$id]);
    }
    function userdate(int $time, string $format): string {
        return gmdate(['%B %Y' => 'F Y'][$format], $time);
    }
    function debugging(string $message, int $level): void {
        global $debugged;
        $debugged[] = $message;
    }
    final class context_system {
        public static function instance(): self {
            return new self();
        }
    }
    final class moodle_url {
        public function __construct(private string $path) {
        }
        public function out(bool $escaped = true): string {
            return $this->path;
        }
    }
    /** Keeps what each template is given, so the checks can read it. */
    final class fixture_output {
        public array $rendered = [];
        public function image_url(string $name, string $component): moodle_url {
            return new moodle_url($name . '.png');
        }
        public function render_from_template(string $template, array $data): string {
            $this->rendered[$template] = $data;
            return $template;
        }
    }
    $OUTPUT = new fixture_output();

    function check(bool $ok, string $message): void {
        if (!$ok) {
            throw new RuntimeException('FAIL ' . $message);
        }
        fwrite(STDERR, "PASS $message\n");
    }

    require $plugin . '/classes/navigation.php';
    require $plugin . '/classes/profile.php';
    use core_user\output\myprofile\category;
    use core_user\output\myprofile\node;
    use core_user\output\myprofile\tree;
    use local_ignite\access;
    use local_ignite\fuse;
    use local_ignite\houses;
    use local_ignite\navigation;
    use local_ignite\passport;
    use local_ignite\profile;
    use local_ignite\xp;

    // The account menu setting. This is the value Moodle ships and the live site had.
    $shipped = "profile,moodle|/user/profile.php\ngrades,grades|/grade/report/mygrades.php\n" .
        "calendar,core_calendar|/calendar/view.php?view=month\nprivatefiles,moodle|/user/files.php\n" .
        "reports,core_reportbuilder|/reportbuilder/index.php";
    $kept = "profile,moodle|/user/profile.php\ngrades,grades|/grade/report/mygrades.php";
    check(navigation::menu_setting($shipped) === $kept, 'Calendar, Private files and Reports leave the account menu; Profile and Grades stay');
    check(navigation::menu_setting(str_replace("\n", "\r\n", $shipped)) === $kept, 'The setting is read the same way with Windows line ends');
    check(navigation::menu_setting($kept) === $kept, 'A setting that is already trimmed is left exactly as it is');
    check(navigation::menu_setting($shipped . "\nHelp desk|/local/help.php\ncalendar,core_calendar|/calendar/view.php?view=day") ===
        $kept . "\nHelp desk|/local/help.php\ncalendar,core_calendar|/calendar/view.php?view=day",
        'A line staff added, or changed from the one Moodle ships, is kept');
    check(navigation::menu_setting('') === '', 'An empty setting stays empty');

    /** A profile as Moodle and its other plugins build it for a signed-in learner, before Ignite is called. */
    function moodle_tree(): tree {
        $tree = new tree();
        foreach (['contact', 'badges', 'privacyandpolicies', 'coursedetails', 'miscellaneous', 'reports', 'administration',
                'loginactivity', 'mobile'] as $name) {
            $tree->add_category(new category($name, ucfirst($name)));
        }
        foreach (['contact' => ['editprofile', 'email'], 'badges' => ['localbadges'], 'privacyandpolicies' => ['retentionsummary'],
                'coursedetails' => ['courseprofiles'], 'miscellaneous' => ['blogs', 'forumposts', 'learningplans'],
                'reports' => ['usersessions', 'grades'], 'loginactivity' => ['firstaccess', 'lastaccess'],
                'mobile' => ['mobileappqr', 'mobileappnode']] as $category => $names) {
            foreach ($names as $name) {
                $tree->add_node(new node($category, $name, $name));
            }
        }
        return $tree;
    }
    $all = moodle_tree()->sort_categories();

    // A learner's own profile.
    fuse::$collection = [
        ['month' => 202701, 'grade' => 'none', 'name' => 'January 2027', 'gradelabel' => 'Not earned yet', 'photo' => 'jan.jpg'],
        ['month' => 202612, 'grade' => 'gold', 'name' => 'December 2026', 'gradelabel' => 'Gold', 'photo' => 'dec.jpg']];
    passport::$earned = [['name' => 'Campfire Cup: December 2026', 'dateissued' => gmmktime(12, 0, 0, 1, 2, 2027),
        'imageurl' => 'cup.png', 'detailurl' => '/local/ignite/badge.php?id=5']];
    houses::$house = (object)['id' => 11, 'name' => 'Custom name'];
    $tree = moodle_tree();
    profile::extend($tree, true, null);
    check($tree->sort_categories() === ['ignitelevel' => ['ignitelevel'], 'ignitebadges' => ['ignitebadges'],
        'contact' => ['editprofile', 'email'], 'privacyandpolicies' => ['retentionsummary'], 'coursedetails' => ['courseprofiles']],
        'A learner’s own profile opens on their level and badges, then keeps only their details, privacy and courses');
    $level = $OUTPUT->rendered['local_ignite/profile_level'];
    check($level['name'] === 'Level 3' && $level['percent'] === 40 && $level['progress'] === '40 / 100 XP' &&
        $level['left'] === '60 XP to Level 4' && $level['total'] === '240 XP all time', 'The level bar says how far into the level the learner is');
    check($level['chips'] === [
        ['icon' => 'ember.png', 'value' => '120 Embers', 'label' => 'Spend them in the Shop', 'url' => '/local/ignite/shop.php'],
        ['icon' => 'campfire/forgelings-medal.png', 'value' => 'Forgelings', 'label' => 'Your Campfire', 'url' => '/local/ignite/passport.php']],
        'Under the bar are the learner’s Embers and their team, each linking to its page');
    $shelf = $OUTPUT->rendered['local_ignite/profile_badges'];
    check($shelf['count'] === '2 collected' && array_column($shelf['badges'], 'name') ===
        ['January 2027', 'December 2026', 'Campfire Cup: December 2026'],
        'The collection shows the monthly badges, then the badges Moodle awarded, and counts only the earned ones');
    check($shelf['badges'][0]['grade'] === 'none' && $shelf['badges'][1] === ['name' => 'December 2026', 'note' => 'Gold',
        'grade' => 'gold', 'photo' => 'dec.jpg', 'url' => ''] && $shelf['badges'][2] === ['name' => 'Campfire Cup: December 2026',
        'note' => 'January 2027', 'grade' => 'earned', 'photo' => 'cup.png', 'url' => '/local/ignite/badge.php?id=5'],
        'A monthly badge carries its grade, and an awarded badge the month it was earned and a link to its page');

    // A new learner: nothing earned, no team.
    xp::$points = 0;
    houses::$house = null;
    fuse::$collection = [['month' => 202701, 'grade' => 'none', 'name' => 'January 2027', 'gradelabel' => 'Not earned yet', 'photo' => '']];
    passport::$earned = [];
    profile::extend(moodle_tree(), true, null);
    $level = $OUTPUT->rendered['local_ignite/profile_level'];
    check($level['name'] === 'Level 1' && $level['percent'] === 0 && $level['left'] === '100 XP to Level 2' &&
        $level['chips'][1] === ['icon' => '', 'value' => 'No Campfire yet', 'label' => 'Choose a team to support',
            'url' => '/local/ignite/passport.php'], 'A new learner starts at Level 1 with an empty bar and is asked to choose a team');
    check($OUTPUT->rendered['local_ignite/profile_badges']['count'] === '0 collected', 'A badge that is not earned yet is not counted');

    // With parts of Ignite switched off.
    access::$off = ['passport'];
    $tree = moodle_tree();
    profile::extend($tree, true, null);
    check(isset($tree->sort_categories()['badges']) && $OUTPUT->rendered['local_ignite/profile_level']['chips'][1]['url'] ===
        '/local/ignite/choosehearth.php', 'Without Campfire, Moodle’s own badge list stays and the team link goes to the team chooser');
    access::$off = ['passport', 'fuse', 'houses'];
    $tree = moodle_tree();
    profile::extend($tree, true, null);
    check(array_keys($tree->sort_categories()) === ['ignitelevel', 'contact', 'badges', 'privacyandpolicies', 'coursedetails'] &&
        $OUTPUT->rendered['local_ignite/profile_level']['haschips'] === false,
        'Without the fuse and Campfire there is no badge collection and nothing under the level bar');
    check(profile::shelf(null) === null, 'A site with no badges to collect has no collection');
    access::$off = [];

    // Profiles that are not the learner's own full profile.
    $tree = moodle_tree();
    profile::extend($tree, false, null);
    $other = $all;
    unset($other['mobile']);
    check($tree->sort_categories() === $other, 'Someone else’s profile loses only the mobile app section, so staff keep reports and login times');
    $tree = moodle_tree();
    profile::extend($tree, true, (object)['id' => 33]);
    check($tree->sort_categories() === $other, 'A learner’s profile inside a course loses only the mobile app section');
    $tree = moodle_tree();
    profile::extend($tree, true, (object)['id' => SITEID]);
    check(array_key_first($tree->sort_categories()) === 'ignitelevel', 'The site itself counts as the full profile');

    // Where Ignite steps back.
    foreach (['Ignite switched off' => static function(): void { access::$off = ['enabled']; },
            'a signed-out visitor' => static function(): void { $GLOBALS['signedin'] = false; },
            'an account that may not use Ignite' => static function(): void { $GLOBALS['allowed'] = false; }] as $case => $arrange) {
        $arrange();
        $tree = moodle_tree();
        profile::extend($tree, true, null);
        check($tree->sort_categories() === $all, "The profile is Moodle’s own for $case");
        [access::$off, $signedin, $allowed] = [[], true, true];
    }

    // A dropped section is emptied, not removed, so a plugin that adds to it afterwards does not break the page.
    $tree = moodle_tree();
    profile::extend($tree, true, null);
    $tree->add_node(new node('reports', 'late', 'Added by a later plugin'));
    check($tree->sort_categories()['reports'] === ['late'], 'A plugin that adds to a dropped section afterwards still works');

    // A tree Ignite cannot read is left exactly as Moodle built it.
    $debugged = [];
    $tree = moodle_tree();
    $held = new ReflectionProperty(tree::class, 'nodes');
    $held->setValue($tree, $held->getValue($tree) + ['odd' => 'not an entry']);
    $before = $held->getValue($tree);
    profile::reshape($tree, ['mobile'], ['coursedetails']);
    check($held->getValue($tree) === $before && count($debugged) === 1 &&
        array_key_first((new ReflectionProperty(tree::class, 'categories'))->getValue($tree)) === 'contact',
        'A profile tree Ignite cannot read is left as Moodle built it, with a note for developers');
    fwrite(STDERR, "All profile and account menu checks passed\n");
}
