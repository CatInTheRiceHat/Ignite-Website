<?php
// Checks the welcome plugin without a Moodle site: its own classes run against the small stand-ins below, and its SQL
// runs on an in-memory SQLite database. Run with: php tests/ignite-welcome.php
namespace core\hook\output {
    final class before_footer_html_generation {
        public string $html = '';
        public function add_html(string $html): void { $this->html .= $html; }
    }
}
namespace core\session {
    final class manager {
        public static bool $loginas = false;
        public static function is_loggedinas(): bool { return self::$loginas; }
    }
}
namespace core\lock {
    final class lock_config {
        public static bool $free = true;
        public static int $held = 0;
        public static function get_lock_factory(string $type): self { return new self(); }
        public function get_lock(string $name, int $wait) {
            if (!self::$free) { return false; }
            self::$held++;
            return new class { public function release(): void { lock_config::$held--; } };
        }
    }
}

namespace core_course\external {
    final class course_summary_exporter {
        public static function get_course_image($course) { return $course->picture ? 'https://learn.example/' . $course->id . '.jpg' : false; }
    }
}
namespace local_ignite {
    /** Stands in for inviting friends, whose own checks are in ignite-referrals.php. */
    final class referrals {
        public const WELCOME = 10;
        public const MILESTONES = [1 => 10, 3 => 30];
        public static bool $on = false;
        public static array $learners = [];
        public static array $members = [];
        public static function on(): bool { return self::$on; }
        public static function eligible(\stdClass $user): bool { return in_array((int)$user->id, self::$learners, true); }
        public static function invites(\stdClass $user): bool { return self::eligible($user) && in_array((int)$user->id, self::$members, true); }
    }
    /** Stands in for the Matches page, whose cards are Moodle activities. Its own checks are in ignite-torchboard.php. */
    final class torchboard {
        public static function data(): array { global $matches; return ['open' => $matches]; }
    }
    /** Stands in for the catalog, whose facts come from Moodle's course fields. */
    final class course_catalog {
        public static function describe(array $courses): array {
            return array_map(static fn($course) => ['weeks' => $course->weeks, 'topic' => 'Life Skills'], $courses);
        }
    }
}
namespace local_ignite_avatar {
    /** Stands in for the profile pictures plugin. */
    final class avatar {
        public static bool $on = false;
        public static function available(): bool { return self::$on; }
    }
    final class catalog {
        public static function find(string $kind, string $id): ?array { return $kind === 'headwear' ? ['id' => $id, 'name' => ucwords(str_replace('-', ' ', $id))] : null; }
    }
}

namespace {
    define('SITEID', 1);
    define('MOODLE_INTERNAL', true);
    define('PARAM_BOOL', 'bool');
    define('PARAM_TEXT', 'text');
    define('PARAM_ALPHA', 'alpha');
    define('MUST_EXIST', 2);
    define('NULL_NOT_ALLOWED', false);
    define('URL_MATCH_BASE', 0);
    const PLUGIN = __DIR__ . '/../moodle/local/ignite_welcome';
    ini_set('error_log', '/dev/null');

