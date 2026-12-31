<?php
// Checks the monthly fuse and the Shop without a Moodle site: the plugin's own classes run against
// small stand-ins for the Moodle functions they call. Run with: php tests/ignite-fuse.php
// With --json it also prints the data the Home and Shop templates receive.
namespace local_ignite {
    /** Stand-in for the plugin's access checks: one signed-in learner, and a fuse switch the checks can flip. */
    final class access {
        public static bool $fuse = true;
        public static bool $shop = true;
        public static bool $cashin = true;
        public static function learner(?string $feature = null): int {
            return 7;
        }
        public static function administrator(): void {
        }
        /** Stand-in for the learner's own lock: the work simply runs. */
        public static function locked(string $resource, callable $operation) {
            return $operation();
        }
        public static function enabled(?string $feature = null): bool {
            return match ($feature) {
                'fuse' => self::$fuse,
                'shop' => self::$shop,
                'shopcashin' => self::$cashin,
                default => true,
            };
        }
    }

    /** Stand-in for inviting friends, which tests/moodle-referrals.php checks: the Embers it gave the learner. */
    final class referrals {
        public static int $embers = 0;
        public static function embers(int $userid): int {
            return self::$embers;
        }
    }

    /** Stand-in for gift codes, which tests/ignite-gifts.php checks: what the learner has redeemed, and the Shop's box for a code. */
    final class gifts {
        public static int $embers = 0;
        public static function embers(int $userid): int {
            return self::$embers;
        }
        public static function box(int $userid, string $result = ''): ?array {
            return $result === '' ? null : ['result' => $result];
        }
    }
}

namespace local_ignite_avatar {
    /** Stand-in for the avatar plugin's list of co-founders. */
    final class catalog {
        public static array $cofounders = [];
        public static function cofounder(int $userid): bool {
            return in_array($userid, self::$cofounders, true);
        }
    }
}

namespace core\hook\output {
    /** Stand-in for Moodle's end-of-page hook: it keeps what it is given. */
    final class before_footer_html_generation {
        public string $html = '';
        public function add_html(?string $output): void {
            $this->html .= $output;
        }
    }
}

namespace {
    if (PHP_SAPI !== 'cli') {
        exit(1);
    }
    define('MOODLE_INTERNAL', true);
    $plugin = __DIR__ . '/../moodle/local/ignite';
    $string = [];
    require $plugin . '/lang/en/local_ignite.php';
    $config = [];
    $awards = [];
    $shares = []; // Every learner's proof XP by team for a month, as the blast query groups it.
    $team = 0; // The signed-in learner's team.
    $cups = []; // Published Campfire Cups: each closed month's team totals, as they are stored.
    $sides = []; // The signed-in learner's standing awards with a team, oldest first.