    final class core_user { public static function is_current_user($user): bool { global $USER; return $user->id == $USER->id; } }
    final class moodle_url {
        public function __construct(public string $path) {}
        public function out(bool $escaped = true): string { return $this->path; }
        public function compare(moodle_url $url, int $match): bool { return $this->path === $url->path; }
    }
    final class context_course { public static function instance(int $id): self { return new self(); } }
    final class output {
        public function image_url(string $name, string $component): moodle_url { return new moodle_url("/$component/$name"); }
    }
    function get_courses(string $category, string $sort, string $fields): array { global $courses; return $courses; }
    function enrol_get_my_courses($fields = null, $sort = null, int $limit = 0): array { global $mine; return array_slice($mine ?? [], 0, $limit ?: null, true); }
    function s($text): string { return htmlspecialchars((string)$text, ENT_QUOTES); }
    /** As Moodle's: names come back ready for a page, with their special characters escaped. */
    function format_string(string $text, bool $links, array $options): string { return htmlspecialchars($text, ENT_QUOTES); }
    final class page {
        public bool $editing = false;
        public ?moodle_url $url;
        public function has_set_url(): bool { return (bool)$this->url; }
        public function user_is_editing(): bool { return $this->editing; }
    }
    final class db {
        public PDO $pdo;
        public function __construct() {
            $this->pdo = new PDO('sqlite::memory:');
            $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            $this->pdo->exec('CREATE TABLE user (id INTEGER, confirmed INTEGER, deleted INTEGER, timecreated INTEGER)');
            $this->pdo->exec('CREATE TABLE user_preferences (userid INTEGER, name TEXT, value TEXT)');
            $this->pdo->exec('CREATE TABLE enrol (courseid INTEGER, enrol TEXT, status INTEGER, customint6 INTEGER)');
        }
        public function run(string $sql, array $params = []): PDOStatement {
            $query = $this->pdo->prepare($sql);
            $query->execute($params);
            return $query;
        }
        public function get_record(string $table, array $match, string $fields, int $strict): \stdClass { return (object)$match; }
        public function count_records_select(string $table, string $select, array $params): int {
            return (int)$this->run("SELECT COUNT(1) FROM $table WHERE $select", $params)->fetchColumn();
        }
        public function get_fieldset_select(string $table, string $field, string $select): array {
            return $this->run("SELECT $field FROM $table WHERE $select")->fetchAll(PDO::FETCH_COLUMN);
        }
        public function record_exists(string $table, array $match): bool {
            return $this->count_records_select($table, implode(' AND ', array_map(static fn($k) => "$k = :$k", array_keys($match))), $match) > 0;
        }
    }
    function get_config(string $component, ?string $name = null) {
        global $config;
        return $name === null ? (object)$config[$component] : ($config[$component][$name] ?? false);
    }
    function isloggedin(): bool { global $USER; return $USER->id > 0; }
    function isguestuser(): bool { global $USER, $CFG; return $USER->id == $CFG->siteguest; }
    function sesskey(): string { return 'key'; }
    function optional_param(string $name, $default, string $type) { global $query; return $query[$name] ?? $default; }
    function get_user_preferences(string $name, $default = null, $user = null) {
        global $DB, $USER;
        $value = $DB->run('SELECT value FROM user_preferences WHERE userid = ? AND name = ?', [$user ?? $USER->id, $name])->fetchColumn();
        return $value === false ? $default : $value;
    }
    function set_user_preference(string $name, $value): void {
        global $DB, $USER;
        $DB->run('DELETE FROM user_preferences WHERE userid = ? AND name = ?', [$USER->id, $name]);
        $DB->run('INSERT INTO user_preferences VALUES (?, ?, ?)', [$USER->id, $name, (string)$value]);
    }
    function get_string(string $id, string $component, $a = null): string {
        $string = [];
        require PLUGIN . ($component === 'local_ignite' ? '/../ignite/lang/en/local_ignite.php' : '/lang/en/local_ignite_welcome.php');
        if (!in_array($component, ['local_ignite', 'local_ignite_welcome'], true) || !isset($string[$id])) { throw new RuntimeException("No words for $id in $component"); }
        foreach (is_object($a) ? (array)$a : [] as $key => $value) { $string[$id] = str_replace('{$a->' . $key . '}', (string)$value, $string[$id]); }
        return is_object($a) ? $string[$id] : str_replace('{$a}', (string)$a, $string[$id]);
    }
    spl_autoload_register(static function (string $class): void {
        if (str_starts_with($class, 'local_ignite_welcome\\')) {
            require PLUGIN . '/classes/' . str_replace('\\', '/', substr($class, strlen('local_ignite_welcome\\'))) . '.php';
        } else if (str_starts_with($class, 'local_ignite\\')) {
            require PLUGIN . '/../ignite/classes/' . substr($class, strlen('local_ignite\\')) . '.php';
        }
    });
    require PLUGIN . '/lib.php';

    use local_ignite_welcome\welcome;

    $checks = 0;
    function check(bool $ok, string $message): void {
        global $checks;
        if (!$ok) { throw new RuntimeException('FAILED: ' . $message); }
        $checks++;
        echo "PASS $message\n";
    }
    /** A fresh site with this person on their own Home for the first time. */
    function visit(int $id, string $firstname = 'Maya'): void {
        global $CFG, $DB, $USER, $PAGE, $OUTPUT, $config, $query, $courses, $matches;
        $CFG = (object)['siteguest' => 1];
        $config = ['local_ignite_welcome' => ['enabled' => 1], 'local_ignite' => ['enabled' => 1, 'fuse' => 1, 'passport' => 1, 'torchboard' => 1, 'shop' => 1,
            'shopminimum' => 500, 'fusegoal' => 250, 'fusegoals' => '{"202612":300,"202611":200}']];
        $query = [];
        \core\session\manager::$loginas = false;
        \core\lock\lock_config::$free = true;
        $DB = new db();
        // Guest, administrator, removed spam account, unconfirmed account, then members. 8 has the same second as 7.
        foreach ([[1, 1, 0, 0], [2, 1, 0, 0], [3, 1, 1, 10], [4, 0, 0, 20], [5, 1, 0, 30], [7, 1, 0, 50], [8, 1, 0, 50], [6, 1, 0, 90]] as $row) {
            $DB->run('INSERT INTO user VALUES (?, ?, ?, ?)', $row);
        }
        // The site itself, a hidden course, one that is closed, one with no picture, and four that are open.
        $courses = [];
        foreach ([[1, 'Site', 1, 0], [10, 'Hidden', 0, 1], [11, 'Closed', 1, 1], [12, 'Plain', 1, 0], [13, 'Brands & Design', 1, 1],
                [14, 'Money', 1, 1], [15, 'Teams', 1, 1], [16, 'Stocks', 1, 1]] as [$course, $name, $visible, $picture]) {
            $courses[$course] = (object)['id' => $course, 'fullname' => $name, 'visible' => $visible, 'picture' => $picture,
                'weeks' => $course === 14 ? '' : '6'];
            $DB->run('INSERT INTO enrol VALUES (?, ?, 0, ?)', [$course, 'self', $course >= 12 ? 1 : 0]);
        }
        // A vote, one Match with a picture and one without.
        $matches = [['vote' => true, 'name' => 'Next Theme', 'prize' => '', 'image' => ''],
            ['vote' => false, 'name' => 'The Hoodie Match', 'prize' => 'Win Embers', 'image' => 'https://learn.example/hoodie.jpg'],
            ['vote' => false, 'name' => 'Name Our Mascot', 'prize' => 'Win Embers', 'image' => '']];
        $OUTPUT = new output();
        be($id, $firstname);
        $PAGE = new page();
        $PAGE->url = new moodle_url('/my/index.php');
    }
    function be(int $id, string $firstname = 'Maya'): void {
        global $DB, $USER;
        $USER = (object)['id' => $id, 'firstname' => $firstname,
            'timecreated' => (int)$DB->run('SELECT timecreated FROM user WHERE id = ?', [$id])->fetchColumn()];
    }
    function html(): string {
        $hook = new \core\hook\output\before_footer_html_generation();
        welcome::footer($hook);
        return $hook->html;
    }
    function data(): array {
        preg_match('~<script type="application/json" id="ignite-welcome-data">(.*?)</script>~s', html(), $found);
        return json_decode($found[1] ?? 'null', true) ?? [];
    }