    function get_config(string $component, string $name) {
        global $config;
        return $config[$name] ?? false;
    }
    function set_config(string $name, $value, string $component): void {
        global $config;
        $config[$name] = $value;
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
    function userdate(int $time, string $format, string $zone = 'America/Los_Angeles'): string {
        return (new DateTimeImmutable('@' . $time))->setTimezone(new DateTimeZone($zone))
            ->format(['%b' => 'M', '%B' => 'F', '%B %Y' => 'F Y', '%B %d, %Y' => 'F j, Y'][$format]);
    }
    define('MUST_EXIST', 2);
    function sesskey(): string {
        return 'sesskey';
    }
    function require_sesskey(): void {
    }
    function fullname(stdClass $user): string {
        return $user->firstname . ' ' . $user->lastname;
    }
    /** Stand-in for Moodle's list of countries. */
    function get_string_manager(): object {
        return new class {
            public function get_list_of_countries(bool $all): array {
                return ['CA' => 'Canada', 'SG' => 'Singapore', 'US' => 'United States'];
            }
        };
    }
    $staff = true; // Whether the signed-in account may configure the site.
    function has_capability(string $capability, $context): bool {
        global $staff;
        return in_array($capability, ['moodle/site:config', 'local/ignite:configure'], true) && $staff;
    }
    final class context_system {
        public static function instance(): self {
            return new self();
        }
    }
    final class moodle_url {
        public function __construct(private string $path, private array $params = []) {
        }
        public function out(bool $escaped = true): string {
            return $this->path . ($this->params ? '?' . http_build_query($this->params) : '');
        }
    }
    final class core_text {
        public static function strlen(string $text): int {
            return mb_strlen($text);
        }
        public static function substr(string $text, int $start, int $length): string {
            return mb_substr($text, $start, $length);
        }
    }
    /** Hands back sample awards, after checking each query asks only for standing proof XP. */
    final class fixture_db {
        use fixture_orders;
        public function get_records_sql(string $sql, array $params): array {
            global $awards, $shares, $sides;
            if (str_contains($sql, 'x.houseid <> 0')) {
                check(str_contains($sql, 'x.reversed = 0') && str_contains($sql, 'ORDER BY x.timeearned') && $params === [7],
                    'The learner’s team in each month comes from their own standing awards, oldest first');
                return $sides;
            }
            $proof = str_contains($sql, "x.conditiontype = 'pass' OR cm.completiongradeitemnumber IS NOT NULL") &&
                str_contains($sql, 'x.reversed = 0');
            if (str_contains($sql, 'GROUP BY x.userid, x.houseid')) {
                check($proof && count($params) === 1, 'Blasts are worked out from one month of standing proof XP');
                return $shares;
            }
            check($proof && $params === [7], 'Only the learner’s own, standing proof XP is read');
            return $awards;
        }
        public function get_records_sql_menu(string $sql): array {
            global $sizes;
            check(str_contains($sql, '{local_ignite_member} GROUP BY houseid'), 'The teams are ordered by how many members they have');
            return $sizes;
        }
        public function get_records_menu(string $table, array $conditions, string $sort, string $fields): array {
            global $cups;
            check($table === 'local_ignite_cup' && $conditions === [] && $fields === 'earnmonth, totals', 'The published Cups are read');
            return $cups;
        }
        public function get_field(string $table, string $field, array $conditions, int $strictness = 0) {
            global $team, $orders;
            if ($table === 'local_ignite_order') {
                return $orders[$conditions['id']]->$field;
            }
            check($table === 'local_ignite_member' && $field === 'houseid' && $conditions === ['userid' => 7], 'The learner’s own team is looked up');
            return $team ?: false;
        }
    }
    $orders = []; // The Shop's packages, as rows of its table.
    $wins = []; // The places the learner has in Matches.
    $entered = 0; // The Matches they entered without placing.
    $opened = []; // When the learner's XP for activities without a grade was earned.
    $openedxp = 0; // The XP the learner has this month from things that are only opened.
    $moved = []; // What was changed when a learner joined a Campfire.
    define('SQL_PARAMS_QM', 1);
    /** The Shop's packages are kept in $orders. Any other table here means the Shop strayed. */
    trait fixture_orders {
        private static function mine(string $table): void {
            if ($table !== 'local_ignite_order') {
                throw new RuntimeException("Unexpected table: $table");
            }
        }
        private static function matching(array $conditions): array {
            global $orders;
            return array_filter($orders, static fn(stdClass $row): bool => array_intersect_assoc((array)$row, $conditions) == $conditions);
        }
        public function get_records(string $table, array $conditions, string $sort, string $fields = '*'): array {
            global $wins;
            if ($table === 'local_ignite_winner') {
                check($conditions === ['userid' => 7] && $fields === 'id, cmid, place', 'Only the learner’s own places are read');
                return array_map(static fn(int $id): stdClass => (object)['id' => $id, 'cmid' => $id, 'place' => $wins[$id]], array_keys($wins));
            }
            self::mine($table);
            $rows = array_map(static fn(stdClass $row): stdClass => clone $row, self::matching($conditions));
            uasort($rows, $sort === 'id DESC' ? static fn($a, $b): int => $b->id <=> $a->id
                : static fn($a, $b): int => [$a->timecreated, $a->id] <=> [$b->timecreated, $b->id]);
            return $rows;
        }
        public function get_records_select(string $table, string $select, array $params, string $sort, string $fields = '*',
                int $from = 0, int $limit = 0): array {
            global $orders;
            self::mine($table);
            $rows = match ($select) {
                'status = ? AND timecreated < ?' => array_filter($orders, static fn(stdClass $row): bool =>
                    $row->status === $params[0] && $row->timecreated < $params[1]),
                'status <> ?' => array_filter($orders, static fn(stdClass $row): bool => $row->status !== $params[0]),
            };
            uasort($rows, static fn($a, $b): int => [$b->timemodified, $b->id] <=> [$a->timemodified, $a->id]);
            return array_map(static fn(stdClass $row): stdClass => clone $row, $limit ? array_slice($rows, $from, $limit, true) : $rows);
        }
        public function set_field_select(string $table, string $field, $value, string $select, array $params): void {
            global $orders;
            self::mine($table);
            if ($select !== 'status <> ? AND address IS NOT NULL') {
                throw new RuntimeException("Unexpected update: $select");
            }
            foreach ($orders as $row) {
                if ($row->status !== $params[0] && $row->address !== null) {
                    $row->$field = $value;
                }
            }
        }
        public function insert_record(string $table, stdClass $row): int {
            global $orders;
            self::mine($table);
            $row->id = count($orders) + 1;
            $orders[$row->id] = $row;
            return $row->id;
        }
        public function set_field(string $table, string $field, $value, array $conditions): void {
            global $moved;
            $moved[] = [$table, $field, $value, $conditions];
        }
        public function update_record(string $table, stdClass $row): void {
            global $orders;
            self::mine($table);
            foreach ((array)$row as $field => $value) {
                $orders[$row->id]->$field = $value;
            }
        }
        public function record_exists(string $table, array $conditions): bool {
            self::mine($table);
            return (bool)self::matching($conditions);
        }
        public function count_records(string $table, array $conditions): int {
            self::mine($table);
            return count(self::matching($conditions));
        }
        public function count_records_sql(string $sql, array $params): int {
            global $opened;
            if (str_contains($sql, '{local_ignite_xp}')) {
                check(str_contains($sql, "x.conditiontype = 'complete' AND cm.completiongradeitemnumber IS NULL") && $params[0] === 7,
                    'Only the learner’s own ungraded activities are counted against the day');
                return count(array_filter($opened, static fn(int $time): bool => $time >= $params[1] && $time < $params[2]));
            }
            throw new RuntimeException("Unexpected count: $sql");
        }
        public function get_in_or_equal(array $items, int $type, string $prefix, bool $equal): array {
            check(!$equal, 'What is written or handed in is left out of the month');
            return ['NOT IN (' . implode(',', array_fill(0, count($items), '?')) . ')', $items];
        }
        public function get_field_sql(string $sql, array $params): int {
            global $openedxp;
            check(str_contains($sql, 'SUM(x.regularxp)') && str_contains($sql, 'x.reversed = 0') && str_contains($sql, 'm.name NOT IN (?,?)') &&
                str_contains($sql, "x.conditiontype = 'complete' AND cm.completiongradeitemnumber IS NULL") && $params === [7, 202701, 'assign', 'forum'],
                'Only the learner’s own standing XP of that month, from what is only opened, counts against the month');
            return $openedxp;
        }
        public function get_fieldset_sql(string $sql, array $params): array {
            global $entered;
            check($params === [7] && str_contains($sql, '{assign_submission}'), 'Only the learner’s own entries are counted');
            return $entered ? range(101, 100 + $entered) : [];
        }
        public function get_records_list(string $table, string $field, array $values): array {
            return $table === 'user' && $field === 'id' && $values === [7]
                ? [7 => (object)['id' => 7, 'username' => 'sam', 'firstname' => 'Sam', 'lastname' => 'Rivera']] : [];
        }
    }
    final class fixture_output {
        public function image_url(string $name, string $component): moodle_url {
            // Like Moodle, a picture is asked for without its type: the photos are .jpg and the Ember icon is .png.
            $type = is_file(__DIR__ . '/../moodle/local/ignite/pix/' . $name . '.png') ? '.png' : '.jpg';
            return new moodle_url('http://127.0.0.1:8765/local/ignite/pix/' . $name . $type);
        }
        public function render_from_template(string $template, array $data): string {
            return $template . ' ' . $data['grade'];
        }
    }
    $DB = new fixture_db();
    $OUTPUT = new fixture_output();

    function check(bool $ok, string $message): void {
        if (!$ok) {
            throw new RuntimeException('FAIL ' . $message);
        }
        fwrite(STDERR, "PASS $message\n");
    }
    function share(int $userid, int $houseid, int $xp, int $latest): stdClass {
        return (object)['userid' => $userid, 'houseid' => $houseid, 'xp' => $xp, 'latest' => $latest];
    }
    function side(int $month, int $houseid): stdClass {
        static $id = 0;
        return (object)['id' => ++$id, 'earnmonth' => $month, 'houseid' => $houseid];
    }
    function award(int $month, int $xp, int $time): stdClass {
        static $id = 0;
        return (object)['id' => ++$id, 'earnmonth' => $month, 'regularxp' => $xp, 'timeearned' => $time];
    }

    require $plugin . '/classes/campfire.php';
    require $plugin . '/classes/xp.php';
    require $plugin . '/classes/fuse.php';
    require $plugin . '/classes/shop.php';
    require $plugin . '/classes/hall.php';
    use local_ignite\campfire;
    use local_ignite\fuse;
    use local_ignite\shop;
    use local_ignite\xp;

    // Where the bombs sit, and what they give.
    check(fuse::marks(300, 20) === [50, 150, 300], 'A 300 XP fuse has bombs at 50, 150 and 300 XP');
    check(fuse::marks(100, 20) === [16, 50, 100], 'A 100 XP fuse has its bombs a sixth of the way, halfway and at the end');
    check(fuse::marks(50, 20) === [10, 30, 60], 'A fuse is never shorter than three awards');
    check(array_map(static fn(int $xp): int => fuse::bombs($xp, fuse::marks(60, 20)), [20, 40, 60]) === [1, 2, 3],
        'On the shortest fuse each award sets off one bomb');
    check(fuse::bombs(0, [20, 60, 100]) === 0 && fuse::bombs(20, [20, 60, 100]) === 1 &&
        fuse::bombs(59, [20, 60, 100]) === 1 && fuse::bombs(60, [20, 60, 100]) === 2 &&
        fuse::bombs(250, [20, 60, 100]) === 3, 'A bomb goes off exactly when its XP is reached');
    check([fuse::embers(0), fuse::embers(1), fuse::embers(2), fuse::embers(3)] === [0, 20, 50, 100],
        'The bombs drop 20, 30 and 50 Embers, 100 for a whole fuse');

    // Weeks run Monday to Sunday in Campfire time.
    $zone = new DateTimeZone(campfire::TIMEZONE);
    $at = static fn(string $when): int => (new DateTimeImmutable($when, $zone))->getTimestamp();
    check(fuse::week($at('2026-11-23 00:00')) === fuse::week($at('2026-11-29 23:59')), 'Monday and the following Sunday share a week');
    check(fuse::week($at('2026-11-30 00:00')) === fuse::week($at('2026-11-29 23:59')) + 1, 'A new week starts on Monday at midnight');
    check(fuse::streak([10, 9, 8, 6], 10) === 3, 'A streak counts back through weeks without a gap');
    check(fuse::streak([9, 8], 10) === 2, 'A streak survives the current week until it ends');
    check(fuse::streak([8], 10) === 0 && fuse::streak([], 10) === 0, 'A missed week ends the streak');
    check(fuse::kept_for([202612 => 100, 202702 => 140], 202701) === 100 &&
        fuse::kept_for([202612 => 100, 202702 => 140], 202703) === 140, 'A month without its own goal keeps the one before it');

    check(fuse::marks(fuse::DEFAULT_GOAL, xp::DEFAULT_AWARD) === [50, 150, 300],
        'Out of the box a fuse is 300 XP, with bombs at 50, 150 and 300');
    check(array_map(static fn(int $xp): int => fuse::bombs($xp, [50, 150, 300]), [40, 60, 140, 160, 280, 300]) === [0, 1, 1, 2, 2, 3],
        'At 20 XP a time, the third, eighth and fifteenth activities set off the bombs of a 300 XP fuse');

    check(fuse::DEFAULT_BLAST === 150, 'Out of the box the big bomb blasts 150 XP onto the team');

    // Readings and links: a little XP for the Campfire, a few times a day.
    $reading = (object)['completion' => 2, 'completiongradeitemnumber' => null];
    $noon = $at('2026-12-26 12:00');
    check(xp::open_award($reading, 7, $noon) === 5, 'A reading that completes by itself earns 5 XP');
    check(xp::open_award((object)['completion' => 2, 'completiongradeitemnumber' => 0], 7, $noon) === 0 &&
        xp::open_award((object)['completion' => 1, 'completiongradeitemnumber' => null], 7, $noon) === 0 &&
        xp::open_award((object)['completion' => 0, 'completiongradeitemnumber' => null], 7, $noon) === 0,
        'Graded work, a box the learner ticks and an untracked activity do not earn it');
    $opened = array_fill(0, 4, $at('2026-12-26 00:00'));
    check(xp::open_award($reading, 7, $noon) === 5, 'The fifth reading of the day still counts');
    $opened[] = $at('2026-12-26 11:59');
    check(xp::open_award($reading, 7, $noon) === 0 && xp::open_award($reading, 7, $at('2026-12-26 23:59')) === 0,
        'The sixth reading of the day earns nothing');
    check(xp::open_award($reading, 7, $at('2026-12-27 00:00')) === 5, 'The next day starts afresh at midnight in Campfire time');
    $opened = [];
    // From January 2027 what is only opened has a limit for the month. What is handed in or posted has none.
    $link = (object)['modname' => 'url', 'completion' => 2, 'completiongradeitemnumber' => null];
    $essay = (object)['modname' => 'assign', 'completion' => 2, 'completiongradeitemnumber' => null];
    $post = (object)['modname' => 'forum', 'completion' => 2, 'completiongradeitemnumber' => null];
    $january = $at('2027-01-20 12:00');
    $openedxp = 95;
    check(xp::open_award($link, 7, $january) === 5, 'The twentieth link of January still counts');
    $openedxp = 100;
    check(xp::open_award($link, 7, $january) === 0, 'At 100 XP a month another link earns nothing');
    check(xp::open_award($essay, 7, $january) === 5 && xp::open_award($post, 7, $january) === 5, 'An assignment and a forum post still earn theirs');
    check(xp::open_award($link, 7, $at('2026-12-31 23:59')) === 5, 'December has no monthly limit');
    check(xp::open_award($link, 7, $at('2027-01-01 00:00')) === 0, 'January has one from its first minute in Campfire time');
    $config['xpopen'] = '7';
    $openedxp = 98;
    check(xp::open_award($link, 7, $january) === 0, 'An award that would pass the limit is not given');
    unset($config['xpopen']);
    $config['xpopenmonth'] = '0';
    $openedxp = 500;
    check(xp::open_award($link, 7, $january) === 5 && xp::open_limit(202701) === 0, 'Zero switches the monthly limit off');
    $config['xpopenmonth'] = '150';
    check(xp::open_limit(202701) === 150 && xp::open_limit(202612) === 0, 'Staff can set another limit, and December has none');
    unset($config['xpopenmonth']);
    check(xp::open_limit(202701) === 100, 'Out of the box the limit is 100');
    $opened = array_fill(0, 5, $january);
    $openedxp = 25;
    check(xp::open_award($essay, 7, $january) === 0, 'Five a day still holds for all of them');
    $opened = [];
    $config['xpopen'] = '0';
    check(xp::open_award($reading, 7, $noon) === 0, 'Staff can switch it off with a zero');
    unset($config['xpopen']);
    \local_ignite\access::$fuse = false;
    check(xp::open_award($reading, 7, $noon) === 0, 'With the fuse off a reading earns nothing, as before');
    xp::bring_along(7, 3);
    check($moved === [], 'With the fuse off XP from before joining stays personal, as before');
    \local_ignite\access::$fuse = true;
    xp::bring_along(7, 3);
    check($moved === [['local_ignite_xp', 'houseid', 3, ['userid' => 7, 'houseid' => 0,
        'earnmonth' => (int)campfire::period(time())->format('Ym')]]],
        'Joining a Campfire brings along this month’s XP that had no team, and nothing else');

    // A learner's first month on a 100 XP fuse with a 50 XP blast: two passes so far.
    $config['fusegoal'] = 100;
    $config['fuseblast'] = 50;
    $now = time();
    $period = campfire::period($now);
    $month = (int)$period->format('Ym');
    $awards = [award($month, 20, $now), award($month, 20, $now)];
    $home = fuse::current();
    check($home['xp'] === 40 && $home['goal'] === 100 && $home['marks'] === '16,50,100' && $home['key'] === '7-' . $month,
        'Home reports 40 of 100 XP with bombs at 16, 50 and 100');
    check($home['balance'] === 20 && $home['embers'] === '20 Embers', 'One bomb so far has banked 20 Embers');
    check($home['title'] === 'Your Fuse Is Burning.' && $home['sub'] === '60 XP to the big bomb.' &&
        $home['summary'] === '40 of 100 XP burned this month', 'The burning fuse says how far there is to go');
    check($home['streak'] === '1-week streak', 'XP this week starts a streak');
    check(json_decode($config['fusegoals'], true) === [$month => 100], 'The month keeps the goal it opened with');
    check($home['badge']['grade'] === 'bronze' && $home['badge']['gradelabel'] === 'Bronze' &&
        $home['badge']['title'] === $period->format('F Y') . ' Badge' &&
        array_column($home['badge']['steps'], 'grade') === ['bronze', '', ''] &&
        array_column($home['badge']['steps'], 'drop') === [20, 30, 50],
        'After the 20 bomb, this month’s badge is Bronze, with Silver at 30 and Gold at 50 still to earn');
    check(str_contains($home['boom3'], 'Gold') && str_contains($home['boom1'], '+20 Embers'), 'Each bomb has its message');
    check($home['collection'] === [['month' => $month, 'grade' => 'bronze', 'name' => $period->format('F Y'),
        'gradelabel' => 'Bronze', 'photo' => fuse::art($month)]], 'The badge collection holds this month’s badge at the grade reached so far');

    // Staff lengthen the fuse mid-month: this month is unchanged.
    $config['fusegoal'] = 200;
    check(fuse::current()['goal'] === 100, 'A new fuse length waits for the next month');
    $config['fusegoal'] = 100;

    // Three months in: a gold month, a missed month, and two bombs this month.
    $two = $period->modify('-2 months');
    $config['fusegoals'] = json_encode([(int)$two->format('Ym') => 100]);
    $awards = [];
    for ($pass = 0; $pass < 6; $pass++) {
        $awards[] = award((int)$two->format('Ym'), 20, $two->getTimestamp() + $pass * 3600);
    }
    for ($pass = 0; $pass < 3; $pass++) {
        $awards[] = award($month, 20, $now);
    }
    $later = fuse::current();
    $later0 = $later;
    check($later['badge']['grade'] === 'silver' && array_column($later['badge']['steps'], 'grade') === ['bronze', 'silver', ''],
        'Two bombs this month make the badge Silver, whatever earlier months reached');
    check($later['balance'] === 150 && $later['xp'] === 60, 'Embers add up across months: 100 from the gold month and 50 from this one');
    check($later['goal'] === 100, 'A month with no goal of its own carries the earlier one forward');
    check(array_column($later['collection'], 'grade', 'month') === [$month => 'silver', (int)$two->format('Ym') => 'gold'] &&
        array_column($later['collection'], 'name') === [$period->format('F Y'), $two->format('F Y')],
        'The badge collection lists each month a bomb went off, newest first, and leaves out the missed month');
    $config['fusebadgesfrom'] = $month;
    $floored = \local_ignite\fuse::current();
    check(array_column($floored['collection'], 'month') === [$month] && $floored['balance'] === $later['balance'],
        'A month from before the badges began keeps its Embers and is left out of the collection');
    unset($config['fusebadgesfrom']);

    // A finished fuse, and nothing yet.
    $awards = [award($month, 140, $now)];
    $done = fuse::current();
    check($done['xp'] === 100 && $done['title'] === 'Boom. Fuse Burned.' && str_contains($done['summary'], '100 of 100'),
        'XP beyond the goal still reads as a finished fuse');
    check($done['badge']['grade'] === 'gold' && $done['badge']['gradelabel'] === 'Gold', 'A finished fuse makes the badge Gold');
    // On the Dashboard the block hands the badge on, and it is shown at the end of the page.
    $end = new \core\hook\output\before_footer_html_generation();
    fuse::footer($end);
    check($end->html === '', 'Nothing is added to the end of a page the fuse is not on');
    fuse::$handed = $done['badge'];
    fuse::footer($end);
    check($end->html === 'local_ignite/fuse_badge gold', 'A badge the block hands on is shown at the end of the Dashboard');
    fuse::$handed = [];
    check(str_contains(fuse::art(202612), 'badges/202612') && fuse::art(199901) === '' &&
        $done['badge']['photo'] === fuse::art($month), 'A month shows its own badge picture when it has one, and none otherwise');
    $awards = [];
    $config['fusegoals'] = json_encode([$month => 100]);
    $unlit = fuse::current();
    check($unlit['xp'] === 0 && $unlit['balance'] === 0 && $unlit['title'] === 'Light the Fuse.' &&
        $unlit['embers'] === '0 Embers' && $unlit['streak'] === 'No streak yet', 'A learner with no XP sees an unlit fuse');
    check($unlit['badge']['grade'] === 'none' && $unlit['badge']['gradelabel'] === 'Not Earned Yet' &&
        array_column($unlit['badge']['steps'], 'grade') === ['', '', ''], 'Before the first bomb the badge is not earned yet');
    check(array_column($unlit['collection'], 'grade', 'month') === [$month => 'none'] &&
        $unlit['collection'][0]['gradelabel'] === 'Not Earned Yet', 'This month’s badge is in the collection before it is earned');

    // Staff trying the fuse out from the view-as page, on the same 100 XP fuse with no real XP.
    $SESSION = (object)['local_ignite_pretendxp' => 50];
    $tried = fuse::current();
    check($tried['xp'] === 50 && $tried['balance'] === 50 && $tried['badge']['grade'] === 'silver' && shop::data()['balance'] === 50,
        'Staff pretending to have 50 XP see the fuse, badge and Embers that much XP gives, in the Shop too');
    $staff = false;
    check(fuse::current()['xp'] === 0, 'A pretend amount does nothing for an account that is not staff');
    $staff = true;
    $SESSION = null;
    check(fuse::current()['xp'] === 0, 'Without a pretend amount the fuse shows real XP again');

    // The co-founders see every badge in Gold, and nothing else of theirs changes.
    \local_ignite_avatar\catalog::$cofounders = [7];
    $founder = fuse::current();
    check($founder['badge']['grade'] === 'gold' && $founder['badge']['gradelabel'] === 'Gold' &&
        array_column($founder['collection'], 'grade', 'month') === [$month => 'gold'] &&
        array_column($founder['cupbadges'], 'grade', 'month') === [$month => 'gold'], 'A co-founder sees this month’s two badges in Gold with no XP');
    check(array_diff_key($founder, ['badge' => 1, 'collection' => 1, 'cupbadges' => 1]) === array_diff_key($unlit, ['badge' => 1, 'collection' => 1, 'cupbadges' => 1])
        && $founder['badge']['steps'] === $unlit['badge']['steps'], 'and has no Embers, streak or bombs from it');
    $config['fusegoals'] = json_encode([(int)$two->format('Ym') => 100]);
    check(array_column(fuse::current()['cupbadges'], 'month') === [$month, (int)$period->modify('-1 month')->format('Ym'), (int)$two->format('Ym')], 'Earlier months are there too, back to the first');
    $config['fusebadgesfrom'] = $month;
    check(array_column(fuse::current()['collection'], 'month') === [$month], 'and none from before the badges began');
    unset($config['fusebadgesfrom']);
    $config['fusegoals'] = json_encode([$month => 100]);
    $SESSION = (object)['local_ignite_pretendxp' => 0];
    check(fuse::current()['badge']['grade'] === 'none', 'A co-founder who pretends to be a learner sees the badge as a learner does');
    $SESSION = null;
    \local_ignite_avatar\catalog::$cofounders = [];

    // The Shop, with 150 Embers saved.
    $config['fusegoals'] = json_encode([(int)$two->format('Ym') => 100]);
    $awards = [];
    for ($pass = 0; $pass < 6; $pass++) {
        $awards[] = award((int)$two->format('Ym'), 20, $two->getTimestamp() + $pass * 3600);
    }
    for ($pass = 0; $pass < 3; $pass++) {
        $awards[] = award($month, 20, $now);
    }
    $shop = shop::data();
    check($shop['balance'] === 150 && array_column($shop['tiers'], 'name') === ['Kindling', 'Flame', 'Blaze', 'Bonfire'] &&
        array_column($shop['tiers'], 'price') === [50, 100, 250, 500], 'The Shop lists four tiers at 50, 100, 250 and 500 Embers');
    check(array_column($shop['tiers'], 'status') === ['You have enough for one of these!', 'You have enough for one of these!',
        '100 more to go', '350 more to go'], 'Each tier says whether the learner can afford it');
    check(array_map(static fn($tier) => count($tier['prizes']), $shop['tiers']) === [3, 3, 3, 2] &&
        $shop['tiers'][3]['prizes'][0]['name'] === 'Carry the Torch Tote' && $shop['tiers'][3]['prizes'][1]['name'] === 'Sol’s Thinking Cap' && $shop['tiers'][3]['pricelabel'] === '500 Embers each',
        'All eleven prizes are listed, with the tote and the cap in Bonfire');
    check(array_column($shop['tiers'], 'undecided') === [false, false, false, true], 'Only Bonfire has a prize still to be decided');
    foreach ($shop['tiers'] as $tier) {
        foreach ($tier['prizes'] as $prize) {
            $file = $plugin . '/pix/' . substr($prize['photo'], strlen('http://127.0.0.1:8765/local/ignite/pix/'));
            check(is_file($file) && $prize['description'] !== '', 'Photo and words exist for ' . $prize['name']);
        }
    }
    check($shop['ember'] === 'http://127.0.0.1:8765/local/ignite/pix/ember.png' && $home['ember'] === $shop['ember'] &&
        is_file($plugin . '/pix/ember.png'), 'Home and the Shop show the same Ember picture, and it exists');

    // The big bomb's blast for a team.
    $blasts = fuse::share([share(1, 11, 60, 500), share(1, 12, 40, 900), share(2, 11, 100, 300), share(3, 12, 80, 100),
        share(4, 0, 120, 50), share(5, 11, 40, 10), share(5, 0, 60, 20)], 100, 50);
    check($blasts['teams'] === [12 => 50, 11 => 50], 'Each finished fuse blasts the bonus onto one team');
    check($blasts['users'][1] === ['houseid' => 12, 'xp' => 50, 'time' => 900],
        'XP earned with two teams counts together, and the blast goes to the team of the latest award');
    check(!isset($blasts['users'][3]), 'An unfinished fuse blasts nothing');
    check(!isset($blasts['users'][4]) && !isset($blasts['users'][5]), 'A learner with no team at the end blasts nothing');
    $config['fusegoals'] = json_encode([$month => 100]);
    $shares = [share(7, 11, 100, $now), share(8, 12, 140, $now)];
    check(fuse::blasts($month)['teams'] === [11 => 50, 12 => 50] && fuse::blasts($month)['users'][7]['xp'] === 50,
        'This month’s blasts use this month’s fuse length and blast');
    $config['fuseblast'] = 150;
    check(fuse::blasts($month)['teams'] === [11 => 50, 12 => 50], 'A new blast size waits for the next month');
    check(fuse::blasts((int)$two->format('Ym')) === ['teams' => [], 'users' => []], 'Months before the fuse began have no blasts');
    local_ignite\access::$fuse = false;
    check(fuse::blasts($month) === ['teams' => [], 'users' => []] && xp::team_points(25) === '12.5',
        'With the switch off there are no blasts and Team XP is still half the XP');
    local_ignite\access::$fuse = true;
    check(xp::team_points(25) === '25' && xp::team_points(0) === '0', 'With the switch on, Team XP equals the XP earned');

    // A learner on a team is told what the big bomb does for it.
    $config['campfireids'] = json_encode(['lanternlings' => 10, 'forgelings' => 11, 'candlelings' => 12]);
    $team = 11;
    $awards = [award($month, 100, $now)];
    $teamed = fuse::current();
    check(str_contains($teamed['sub'], 'blasted +50 XP onto the Forgelings’ fire') &&
        str_contains($teamed['boom3'], '+50 XP blasted onto the Forgelings’ fire') &&
        str_contains($teamed['legend'], 'blasts +50 XP onto the Forgelings’ fire'), 'A learner on a team sees what their big bomb adds to it');
    $team = 0;
    $alone = fuse::current();
    check(!str_contains($alone['sub'] . $alone['boom3'] . $alone['legend'], 'blast'), 'A learner without a team is not promised a blast');
    $team = 11;
    $home = $teamed;

    // The Campfire Cup: a team's place drops Embers for each member who passed something graded that month.
    $cup = ['lanternlings' => 300, 'forgelings' => 500, 'candlelings' => 100];
    check([fuse::prize($cup, 'forgelings'), fuse::prize($cup, 'lanternlings'), fuse::prize($cup, 'candlelings')] === [100, 50, 30],
        'A Cup gives 100 Embers for 1st place, 50 for 2nd and 30 for 3rd');
    $cup = ['lanternlings' => 300, 'forgelings' => 300, 'candlelings' => 100];
    check([fuse::prize($cup, 'forgelings'), fuse::prize($cup, 'lanternlings'), fuse::prize($cup, 'candlelings')] === [100, 100, 30],
        'Two teams tied for 1st both get 100, and the next team is 3rd');
    $cup = ['lanternlings' => 100, 'forgelings' => 300, 'candlelings' => 100];
    check(fuse::prize($cup, 'lanternlings') === 50 && fuse::prize($cup, 'candlelings') === 50, 'Two teams tied for 2nd both get 50');
    check(fuse::prize(['lanternlings' => 0, 'forgelings' => 300, 'candlelings' => 0], 'candlelings') === 0 &&
        fuse::prize($cup, '') === 0, 'A team with no Team XP, and a learner with no team, get nothing');

    // Winning has a price: the winner starts the next month behind, by how much it won by.
    $cutfor = static fn(int $first, int $second): array => \local_ignite\campfire::cut(['lanternlings' => $second, 'forgelings' => $first, 'candlelings' => 0]);
    check([$cutfor(65, 5), $cutfor(1, 0), $cutfor(199, 100)] === array_fill(0, 3, ['forgelings' => 50]), 'Every win by less than 100 costs 50 Team XP');
    check([$cutfor(200, 100), $cutfor(249, 100)] === array_fill(0, 2, ['forgelings' => 100]), 'A win by 100 costs 100');
    check([$cutfor(250, 100), $cutfor(2000, 0)] === array_fill(0, 2, ['forgelings' => 150]), 'A win by 150 or more costs 150, and never more');
    check($cutfor(100, 100) === [] && $cutfor(0, 0) === [] && $cutfor(0, -50) === [], 'A tie for first, and a month nobody scored in, cost nothing');
    $chain = [202612 => '{"lanternlings":5,"forgelings":65,"candlelings":0}'];
    check(\local_ignite\campfire::cuts(202701, $chain) === ['forgelings' => 50] && \local_ignite\campfire::cuts(202612, $chain) === [] &&
        \local_ignite\campfire::cuts(202702, $chain) === [], 'The cut is for the very next month only, across the new year too');
    \local_ignite\access::$fuse = false;
    check(\local_ignite\campfire::cuts(202701, $chain) === [], 'With the fuse switched off there is no cut');
    \local_ignite\access::$fuse = true;
    $cup = ['lanternlings' => 40, 'forgelings' => -30, 'candlelings' => 0];
    check(fuse::prize($cup, 'forgelings', 50) === 30 && fuse::prize($cup, 'candlelings') === 0,
        'A team that earned Team XP is paid for its place even when the cut leaves it below zero');

    // The fuse began last month. Its Cup is published: Lanternlings 1st, Forgelings 2nd, Candlelings 3rd.
    $one = $period->modify('-1 month');
    [$lastmonth, $before] = [(int)$one->format('Ym'), (int)$two->format('Ym')];
    $config['fusegoals'] = json_encode([$lastmonth => 100]);
    $cups = [$before => json_encode(['lanternlings' => 0, 'forgelings' => 80, 'candlelings' => 0]),
        $lastmonth => json_encode(['lanternlings' => 300, 'forgelings' => 200, 'candlelings' => 100])];
    // One pass that month, too little for a bomb of its own.
    $pass = award($lastmonth, 10, $one->getTimestamp());
    $awards = [$pass];
    $sides = [side($before, 11), side($lastmonth, 12), side($lastmonth, 11)];
    $cupped = fuse::current();
    check($cupped['balance'] === 50, 'A member who passed something and added Team XP banks their team’s place: 50 Embers for 2nd, and nothing for a Cup from before the fuse');
    check($cupped['cup'] === 'The Forgelings finished 2nd in ' . $one->format('F') . '’s Campfire Cup: +50 Embers for you.',
        'Home says what last month’s Cup gave');
    check($cupped['cupbadges'] === [['month' => $lastmonth, 'grade' => 'silver', 'name' => $one->format('F Y'), 'gradelabel' => 'Silver',
        'photo' => \local_ignite\fuse::art($lastmonth, true)]],
        'The same place gives that month’s Campfire badge its grade, Silver for 2nd, and a Cup from before the fuse gives none');
    // Readings alone add Team XP and keep the badge, and pay no Embers.
    $awards = [];
    $reader = fuse::current();
    check($reader['balance'] === 0 && $reader['cup'] === '', 'A member who only opened readings gets no Cup Embers, and Home promises none');
    check($reader['cupbadges'] === $cupped['cupbadges'], 'and still gets the Campfire badge');
    $awards = [award($before, 10, $two->getTimestamp()), award($month, 10, $now)];
    check(fuse::current()['balance'] === 0, 'A pass in another month does not pay for this one');
    $awards = [$pass];
    $sides = [side($lastmonth, 10)];
    check(array_column(\local_ignite\fuse::current()['cupbadges'], 'grade') === ['gold'], 'First place gives the Campfire badge in Gold');
    $sides = [side($lastmonth, 12)];
    check(array_column(\local_ignite\fuse::current()['cupbadges'], 'grade') === ['bronze'], 'Third place still gives the Campfire badge, in Bronze');
    $config['fusebadgesfrom'] = $month;
    $floored = \local_ignite\fuse::current();
    check($floored['cupbadges'] === [] && $floored['balance'] === 30,
        'A Cup from before the badges began still pays its Embers and gives no Campfire badge');
    unset($config['fusebadgesfrom']);
    check(str_ends_with(\local_ignite\fuse::art(202612, true), 'badges/202612c.jpg') && str_ends_with(\local_ignite\fuse::art(202612), 'badges/202612.jpg') &&
        \local_ignite\fuse::art(202501, true) === '', 'A month’s Campfire badge has a picture of its own, named with a c after the month');
    $sides = [side($lastmonth, 11), side($lastmonth, 12)];
    check(fuse::current()['balance'] === 30, 'XP with two teams in a month counts with the team of the latest award');
    $awards = [$pass, award($month, 20, $now)];
    check(fuse::current()['balance'] === 50 && shop::data()['balance'] === 50, 'Cup Embers add to the Embers from bombs, in the Shop too');
    // Matches: a place pays by which it is and any other entry pays 50, once the winners' table is there.
    $wins = [1 => '1', 2 => '3'];
    $entered = 3;
    check(fuse::current()['balance'] === 50, 'Wins are not counted before the winners’ table is there');
    $config['hallwinners'] = '1';
    check(fuse::current()['balance'] === 550 && shop::data()['balance'] === 550, 'A first place, a third place and three other entries add 500 Embers, in the Shop too');
    \local_ignite\gifts::$embers = 250;
    check(fuse::current()['balance'] === 800 && shop::data()['balance'] === 800, 'Embers from gift codes are added too');
    \local_ignite\referrals::$embers = 90;
    check(fuse::current()['balance'] === 890 && shop::data()['balance'] === 890, 'So are Embers for inviting friends');
    \local_ignite\referrals::$embers = 0;
    \local_ignite\gifts::$embers = 0;
    check(shop::data('', 'added')['gift'] === ['result' => 'added'], 'The Shop says what became of a gift code');
    $wins = [];
    $entered = 0;
    check(fuse::current()['balance'] === 50, 'A win taken back takes its Embers with it');
    unset($config['hallwinners']);
    $awards = [];
    $sides = [side($before, 11)];
    $quiet = fuse::current();
    check($quiet['balance'] === 0 && $quiet['cup'] === '', 'A member who added no Team XP that month gets no Cup Embers');
    check($quiet['cupbadges'] === [], 'and no Campfire badge for it');
    // Two months in: the first month's Cup still counts, and is no longer news.
    $config['fusegoals'] = json_encode([$before => 100]);
    $cups = [$before => json_encode(['lanternlings' => 0, 'forgelings' => 80, 'candlelings' => 0])];
    $awards = [award($before, 10, $two->getTimestamp())];
    $older = fuse::current();
    check($older['balance'] === 100 && $older['cup'] === '', 'Embers from an earlier Cup stay banked without being announced again');
    $awards = [];
    $cups = [];
    $sides = [];
    $config['fusegoals'] = json_encode([$month => 100]);

    // The Shop has a switch of its own: without it the Embers are still counted, with no link to spend them.
    $open = \local_ignite\fuse::current();
    \local_ignite\access::$shop = false;
    $shut = \local_ignite\fuse::current();
    \local_ignite\access::$shop = true;
    check(str_ends_with($open['shopurl'], '/local/ignite/shop.php') && $shut['shopurl'] === '' &&
        $shut['embers'] === $open['embers'] && $shut['balance'] === $open['balance'],
        'With the Shop switched off the Ember count stays and its link to the Shop goes');

    // A member's Campfire page shows this month's Campfire badge beside the countdown: not earned until the Heat ends.
    $row = static fn(string $code, bool $mine): array => ['code' => $code, 'name' => \local_ignite\campfire::TEAMS[$code], 'halves' => 0,
        'rank' => 1, 'ownhalves' => 0, 'needed' => 0, 'cut' => 0, 'representing' => $mine, 'total' => '0', 'own' => '0'];
    $standings = ['rows' => [$row('lanternlings', false), $row('forgelings', true), $row('candlelings', false)],
        'rolloverseconds' => 90000, 'learnurl' => '/courses', 'feed' => []];
    $today = (new DateTimeImmutable('@' . time()))->setTimezone(new DateTimeZone(\local_ignite\campfire::TIMEZONE));
    $was = \local_ignite\access::$fuse;
    \local_ignite\access::$fuse = true;
    $USER = (object)['id' => 7];
    \local_ignite_avatar\catalog::$cofounders = [7];
    $lit = \local_ignite\campfire::home($standings)['cupbadge'];
    check($lit['gold'] === true && $lit['state'] === 'Gold', 'A co-founder sees it in Gold on the Campfire page too');
    \local_ignite_avatar\catalog::$cofounders = [];
    check(\local_ignite\campfire::home($standings)['cupbadge'] === ['title' => $today->format('F Y') . ' Campfire Badge', 'gold' => false,
        'state' => 'Not Earned Yet', 'photo' => \local_ignite\fuse::art((int)$today->format('Ym'), true)],
        'The Campfire page has this month’s Campfire badge, not earned yet, with the month’s picture where there is one');
    check(\local_ignite\campfire::home($standings)['prizes'] === ((int)$today->format('Ym') < 202701 ? 'Graded activities earn 20 Team XP and readings earn 5.' :
        'Only each team’s top 10 earners count toward its fire. Graded activities earn 20 Team XP. Readings earn 5, up to 100 a month.') . ' When the Heat ends, everyone who passed a quiz or ' .
        'assignment gets Embers: 100 for 1st, 50 for 2nd, 30 for 3rd. Winners start the next month 50 to 150 Team XP behind.',
        'The Campfire page says how Team XP is earned, what each place is worth and what winning costs');
    check(\local_ignite\campfire::home($standings)['cut'] === '' && \local_ignite\campfire::home($standings)['unlituntil'] === 'until the first Team XP',
        'With nobody behind, the Campfire page says nothing about a cut');
    $cutboard = $standings;
    $cutboard['rows'][1] = ['halves' => -30, 'total' => '-30', 'ownhalves' => 20, 'own' => '20', 'cut' => 50, 'rank' => 3] + $cutboard['rows'][1];
    $behind = \local_ignite\campfire::home($cutboard);
    $lastname = $today->modify('first day of last month')->format('F');
    check($behind['cut'] === "The Forgelings won $lastname, so they started " . $today->format('F') . ' 50 Team XP behind.' && !$behind['lit'] &&
        $behind['unlituntil'] === 'until a team is above 0' && $behind['fires'][1]['size'] === '0' && $behind['teamxp'] === '-30' &&
        str_contains($behind['contribution'], '100% of the Forgelings'), 'A team below zero has no flame, and is told why and what it has earned');
    // From January 2027 a team's score is its best ten members, so 67 members have no head start on 12.
    $many = array_combine(range(1, 14), [5, 50, 45, 20, 15, 10, 10, 10, 5, 5, 5, 5, 200, 30]);
    $few = [21 => 45, 22 => 10, 23 => 5];
    check(\local_ignite\campfire::total($many, 202612) === 415 && \local_ignite\campfire::total($many, 202701) === 395 &&
        \local_ignite\campfire::total($few, 202612) === 60 && \local_ignite\campfire::total($few, 202701) === 60 &&
        \local_ignite\campfire::total([], 202701) === 0, 'A team’s ten best members make its score from January, and everyone did before');
    check(\local_ignite\campfire::total(array_fill(0, 67, 100), 202701) === \local_ignite\campfire::total(array_fill(0, 10, 100), 202701),
        'Sixty-seven members score no more than ten who earn the same');
    check(\local_ignite\campfire::needed($many, 202701) === 5 && \local_ignite\campfire::needed($few, 202701) === 0 &&
        \local_ignite\campfire::needed($many, 202612) === 0, 'A member must reach the tenth, and there is room while fewer than ten have earned XP');
    $outside = $standings;
    $outside['rows'][1] = ['halves' => 300, 'total' => '300', 'ownhalves' => 5, 'own' => '5', 'needed' => 20] + $outside['rows'][1];
    check(\local_ignite\campfire::home($outside)['contribution'] === 'You’ve earned <b>5 Team XP</b> this month. Only your team’s top 10 earners ' .
        'count toward its fire, and 10th place has 20 right now.', 'A member outside the ten is told so, and what tenth place has');
    $outside['rows'][1] = ['ownhalves' => 0, 'own' => '0'] + $outside['rows'][1];
    check(str_starts_with(\local_ignite\campfire::home($outside)['contribution'], 'You haven’t added Team XP yet this month. Only your team’s top 10'),
        'and so is a member of a full team with no XP yet');
    $outside['rows'][1] = ['ownhalves' => 20, 'own' => '20'] + $outside['rows'][1];
    check(str_contains(\local_ignite\campfire::home($outside)['contribution'], '7% of the Forgelings'), 'A member level with tenth place counts');
    // Someone picking a team meets the smallest first.
    $sizes = [11 => 67, 10 => 15, 12 => 12];
    check(\local_ignite\campfire::smallest_first() === ['candlelings', 'lanternlings', 'forgelings'], 'The team with the fewest members comes first');
    $sizes = [11 => 3];
    check(\local_ignite\campfire::smallest_first() === ['candlelings', 'lanternlings', 'forgelings'], 'A team nobody has joined counts as the smallest');
    $sizes = [];
    check(\local_ignite\campfire::smallest_first() === \local_ignite\campfire::ORDER, 'Teams of the same size keep their usual order');
    \local_ignite\access::$fuse = false;
    check(\local_ignite\campfire::home($standings)['cupbadge'] === null, 'With the fuse switched off the Campfire page has no badge');
    \local_ignite\access::$fuse = $was;

    // Cashing in at the Shop. Three finished fuses in three months have banked 300 Embers.
    $SESSION = null;
    $staff = false;
    $cups = [];
    $sides = [];
    $one = $period->modify('-1 month');
    $config['fusegoals'] = json_encode([(int)$two->format('Ym') => 100]);
    $rich = [award((int)$two->format('Ym'), 100, $two->getTimestamp()), award((int)$one->format('Ym'), 100, $one->getTimestamp()),
        award($month, 100, $now)];
    $awards = $rich;
    check(fuse::current()['balance'] === 300, 'Three finished fuses bank 300 Embers');

    // Until the upgrade has added the orders table nothing touches it, and the Shop only shows the prizes.
    $shut = shop::data();
    check(!shop::installed() && !shop::open() && $shut['basket'] === null && $shut['rules'] === '' && $shut['notice'] === null &&
        $shut['desk'] === null && $shut['tiers'][0]['prizes'][0]['pick'] === null && shop::orders(7) === [] && shop::tidy($now) === 0,
        'Before the orders table is installed the Shop only shows the prizes and nothing reads the table');
    $config['shoporders'] = 1;
    \local_ignite\access::$cashin = false;
    check(!shop::open() && shop::data()['basket'] === null && shop::problem(['sticker' => 2]) === 'closed',
        'With cashing in switched off the Shop only shows the prizes');
    \local_ignite\access::$cashin = true;
    \local_ignite\access::$shop = false;
    check(!shop::open(), 'Cashing in needs the Shop switched on too');
    \local_ignite\access::$shop = true;

    // The limits: out of the box a package holds at least 500 Embers of prizes, and there is no wait between packages.
    check(shop::rules() === ['minimum' => 500, 'wait' => 0], 'Out of the box a package needs 500 Embers of prizes and there is no wait between packages');
    $under = shop::data();
    check($under['rules'] === 'A package needs at least 500 Embers of prizes in it.' && $under['basket'] === null &&
        $under['tiers'][0]['prizes'][0]['pick'] === null &&
        shop::problem(['sol-mate' => 1]) === 'toolittle' && shop::place(['sol-mate' => 1], []) === 'toolittle',
        'Out of the box 300 Embers are not enough for a package');
    // Five finished fuses bank 500 Embers: enough for one package out of the box.
    $keepgoals = $config['fusegoals'];
    $four = $period->modify('-4 months');
    $three = $period->modify('-3 months');
    $config['fusegoals'] = json_encode([(int)$four->format('Ym') => 100]);
    $awards = array_merge([award((int)$four->format('Ym'), 100, $four->getTimestamp()),
        award((int)$three->format('Ym'), 100, $three->getTimestamp())], $rich);
    $full = shop::data();
    check($full['balance'] === 500 && $full['basket']['minimum'] === 500 &&
        array_map(static fn(array $tier): ?int => $tier['prizes'][0]['pick']['most'] ?? null, $full['tiers']) === [5, 5, 2, 1] &&
        shop::problem(['pen' => 4]) === 'toolittle' && shop::problem(['pen' => 5]) === '' && shop::problem(['tote' => 1]) === '' &&
        shop::problem(['sol-mate' => 2, 'sticker' => 1]) === 'toomuch',
        'Out of the box a learner with 500 Embers can fill a package of 500, and nothing smaller');
    // With no wait, the package still waiting is what holds the next one back; once it is mailed nothing does.
    $mine = ['name' => 'Sam Rivera', 'line1' => '12 Oak Street', 'line2' => '', 'city' => 'Portland', 'region' => 'OR', 'postcode' => '97201', 'country' => 'US'];
    check(shop::place(['tote' => 1], $mine) === '' && fuse::current()['balance'] === 0 && shop::problem(['tote' => 1]) === 'waiting' &&
        shop::data()['notice']['next'] === 'You can fill your next package once this one has been mailed.',
        'Out of the box a learner with a package waiting is told the next one comes after it is mailed, with no date');
    $staff = true;
    shop::send(1);
    $staff = false;
    $mailed = shop::data();
    check(shop::standing(shop::orders(7), shop::rules()['wait'], time())['can'] && shop::problem(['tote' => 1]) === 'toomuch' &&
        $mailed['notice']['title'] === 'Your Package Is on Its Way!' && $mailed['notice']['next'] === '' &&
        $mailed['basket'] === null,
        'Out of the box a mailed package holds nothing back, and the learner is still told it is on its way');
    $orders[1]->timemodified -= 31 * 86400;
    check(shop::data()['notice'] === null, 'A month after a package was mailed the note about it goes');
    $orders = [];
    $awards = $rich;
    $config['fusegoals'] = $keepgoals;
    check(fuse::current()['balance'] === 300 && $orders === [], 'Those checks ordered nothing and the learner is back at 300 Embers');
    [$config['shopminimum'], $config['shopwait']] = ['250', '0'];
    check(shop::rules() === ['minimum' => 250, 'wait' => 0] && shop::data()['rules'] === 'A package needs at least 250 Embers of prizes in it.',
        'Staff can change the smallest package and switch the wait off');
    [$config['shopminimum'], $config['shopwait']] = ['0', '90'];
    check(shop::data()['rules'] === 'One package every 90 days.' && shop::problem(['sticker' => 1]) === '',
        'With no minimum a single prize can be cashed in');
    [$config['shopminimum'], $config['shopwait']] = ['0', '0'];
    check(shop::data()['rules'] === '', 'With both limits switched off the Shop states no rule');
    unset($config['shopminimum'], $config['shopwait']);

    // The Shop page states the package rule and nothing else, underlined. When packages go out is said on the address page
    // and on the staff page.
    $ships = 'Packages are shipped on the first day of every month.';
    [$config['shopminimum'], $config['shopwait']] = ['0', '0'];
    check(shop::data()['rules'] === '', 'With both limits off the Shop states no rule');
    unset($config['shopminimum'], $config['shopwait']);
    check(!array_key_exists('ships', shop::data()) && !array_key_exists('short', shop::data()),
        'The Shop page is not given the shipping day, or how many Embers are still to save');
    $shoppage = file_get_contents(dirname(__DIR__) . '/moodle/local/ignite/templates/shop.mustache');
    check(substr_count($shoppage, 'ignite-shop__rules') === 1 && str_contains($shoppage, '<p class="ignite-shop__rules">{{rules}}</p>'),
        'The Shop page prints the package rule alone');
    check(preg_match('/\.ignite-shop__rules \{[^}]*text-decoration: underline;/', file_get_contents(dirname(__DIR__) . '/moodle/local/ignite/shop.css')) === 1,
        'The package rule is underlined');
    check(str_contains(file_get_contents(dirname(__DIR__) . '/moodle/local/ignite/templates/shop_checkout.mustache'), '{{#str}}shop_ships, local_ignite{{/str}}'),
        'The address page says when packages are shipped');
    $staff = true;
    check(str_contains(shop::desk()['intro'], lcfirst($ships)), 'The staff page states the shipping day learners are told');
    $staff = false;

    // Filling a package. From here on staff have set the smallest package to 100 Embers, so 300 Embers fill more than one,
    // and a wait of 30 days between packages.
    [$config['shopminimum'], $config['shopwait']] = ['100', '30'];
    $picking = shop::data();
    check($picking['rules'] === 'One package every 30 days, with at least 100 Embers of prizes in it.' &&
        $picking['notice'] === null && $picking['basket']['balance'] === 300 && $picking['basket']['minimum'] === 100 &&
        str_ends_with($picking['basket']['url'], '/local/ignite/checkout.php') &&
        $picking['basket']['toolittle'] === 'Add {n} more Embers of prizes to fill a package.',
        'With 300 Embers the learner can fill a package, and is told the limits');
    check(array_map(static fn(array $tier): ?int => $tier['prizes'][0]['pick']['most'] ?? null, $picking['tiers']) === [5, 3, 1, null] &&
        $picking['tiers'][0]['prizes'][2]['pick']['code'] === 'sticker' && $picking['tiers'][0]['prizes'][2]['pick']['price'] === 50,
        'Each prize can be picked as often as the Embers allow, five at most, and a prize out of reach cannot be picked');
    check(shop::basket(['sticker' => '2', 'pen' => 9, 'tote' => 0, 'hoodie' => 3, 'keychain' => -1]) === ['sticker' => 2, 'pen' => 5],
        'A package keeps real prizes only, five of one at most');
    check(shop::total(['sticker' => 2, 'pen' => 1, 'sol-mate' => 1]) === 450, 'A package costs the Embers of everything in it');
    check(shop::problem([]) === 'empty' && shop::problem(['sticker' => 1]) === 'toolittle' && shop::problem(['tote' => 1]) === 'toomuch' &&
        shop::problem(['sticker' => 1, 'pen' => 1]) === '',
        'An empty package, one under 100 Embers and one the learner cannot afford are refused');

    // The mailing address a parent or guardian gives.
    [$address, $missing] = shop::address(['name' => '  Sam   Rivera ', 'line1' => '<b>12 Oak Street</b>', 'line2' => '', 'city' => 'Portland',
        'region' => 'OR', 'postcode' => '97201', 'country' => 'US', 'extra' => 'x'], true);
    check($address === ['name' => 'Sam Rivera', 'line1' => '12 Oak Street', 'line2' => '', 'city' => 'Portland', 'region' => 'OR',
        'postcode' => '97201', 'country' => 'US'] && $missing === [], 'An address is kept as plain text, tidied, with only its own lines');
    check(shop::address(['country' => 'US'], false)[1] === ['name', 'line1', 'city', 'region', 'postcode', 'guardian'],
        'Every line but the second is needed in the United States, and so is the parent or guardian’s tick');
    check(shop::address(['name' => 'A', 'line1' => 'B', 'city' => 'C', 'country' => 'SG'], true)[1] === [] &&
        shop::address(['name' => 'A', 'line1' => 'B', 'city' => 'C', 'country' => 'XX'], true)[1] === ['country'],
        'Elsewhere a state and postal code can be left out, and the country must be a real one');
    check(mb_strlen(shop::address(['name' => str_repeat('é', 300)], true)[0]['name']) === 100, 'A line is cut to its longest length');

    // The address page.
    $USER = (object)['country' => 'CA'];
    $page = shop::checkout(['sticker' => 1, 'pen' => 1], [], []);
    check(array_column($page['items'], 'line') === ['1 × Stick Around Sol Sticker', '1 × Ink-ferno Pen'] &&
        array_column($page['items'], 'embers') === ['50 Embers', '100 Embers'] && $page['total'] === '150 Embers in all. You’ll have 150 left.' &&
        $page['button'] === 'Cash In 150 Embers' && $page['counts'] === [['code' => 'sticker', 'count' => 1], ['code' => 'pen', 'count' => 1]],
        'The address page lists the package and what it costs');
    check(array_column($page['lines'], 'line') === array_keys(shop::LINES) && array_filter(array_column($page['lines'], 'error')) === [] &&
        $page['guardianerror'] === '' && array_column($page['countries'], 'chosen', 'code') === ['CA' => true, 'SG' => false, 'US' => false],
        'The address form starts empty, on the country in the learner’s profile');
    $again = shop::checkout(['pen' => 1], ['name' => 'Sam', 'country' => 'US'], ['line1', 'guardian']);
    check(array_column($again['lines'], 'value', 'line')['name'] === 'Sam' && array_column($again['lines'], 'error', 'line')['line1'] === 'Please fill this in.' &&
        $again['guardianerror'] === 'A parent or guardian needs to tick this box.' && array_column($again['countries'], 'chosen', 'code')['US'],
        'A form with something missing comes back with what was typed and says what is missing');

    // Cashing in.
    check(shop::place(['sticker' => 1], $address) === 'toolittle' && $orders === [], 'A refused package is not saved');
    check(shop::place(['sticker' => 1, 'pen' => 1], $address) === '' && count($orders) === 1, 'A package within the limits is ordered');
    check($orders[1]->userid === 7 && json_decode($orders[1]->items, true) === ['sticker' => 1, 'pen' => 1] && $orders[1]->embers === 150 &&
        $orders[1]->status === 'placed' && json_decode($orders[1]->address, true) === $address,
        'The package keeps its prizes, its Embers and its address');
    check(fuse::current()['balance'] === 150 && fuse::current()['embers'] === '150 Embers' && shop::data()['balance'] === 150,
        'Embers cashed in come off the count on Home and in the Shop');
    check(shop::place(['pen' => 1], $address) === 'waiting' && count($orders) === 1, 'A second click cannot order twice');
    $ordered = shop::data();
    check($ordered['basket'] === null && $ordered['tiers'][0]['prizes'][0]['pick'] === null &&
        $ordered['notice']['title'] === 'Your Package Is Ordered!' &&
        str_contains($ordered['notice']['text'], '1 × Stick Around Sol Sticker, 1 × Ink-ferno Pen') &&
        $ordered['notice']['next'] === 'You can fill your next package from ' . userdate($orders[1]->timecreated + 30 * 86400, '%B %d, %Y') . '.',
        'While a package waits the learner sees what is in it and when the next can be filled, and cannot fill another');
    check(shop::data('waiting')['problem'] === 'You already have a package waiting to be mailed.' && shop::data('nonsense')['problem'] === '',
        'A learner sent back from the address page is told why, and only for a known reason');

    // Staff pack it and mail it.
    $staff = true;
    check(shop::data()['desk']['label'] === 'Staff: 1 package is waiting to be mailed' && str_ends_with(shop::data()['desk']['url'], '/local/ignite/orders.php'),
        'Staff see on the Shop how many packages are waiting');
    $desk = shop::desk();
    check($desk['haswaiting'] && !$desk['hasclosed'] && $desk['waiting'][0]['learner'] === 'Sam Rivera' && $desk['waiting'][0]['username'] === 'sam' &&
        $desk['waiting'][0]['items'] === ['1 × Stick Around Sol Sticker', '1 × Ink-ferno Pen'] && $desk['waiting'][0]['embers'] === '150 Embers' &&
        $desk['waiting'][0]['address'] === ['Sam Rivera', '12 Oak Street', 'Portland, OR 97201', 'United States'] &&
        str_ends_with($desk['waiting'][0]['profile'], '/user/profile.php?id=7'),
        'The staff page lists the package with who it is for, what to pack and where to mail it');
    shop::send(1);
    check($orders[1]->status === 'sent' && $orders[1]->address === null, 'Marking a package as sent deletes its address');
    shop::cancel(1);
    check($orders[1]->status === 'sent', 'A package that is no longer waiting cannot be cancelled');
    $closed = shop::desk();
    check(!$closed['haswaiting'] && $closed['closed'][0]['status'] === 'Sent' && $closed['closed'][0]['address'] === [],
        'A sent package moves to the finished list without an address');
    $staff = false;
    check(shop::data()['desk'] === null, 'Learners are not shown the staff line');
    $sent = shop::data();
    check(fuse::current()['balance'] === 150 && $sent['notice']['title'] === 'Your Package Is on Its Way!' && $sent['basket'] === null &&
        shop::problem(['pen' => 1]) === 'wait', 'After a package is mailed its Embers stay spent and the learner waits out the 30 days');
    $orders[1]->timecreated -= 31 * 86400;
    $later = shop::data();
    check($later['notice']['title'] === 'Your Package Is on Its Way!' && $later['notice']['next'] === '' &&
        $later['basket']['balance'] === 150 && shop::problem(['pen' => 1]) === '',
        'Thirty days after cashing in the learner can fill a package again');
    $orders[1]->timemodified -= 31 * 86400;
    check(shop::data()['notice'] === null && shop::data()['basket'] !== null, 'A month after that package was mailed the note about it goes');

    // A package staff cannot mail.
    check(shop::place(['pen' => 1], $address) === '' && fuse::current()['balance'] === 50, 'A second package uses more Embers');
    $staff = true;
    shop::cancel(2);
    $staff = false;
    $back = shop::data();
    check($orders[2]->status === 'cancelled' && $orders[2]->address === null && $back['balance'] === 150 &&
        $back['notice']['title'] === 'Your Package Was Not Mailed' && str_contains($back['notice']['text'], '100 Embers') &&
        $back['notice']['next'] === '' && $back['basket'] !== null,
        'A cancelled package gives its Embers back, loses its address, and the learner can fill a new one at once');

    // A package nobody mailed for 30 days is cancelled, so its address is not kept.
    check(shop::KEEP_DAYS === 30, 'A package waits 30 days to be mailed');
    check(shop::place(['pen' => 1], $address) === '', 'A third package is ordered');
    $orders[3]->timecreated -= 29 * 86400;
    check(shop::tidy(time()) === 0 && $orders[3]->status === 'placed', 'A package is left waiting for 30 days');
    $orders[3]->timecreated -= 2 * 86400;
    $orders[1]->address = '{"name":"left behind"}';
    check(shop::tidy(time()) === 1 && $orders[3]->status === 'cancelled' && $orders[3]->address === null && $orders[1]->address === null &&
        fuse::current()['balance'] === 150, 'After 30 days a waiting package is cancelled, its Embers return, and no finished package keeps an address');

    // With no wait, the one package still waiting is the limit.
    $config['shopwait'] = '0';
    check(shop::place(['pen' => 1], $address) === '' && shop::problem(['sticker' => 1]) === 'waiting' &&
        shop::data()['notice']['next'] === 'You can fill your next package once this one has been mailed.',
        'A learner never has two packages waiting, even with no wait between them');
    $config['shopwait'] = '30';
    $orders = [];

    // Too few Embers for a package, and Embers that were taken back after being spent.
    $awards = [award($month, 50, $now)];
    $short = shop::data();
    check($short['balance'] === 50 && $short['basket'] === null && $short['tiers'][0]['prizes'][0]['pick'] === null,
        'A learner with fewer Embers than a package needs has no package bar and no how-many boxes');
    $orders = [1 => (object)['id' => 1, 'userid' => 7, 'items' => '{"pen":1}', 'embers' => 100, 'status' => 'sent', 'address' => null,
        'timecreated' => $now, 'timemodified' => $now]];
    check(fuse::current()['balance'] === 0 && fuse::current()['embers'] === '0 Embers', 'The count never goes below zero');
    $orders = [];

    // With cashing in switched off and nothing left to mail, staff see the Shop as learners do.
    $staff = true;
    \local_ignite\access::$cashin = false;
    check(shop::data()['desk'] === null, 'With cashing in off and no package waiting, staff get no line about packages');
    $orders = [1 => (object)['id' => 1, 'userid' => 7, 'items' => '{"pen":1}', 'embers' => 100, 'status' => 'placed', 'address' => '{}',
        'timecreated' => $now, 'timemodified' => $now]];
    check(shop::data()['desk']['label'] === 'Staff: 1 package is waiting to be mailed', 'A package ordered before cashing in was switched off still shows for staff');
    $orders = [];
    \local_ignite\access::$cashin = true;
    $staff = false;

    // Staff pretending to have XP see the Embers it would bank, and cannot cash them in.
    $awards = [];
    $staff = true;
    $SESSION = (object)['local_ignite_pretendxp' => 100];
    $tried = shop::data();
    check($tried['balance'] === 100 && $tried['basket'] === null && $tried['pretending'] !== '' && shop::problem(['pen' => 1]) === 'pretend' &&
        shop::place(['pen' => 1], $address) === 'pretend' && $orders === [], 'Pretend XP buys nothing');
    $SESSION = null;
    $staff = false;
    $awards = [];
    $USER = null;
    unset($config['shopminimum'], $config['shopwait']);

    if (in_array('--json', $argv, true)) {
        echo json_encode(['home' => $later0, 'teamed' => $home, 'cupped' => $cupped, 'done' => $done, 'unlit' => $unlit, 'shop' => $shop,
            'picking' => $picking, 'ordered' => $ordered, 'checkout' => $page, 'desk' => $desk, 'strings' => $string]);
    }
    fwrite(STDERR, "All fuse and Shop checks passed\n");
}