    visit(5);
    $data = data();
    check($data['hello'] === 'Welcome to Ignite, Maya!', 'a new person is greeted by name');
    check($data['number'] === 'You’re Ignite’s #2 Member', 'the number leaves out the guest, removed and unconfirmed accounts');
    check(array_column($data['steps'], 'key') === ['fuse', 'badge', 'courses', 'campfire', 'matches', 'shop'], 'the tour covers the six parts in order');
    check(str_contains($data['steps'][0]['text'], ' 300 XP'), 'the fuse step names this month’s fuse length');
    check(str_contains($data['steps'][5]['text'], 'at least 500 Embers'), 'the shop step names the smallest package');
    check($data['words']['count'] === '{step} of {steps}', 'the page script is left to fill in the step count');
    check(!preg_match('/\{\$a/', json_encode($data)), 'no placeholder is left in the words');
    check(\core\lock\lock_config::$held === 0, 'the lock is let go');
    $looks = array_column($data['steps'], 'look', 'key');
    check(array_keys($looks) === ['courses', 'campfire', 'matches', 'shop'], 'each tab’s step has a look inside it');
    check(array_column($looks['courses']['items'], 'name') === ['Brands & Design', 'Money', 'Teams'],
        'the courses shown are visible, open and have a picture, with plain names');
    check(array_column($looks['courses']['items'], 'note') === ['6 Weeks', 'Life Skills', '6 Weeks'], 'a course with no length shows its topic');
    check(array_column($looks['campfire']['items'], 'name') === ['Lanternlings', 'Forgelings', 'Candlelings'], 'all three Campfires are shown');
    check(array_column($looks['matches']['items'], 'name') === ['The Hoodie Match', 'Name Our Mascot'], 'the Matches on the board are shown, without its votes');
    check($looks['matches']['vote'] === 'Cast Vote', 'the vote a Match turns into has the button of the real one');
    check(array_column($looks['matches']['items'], 'image') === ['https://learn.example/hoodie.jpg', '/local_ignite/sol'], 'Sol stands in for a Match with no picture');
    check(array_column($looks['shop']['items'], 'name') === ['Burning Questions Notebook', 'Sol Mate', 'Carry the Torch Tote']
        && array_column($looks['shop']['items'], 'note') === ['250 Embers', '250 Embers', '500 Embers'], 'the notebook, plush and tote are shown at the Shop’s prices');
    $pictures = array_merge([$looks['campfire']['back'], $looks['campfire']['logs'], $looks['matches']['icon'], $looks['shop']['icon']],
        array_column($looks['campfire']['items'], 'image'), array_column($looks['shop']['items'], 'image'));
    check(!array_filter($pictures, static fn($src) => !glob(PLUGIN . '/../ignite/pix/' . substr($src, strlen('/local_ignite/')) . '.*')),
        'every picture from the plugin is there');

    visit(5);
    foreach ([14, 15, 16] as $course) { $DB->run('UPDATE enrol SET customint6 = 0 WHERE courseid = ?', [$course]); }
    check(array_column(data()['steps'][2]['look']['items'], 'name') === ['Brands & Design', 'Closed', 'Money'], 'closed courses fill in when few are open');
    $courses = [];
    check(!isset(data()['steps'][2]['look']) && count(data()['steps']) === 6, 'with no course to show, the step has only its words');
    $matches = [];
    check(!isset(data()['steps'][4]['look']) && data()['steps'][4]['key'] === 'matches', 'with nothing on the board, the Matches step has only its words');
    $DB->pdo->exec('DROP TABLE enrol');
    check(count(data()['steps']) === 6 && isset(data()['steps'][5]['look']), 'a look that cannot be made leaves the tour whole');

    visit(7);
    check(welcome::number() === 3, 'accounts are numbered in the order they were made');
    be(8);
    check(welcome::number() === 4, 'two accounts made in the same second get two numbers');
    be(6);
    check(welcome::number() === 5, 'the latest account is last');
    $DB->run('UPDATE user SET confirmed = 1 WHERE id = 4');
    be(7);
    check(welcome::number() === 3, 'a number never changes once shown');
    be(5);
    check(welcome::number() === 6, 'a number someone else already has is passed over');

    visit(5, '</script><b>&');
    check(substr_count(html(), '</script>') === 2 && data()['hello'] === 'Welcome to Ignite, </script><b>&!', 'a name cannot break out of the page data');

    $hidden = static function (string $what, callable $change): void { visit(5); set_user_preference(welcome::NEWS, 'friendslanguages'); $change(); check(html() === '', $what); };
    $hidden('nothing is shown once it is finished or skipped', static fn() => set_user_preference(welcome::DONE, 1));
    $hidden('nothing is shown while the plugin is switched off', static function () { global $config; $config['local_ignite_welcome']['enabled'] = 0; });
    $hidden('nothing is shown on another page', static function () { global $PAGE; $PAGE->url = new moodle_url('/my/courses.php'); });
    $hidden('nothing is shown on a page without an address', static function () { global $PAGE; $PAGE->url = null; });
    $hidden('nothing is shown while Home is being edited', static function () { global $PAGE; $PAGE->editing = true; });
    $hidden('nothing is shown to staff signed in as someone else', static function () { \core\session\manager::$loginas = true; });
    $hidden('nothing is shown to a guest', static fn() => be(1));
    $hidden('Home still opens when the number cannot be worked out', static function () { \core\lock\lock_config::$free = false; });

    visit(5);
    set_user_preference(welcome::DONE, 1);
    $query = ['welcome' => true];
    check(data()['number'] === 'You’re Ignite’s #2 Member', 'the welcome can be asked for again');

    visit(5);
    $config['local_ignite'] = ['enabled' => 1, 'fuse' => 0, 'passport' => 0, 'torchboard' => 0, 'shop' => 1];
    check(array_column(data()['steps'], 'key') === ['courses'], 'parts that are switched off are left out');
    visit(5);
    $config['local_ignite']['shopminimum'] = 0;
    check(!str_contains(data()['steps'][5]['text'], 'at least'), 'a shop with no smallest package does not name one');

    visit(5);
    \local_ignite_avatar\avatar::$on = true;
    $sol = data()['steps'][6] ?? [];
    check(($sol['key'] ?? '') === 'sol' && $sol['title'] === 'Customize Your Sol', 'the tour ends on dressing up Sol where profile pictures are on');
    check(array_column($sol['look']['items'], 'name') === ['Wizard Hat', 'Sleeping Cat', 'Crown']
        && !array_filter(array_column($sol['look']['items'], 'image'), static fn($src) => !is_file(PLUGIN . '/pix/' . basename($src) . '.jpg')),
        'that step shows three hats, each with its picture in the plugin');
    \local_ignite_avatar\avatar::$on = false;

    visit(5);
    check(data()['words']['finish'] === 'Pick Your First Course' && data()['courses'] === '/course/index.php', 'someone with no course ends the tour on the course list');
    visit(5);
    $mine = [11 => (object)['id' => 11]];
    check(data()['words']['finish'] === 'Start Learning' && data()['courses'] === '', 'someone with a course ends the tour on Home');
    $mine = [];

    $listed = local_ignite_welcome_user_preferences();
    check(array_keys($listed) === [welcome::DONE, welcome::NEWS, welcome::STOP, welcome::NOTE], 'a browser may set only the finished mark, the announcement and the notes, never the number');
    check(!($listed[welcome::NEWS]['permissioncallback'])((object)['id' => 7]), 'and the announcement only for oneself');
    check(($listed[welcome::STOP]['cleancallback'])('Hello') === '' && !($listed[welcome::STOP]['permissioncallback'])((object)['id' => 7]),
        'a browser can only clear its own person’s note, never write one');
    check(($listed[welcome::NOTE]['cleancallback'])('Hello') === '' && !($listed[welcome::NOTE]['permissioncallback'])((object)['id' => 7]),
        'and the same goes for a note with good news');

    visit(5);
    set_user_preference(welcome::STOP, "Please stop.\n<b>Now</b>");
    check(str_contains(html(), '<dialog') && str_contains(html(), "Please stop.<br />\n&lt;b&gt;Now&lt;/b&gt;") && !str_contains(html(), 'ignite-welcome-data'),
        'a note from staff pops up before the welcome, with its words escaped');
    be(7);
    check(!str_contains(html(), '<dialog'), 'nobody else sees that note');
    be(5);
    set_user_preference(welcome::STOP, '');
    check(!str_contains(html(), '<dialog') && data() !== [], 'once closed the note is gone, and the welcome shows as usual');
    set_user_preference(welcome::NOTE, 'We fixed <it>!');
    check(str_contains(html(), 'pix/sol-note.webp') && str_contains(html(), 'We fixed &lt;it&gt;!') && str_contains(html(), 'data-name="' . welcome::NOTE . '" data-value=""')
        && !str_contains(html(), 'sol-stop'), 'good news comes with the waving Sol, and closing it clears that note');
    set_user_preference(welcome::STOP, 'Stop');
    check(str_contains(html(), 'sol-stop.webp') && substr_count(html(), '<dialog') === 1, 'with both kinds waiting, they come one at a time');
    set_user_preference(welcome::STOP, ''); set_user_preference(welcome::NOTE, '');
    $hidden('a note waits until the person is on Home themselves', static function () {
        set_user_preference(welcome::STOP, 'Stop'); \core\session\manager::$loginas = true;
    });

    // The announcements: the translated courses first, then inviting friends.
    $languages = static fn(): bool => str_contains(html(), 'id="ignite-languages"');
    $news = static fn(): bool => str_contains(html(), 'id="ignite-news"');
    visit(5);
    $config['local_ignite']['enabled'] = $config['local_ignite']['passport'] = 1;
    \local_ignite\referrals::$learners = [5, 6];
    \local_ignite\referrals::$members = [5];
    \local_ignite\referrals::$on = true;
    check(!$news() && !$languages() && data() !== [], 'on a first visit the welcome comes alone, without an announcement');
    set_user_preference(welcome::DONE, 1);
    $shown = html();
    check($languages() && substr_count($shown, '<dialog') === 1 && str_contains($shown, 'Courses in Your Language') && str_contains($shown, 'sol-reading.webp') && substr_count($shown, '<bdi lang=') === 14 && str_contains($shown, '<bdi lang="ar">العربية</bdi> ·</span> ') && str_contains($shown, 'data-value="languages"'),
        'after that, the translated courses are announced first, alone');
    set_user_preference(welcome::NEWS, 'friends');
    check(str_contains(html(), 'data-value="friendslanguages"'), 'someone who has closed the older announcement still gets it');
    set_user_preference(welcome::NEWS, 'friendslanguages');
    check(html() === '', 'and with both closed nothing comes back');
    set_user_preference(welcome::NEWS, 'languages');
    $shown = html();
    check($news() && str_contains($shown, 'You have your own invite link now!') && str_contains($shown, 'they get 10 Embers') && str_contains($shown, 'passport.php#bring-a-friend') && str_contains($shown, 'Get My Invite Link'),
        'after that, someone in a team is told about their link');
    set_user_preference(welcome::STOP, 'Stop');
    check(!$news() && substr_count(html(), '<dialog') === 1, 'a note from staff comes before the announcement');
    set_user_preference(welcome::STOP, '');
    preg_match('/data-name="(\w+)" data-value="(\w+)"/', $shown, $saved);
    check($saved[1] === welcome::NEWS && array_key_exists($saved[1], $listed), 'closing it saves a mark a browser may set');
    set_user_preference($saved[1], $saved[2]);
    check(!$news(), 'and then it does not come back');
    $query['news'] = 'friends';
    check($news(), 'unless they ask for it');
    $query['news'] = 'languages';
    check($languages(), 'and the same goes for the other one');
    unset($query['news']);
    be(6);
    set_user_preference(welcome::DONE, 1);
    set_user_preference(welcome::NEWS, 'languages');
    check($news() && str_contains(html(), 'Join a Campfire team') && str_contains(html(), 'Pick a Campfire') && !str_contains(html(), 'You have your own'), 'someone without a team is told to pick one');
    \core\session\manager::$loginas = true;
    check(html() === '', 'staff looking at the site as them do not see it');
    \core\session\manager::$loginas = false;
    \local_ignite\referrals::$on = false;
    $query['news'] = 'friends';
    check(html() === '', 'switched off, there is no invitation for anyone');
    unset($query['news']);
    \local_ignite\referrals::$on = true;
    be(7);
    set_user_preference(welcome::DONE, 1);
    set_user_preference(welcome::NEWS, 'languages');
    check(html() === '', 'staff are not told to invite anybody');
    \local_ignite\referrals::$on = false;
    be(5);

    check(is_file(PLUGIN . '/../ignite/pix/campfire/hero-3.jpg'), 'the announcement’s picture is there');
    check(is_file(PLUGIN . '/stop.js') && is_file(PLUGIN . '/pix/sol-stop.webp') && is_file(PLUGIN . '/pix/sol-note.webp') && is_file(PLUGIN . '/pix/sol-reading.webp'), 'the notes’ script and pictures are there');
    check(($listed[welcome::DONE]['permissioncallback'])((object)['id' => 5]) && !($listed[welcome::DONE]['permissioncallback'])((object)['id' => 7]),
        'the mark can be set only for oneself');
    check(is_file(PLUGIN . '/welcome.js') && is_file(PLUGIN . '/welcome.css'), 'the page’s script and stylesheet are there');
    echo "\n$checks checks passed\n";
}
