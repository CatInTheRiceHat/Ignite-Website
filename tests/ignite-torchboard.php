<?php
// Checks what The Torchboard pins up, and where, without a Moodle site: the plugin's own class sorts sample challenges.
// Run with: php tests/ignite-torchboard.php
// With --samples it prints the sample pages as JSON instead, for drawing them outside Moodle.
namespace local_ignite {
    /** The clans are switched on. */
    final class access {
        public static function enabled(?string $feature = null): bool {
            return true;
        }
    }
}
namespace {
    if (PHP_SAPI !== 'cli') {
        exit(1);
    }
    define('MOODLE_INTERNAL', true);
    date_default_timezone_set('America/Los_Angeles');
    $plugin = __DIR__ . '/../moodle/local/ignite';
    $string = [];
    require $plugin . '/lang/en/local_ignite.php';

    /** As Moodle's: a missing string is an error, so a mistyped identifier fails the run. */
    function get_string(string $id, string $component, $a = null): string {
        global $string;
        if ($component !== 'local_ignite' || !isset($string[$id])) {
            throw new RuntimeException("Missing language string: $id");
        }
        return preg_replace_callback('/\{\$a(?:->(\w+))?\}/', static fn($match) =>
            (string)(isset($match[1]) ? $a->{$match[1]} : $a), $string[$id]);
    }

    define('MEMORY_HUGE', -2);
    define('SITEID', 1);
    /** The front page as this person sees it: Match 4 is open to them, Match 3 is for other grades, and the rest are gone. */
    function get_fast_modinfo(int $course): object {
        return new class {
            public function get_cms(): array {
                $match = static fn(int $id, bool $allowed): stdClass => (object)['visible' => 1, 'uservisible' => $allowed,
                    'url' => new moodle_url("/mod/assign/view.php?id=$id")];
                return [4 => $match(4, true), 3 => $match(3, false)];
            }
        };
    }
    function raise_memory_limit($limit): void {
    }
    function get_config(string $component, string $name) {
        return ['hallwinners' => '1', 'matchprizes' => '{"21":{"0":10,"1":100,"2":75,"3":50}}', 'campfireids' => '{"lanternlings":1,"forgelings":2,"candlelings":3}'][$name] ?? false;
    }
    final class moodle_url {
        public function __construct(private string $path) {
        }
        public static function make_pluginfile_url(int $context, string $component, string $area, ?int $item, string $path, string $name): self {
            return new self("/pluginfile.php/$context/$component/$area/$item$path$name");
        }
        public function out(bool $escaped = true): string {
            return $this->path;
        }
    }
    final class stored_file {
        public function get_content(): string {
            return 'Did you order one marshmallow?';
        }
        public function get_contextid(): int {
            return 1;
        }
        public function get_filename(): string {
            return 'winner.jpg';
        }
    }
    final class context_system {
        public int $id = 1;
        public static function instance(): self {
            return new self();
        }
    }
    /** The files Moodle holds: a picture for every winner but number 3, whose entry had none. */
    function get_file_storage(): object {
        return new class {
            public function get_file(int $context, string $component, string $area, int $id, string $path, string $name) {
                // Only winner 21 typed their entry.
                return $id === 3 || ($name === 'words.txt' && $id !== 21) ? false : new stored_file();
            }
        };
    }
    $OUTPUT = new class {
        public function image_url(string $name, string $component): moodle_url {
            return new moodle_url("/$name.png");
        }
    };
    /** The winners and each one's answer to the media question. */
    $DB = new class {
        public array $rows = [];
        public array $answers = [];
        public function get_records_sql(string $sql): array {
            check(str_contains($sql, 'u.deleted = 0') && !str_contains($sql, 'lastname') && str_contains($sql, 'ORDER BY m.picked DESC, w.cmid DESC, w.place'),
                'The wall goes by Match and then by place, leaves out deleted accounts and never reads a last name');
            return $this->rows;
        }
        public array $entered = [];
        public function get_records(string $table, array $conditions, string $sort, string $fields): array {
            return array_filter($this->rows, static fn($row) => $row->userid === $conditions['userid']);
        }
        /** An entry typed in the box, as Moodle stores it. */
        public function get_record(string $table, array $conditions) {
            return $conditions['submission'] === 7 ? (object)['onlinetext' => "<p>Can I borrow a <b>marshmallow</b>?</p>\r\n<p>It&rsquo;s urgent.</p>", 'onlineformat' => 1] : false;
        }
        public function get_fieldset_sql(string $sql, array $params): array {
            check(str_contains($sql, "s.status = 'submitted'") && str_contains($sql, 'AND NOT EXISTS') && str_contains($sql, 'w.timecreated >= s.timemodified'),
                'Only entries sent in before the winners were picked count, and not those that placed');
            return $this->entered[$params[0]] ?? [];
        }
        public function get_field_sql(string $sql, array $params) {
            return $this->answers[$params[1]] ?? false;
        }
        public function get_field(string $table, string $field, array $conditions) {
            return $this->rows[$conditions['id']]->userid ?? false;
        }
    };

    function format_text(string $text): string {
        return $text;
    }

    function shorten_text(string $text, int $ideal): string {
        return mb_strlen($text) <= $ideal ? $text : mb_substr($text, 0, $ideal - 3) . '...';
    }

    function userdate(int $time, string $format): string {
        return date(strtr($format, ['%B' => 'F', '%d' => 'j', ' at ' => ' \\a\\t ', '%I' => 'g', '%M' => 'i', '%p' => 'A', '%Y' => 'Y']), $time);
    }

    function check(bool $ok, string $message): void {
        if (!$ok) {
            throw new RuntimeException('FAIL ' . $message);
        }
        fwrite(STDERR, "PASS $message\n");
    }

    require $plugin . '/classes/campfire.php';
    require $plugin . '/classes/torchboard.php';
    require $plugin . '/classes/hall.php';
    require $plugin . '/classes/ballot.php';
    require $plugin . '/classes/matchmaker.php';

    $now = strtotime('2026-12-26 10:00');
    $make = static function(int $id, string $name, string $opens, string $closes, array $more = []): array {
        return $more + ['pick' => false, 'edit' => false, 'prizes' => \local_ignite\hall::prizes($id), 'id' => $id, 'vote' => false, 'name' => $name, 'theme' => '', 'words' => '', 'image' => '', 'url' => "#$id",
            'opens' => $opens ? strtotime($opens) : 0, 'closes' => $closes ? strtotime($closes) : 0, 'done' => false];
    };
    $hoodie = $make(1, 'The Hoodie Match', '2026-12-25', '2027-02-28 23:59', ['image' => 'hoodie',
        ...\local_ignite\torchboard::words('<div><p><u>This winter’s theme is Northern Lights.</u> Draw your best hoodie idea for it, on paper or on a screen, and send us a picture. Votes are counted from students and staff. 1st place gets the hoodie and 250 Embers, 2nd gets 150, 3rd gets 100, and everyone else who enters gets 50.</p><p><img src="x" alt=""></p></div>')]);
    $sticker = $make(2, 'Draw a Sol Sticker', '', '2027-01-10 23:59', ['words' => 'What is Sol up to today? Draw it and we’ll turn the winner into a sticker.']);
    $soon = $make(3, 'Weekend Hackathon', '2027-02-05 17:00', '2027-02-07 17:00', ['words' => 'Build something in one weekend, on your own or with friends.']);
    $always = $make(4, 'Teach Us Something', '', '');
    $ended = $make(5, 'Name the Puzzled Sol', '', '2026-12-20 23:59');
    $older = $make(6, 'Snowflake Code', '', '2026-12-01 23:59');
    $oldest = [$make(8, 'The Bookmark Match', '', '2026-11-20 23:59'), $make(9, 'The Campfire Story Match', '', '2026-11-05 23:59'),
        $make(10, 'The Logo Match', '', '2026-10-20 23:59')];
    // A Match that has ended, with its entries up for vote, and one whose entries staff still have to look at.
    $voting = ['stage' => 'vote', 'voted' => false, 'votecloses' => \local_ignite\ballot::deadline(strtotime('2026-12-25 09:00'))] + $make(11, 'The Tote Match', '', '2026-12-24 23:59', ['words' => 'Design a tote bag.']);
    $waiting = ['stage' => 'soon', 'voted' => false] + $make(12, 'The Poster Match', '', '2026-12-25 23:59');
    $counting = ['stage' => 'count', 'voted' => true] + $make(13, 'The Mug Match', '', '2026-12-10 23:59');
    $vote = $make(7, 'Vote for the Winning Sticker', '', '2026-12-31 23:59', ['vote' => true, 'words' => 'Three finalists, one sticker. Pick your favorite.']);
    $staff = [['label' => get_string('torchboard_new', 'local_ignite'), 'url' => '#'], ['label' => get_string('torchboard_newvote', 'local_ignite'), 'url' => '#']];
    $board = static fn(array $facts, array $links = []): array => \local_ignite\torchboard::board($facts, $links, $now);

    $won = static fn(int $id, int $user, string $name, string $title, string $when, int $place = 1, ?int $clan = null): stdClass => (object)['id' => $id, 'cmid' => $id, 'houseid' => $clan,
        'userid' => $user, 'place' => $place, 'firstname' => $name, 'title' => $title, 'timecreated' => strtotime($when)];

    if (in_array('--samples', $argv, true)) {
        // Made-up winners; the pictures are stand-ins from the website's own artwork.
        $card = static fn(stdClass $row, bool $shared, string $picture, string $clan = ''): array => \local_ignite\hall::card($row, $shared, $picture, $clan);
        $event = static fn(string $match, string $month, array $winners): array => ['match' => $match, 'url' => '#', 'month' => $month, 'winners' => $winners];
        $empty = \local_ignite\hall::wall();
        $wall = ['nobody' => '', 'halllead' => get_string('hall_lead', 'local_ignite'), 'events' => [$event('The Sticker Match', 'December 2026', [$card($won(3, 3, 'Maya', 'The Sticker Match', '2026-12-20'), true, '/sample/Sticker.jpg', 'forgelings'),
            $card($won(2, 2, 'Leo', 'The Sticker Match', '2026-12-20', 2), true, '/sample/Tote%20Bag.jpg', 'lanternlings'),
            $card($won(1, 1, 'Ada', 'The Sticker Match', '2026-12-20', 3), true, '/sample/Notebook.jpg', 'candlelings')]),
            $event('The Pin Match', 'November 2026', [$card($won(4, 4, 'Sam', 'The Pin Match', '2026-11-20'), false, '', 'forgelings'),
            $card($won(5, 5, 'Kai', 'The Pin Match', '2026-11-20', 2), true, '/sample/Button%20Pin.jpg', 'forgelings'),
            $card($won(6, 6, 'Alexandria', 'The Pin Match', '2026-11-20', 3), true, '/sample/Sticker.jpg')])]] + $empty;
        $pick = ['pick' => ['label' => get_string('hall_pick', 'local_ignite'), 'url' => '/matches?view=pick']];
        $entry = static fn(int $id, string $name, string $image, array $notes = [], ?array $votes = null): array => ['id' => $id, 'name' => $name,
            'words' => '', 'votes' => $votes ? get_string('ballot_count', 'local_ignite', (object)$votes) : '', 'putup' => !$votes && !$notes, 'takedown' => (bool)$votes,
            'image' => $image, 'open' => '#', 'notes' => array_map(static fn(string $note): array =>
                ['note' => get_string($note, 'local_ignite')], $notes)] + \local_ignite\hall::standing($id === 3 ? 3 : 0, [3]);
        $votes = \local_ignite\ballot::score([1 => ['students' => 18, 'staff' => 3], 2 => ['students' => 12, 'staff' => 1], 3 => ['students' => 6, 'staff' => 1]]);
        $page = static function(string $match, string $back, int $choice, array $files): array {
            $cards = [];
            foreach ($files as $index => $file) {
                $cards[] = \local_ignite\ballot::card($index + 1, $index + 1, ['/sample/' . $file], $index + 1 === $choice, $index === 3, (bool)$choice);
            }
            return ['title' => get_string('ballot_title', 'local_ignite', $match), 'lead' => get_string('ballot_lead', 'local_ignite'), 'sure' => get_string('ballot_suretext', 'local_ignite', '#'), 'cover' => '', 'back' => '/matches?view=' . $back,
                'action' => '#', 'sesskey' => '', 'entries' => $cards];
        };
        $merch = ['Tote%20Bag.jpg', 'Sticker.jpg', 'Notebook.jpg', 'Button%20Pin.jpg'];
        $drawn = ['hoodie-1.svg', 'hoodie-2.svg', 'hoodie-3.svg', 'hoodie-4.svg'];
        // The Hoodie Match in March, after its deadline.
        $march = strtotime('2027-03-02 10:00');
        $closed = ['stage' => 'vote', 'voted' => false, 'votecloses' => \local_ignite\ballot::deadline(strtotime('2027-03-01 09:00'))] + $hoodie;
        $after = static fn(array $facts): array => \local_ignite\torchboard::board($facts, [], $march);
        echo json_encode(['one' => $board([$hoodie]) + $empty, 'entered' => $board([['done' => true] + $hoodie]) + $empty,
            'full' => $board([$hoodie, $sticker, $soon, $always, $ended, $older, $voting, ...$oldest]) + $wall, 'empty' => $board([]) + $empty,
            'staff' => $board([$hoodie, $pick + $voting, $pick + $waiting, $pick + $ended], $staff) + ['events' => array_slice($wall['events'], 0, 1)] + $wall,
            'voted' => $board([$hoodie, $sticker, ['voted' => true] + $voting]) + $wall,
            'ballot' => $page('The Tote Match', 'full', 0, $merch), 'ballotvoted' => $page('The Tote Match', 'voted', 2, $merch),
            'hoodievote' => $after([$closed]) + $empty, 'hoodieballot' => $page('The Hoodie Match', 'hoodievote', 0, $drawn),
            'hoodievoted' => $page('The Hoodie Match', 'hoodiedone', 2, $drawn), 'hoodiedone' => $after([['voted' => true] + $closed]) + $empty,
            'hoodiecount' => $after([['stage' => 'count', 'voted' => true] + $hoodie]) + $empty,
            'pick' => ['title' => get_string('hall_pick', 'local_ignite'), 'intro' => get_string('hall_pick_intro', 'local_ignite',
                    (object)['title' => 'The Tote Match', 'first' => 250, 'second' => 150, 'third' => 100, 'entry' => 50]),
                'back' => '/matches?view=staff', 'none' => '', 'action' => '#', 'sesskey' => '', 'entries' => [
                    $entry(1, 'Maya Sample', '/sample/Tote%20Bag.jpg', [], $votes[1]), $entry(2, 'Leo Sample', '/sample/Sticker.jpg', [], $votes[2]),
                    $entry(3, 'Kai Sample', '/sample/Notebook.jpg', [], $votes[3]), $entry(4, 'Alexandria Sample', '/sample/Button%20Pin.jpg'),
                    $entry(5, 'Sam Sample', '/sample/Sticker.jpg', ['hall_noshare']), $entry(6, 'Ada Sample', '', ['hall_nopicture'])]]]);
        exit(0);
    }

    $all = $board([$always, $soon, $older, $hoodie, $ended, $vote, $sticker]);
    check(array_column($all['open'], 'id') === [7, 2, 1, 4, 3], 'Votes first, then the nearest deadline, then no deadline, then those still to open');
    check(array_column($all['past'], 'id') === [5, 6], 'Ended challenges are under Past Matches, newest first');
    check(!$all['pastmore'] && array_column($all['past'], 'extra') === [false, false], 'Two past Matches need no button');
    $long = $board([...$oldest, $older, $ended]);
    check($long['pastmore'] && array_column($long['past'], 'extra', 'id') === [5 => false, 6 => false, 8 => false, 9 => true, 10 => true],
        'The latest three past Matches are on show and the rest wait for the button');
    check($all['haspast'] && $all['empty'] === '', 'A full board has a past list and no empty message');
    check($all['openmore'] && array_column($all['open'], 'extra') === [false, false, false, true, true] && $all['pageof'] === 'Page # of 2',
        'Three are on the board at a time and the arrows flip to the rest');
    check(!$board([$hoodie, $sticker, $vote])['openmore'], 'Three or fewer need no arrows');
    $by = array_column($all['open'], null, 'id');
    check($by[1]['when'] === "Enter by February\u{A0}28 at\u{A0}11:59\u{A0}PM\u{A0}PT", 'A date breaks nowhere but before its "at"');
    $by = array_map(static fn(array $match): array => ['when' => str_replace("\u{A0}", ' ', $match['when'])] + $match, $by);
    check($by[1]['when'] === 'Enter by February 28 at 11:59 PM PT' && $by[1]['action'] === 'Enter Match' && !$by[1]['quiet'], 'An open challenge gives its deadline and asks for an entry');
    check($by[3]['when'] === 'Opens February 5 at 5:00 PM PT' && $by[3]['action'] === 'See Match' && $by[3]['quiet'], 'One still to open says when, and does not ask for an entry');
    check($by[1]['theme'] === 'This winter’s theme is Northern Lights.' && str_starts_with($by[1]['words'], 'Draw your best') && str_ends_with($by[1]['words'], 'enters gets 50.'),
        'What is underlined at the start of a description is handed over on its own, and the rest is all there');
    $words = \local_ignite\torchboard::words(...);
    check($words('<p>Draw a <u>big</u> hoodie &amp; send it.</p>') === ['theme' => '', 'words' => 'Draw a big hoodie & send it.'] &&
        $words('<p>Draw.</p>') === ['theme' => '', 'words' => 'Draw.'] && $words('') === ['theme' => '', 'words' => ''], 'Any other description is plain words, as before');
    check($by[4]['when'] === 'Open Now', 'A challenge with no dates is open');
    check($by[7]['when'] === 'Vote by December 31 at 11:59 PM PT' && $by[7]['action'] === 'Cast Vote', 'A vote asks for a vote');
    check($by[1]['prize'] === 'Win 50 to 250 Embers' && $by[3]['prize'] === 'Win 50 to 250 Embers' && $by[7]['prize'] === '',
        'Every Match shows its Embers, and a vote has none');
    check($board([$make(21, 'The Caption Match', '', '2027-01-10 23:59')])['open'][0]['prize'] === 'Win 10 to 100 Embers', 'A Match with amounts of its own shows those');
    $done = $board([['done' => true] + $hoodie, ['done' => true] + $vote])['open'];
    check([$done[0]['status'], $done[0]['action'], $done[0]['quiet']] === ['You Voted!', 'See My Vote', true], 'Someone who voted is told so');
    check([$done[1]['status'], $done[1]['action'], $done[1]['quiet']] === ['You’re In!', 'See My Entry', true], 'Someone who entered is told so');
    check(\local_ignite\torchboard::board([$hoodie], [], $hoodie['closes'])['open'] === [], 'A challenge comes off the board at its deadline');
    $closed = \local_ignite\torchboard::board([$vote], [], $vote['closes']);
    check(!$closed['open'] && !$closed['past'], 'A vote that has closed comes down altogether');
    // The vote on a Match that has ended is on the Match's own card.
    $ballots = $board([$hoodie, $waiting, $voting, $counting, $ended]);
    check(array_column($ballots['open'], 'id') === [13, 11, 12, 1] && array_column($ballots['past'], 'id') === [5],
        'A Match that has ended stays on the board as a vote until first place is given');
    [$over, $on, $before] = $ballots['open'];
    check(\local_ignite\torchboard::board([['stage' => 'vote', 'voted' => false, 'votecloses' => $now] + $hoodie], [], $hoodie['closes'])['open'][0]['theme'] === '',
        'Once a Match is up for the vote its card no longer gives the theme');
    check([$on['vote'], $on['kind'], $on['name'], str_replace("\u{A0}", ' ', $on['when']), $on['action'], $on['quiet'], $on['prize'], $on['url']] ===
        [true, 'Vote', 'The Tote Match', 'Vote by January 8 at 11:59 PM PT', 'Cast Vote', false, '', '/local/ignite/ballot.php'], 'Its card asks for a vote and leads to the entries');
    check([$before['vote'], $before['when'], $before['action'], $before['quiet'], $before['url']] === [true, 'Voting Opens Soon', 'See Match', true, '#12'],
        'Until staff put entries up, its card says that voting opens soon');
    check([$over['when'], $over['action'], $over['quiet'], $over['url'], $over['status']] === ['Winners Coming Soon', 'See Match', true, '#13', 'You Voted!'],
        'Once voting has closed its card says that the winners are next');
    check(\local_ignite\ballot::deadline(strtotime('2027-03-01 00:01')) === strtotime('2027-03-15 23:59') &&
        \local_ignite\ballot::deadline(strtotime('2027-03-01 23:58')) === strtotime('2027-03-15 23:59'), 'Voting closes two weeks later at 11:59 PM, over the change of clocks too');
    $mine = $board([['voted' => true] + $voting])['open'][0];
    check([$mine['status'], $mine['action'], $mine['quiet']] === ['You Voted!', 'See My Vote', true], 'Someone who voted on the entries is told so');
    $score = static fn(array $votes): array => array_column(\local_ignite\ballot::score(array_map(static fn(array $one): array =>
        ['students' => $one[0], 'staff' => $one[1]], $votes)), 'score');
    check($score([[90, 0], [10, 2]]) === [45, 55], 'Students and staff count for half each, however many of them vote');
    check($score([[3, 0], [1, 0]]) === [75, 25] && $score([[0, 1], [0, 3]]) === [25, 75], 'While only one side has voted the score is that side’s');
    check($score([[0, 0], [0, 0]]) === [0, 0] && $score([]) === [], 'No votes, no score');
    $cards = [\local_ignite\ballot::card(8, 1, ['a', 'b'], false, false, false), \local_ignite\ballot::card(9, 2, ['c'], true, false, true), \local_ignite\ballot::card(10, 3, ['d'], false, true, false)];
    check(!\local_ignite\ballot::card(8, 1, ['a'], false, false, true)['canvote'], 'After a vote no entry has a button any more');
    check(array_column($cards, 'canvote') === [true, false, false] && array_column($cards, 'tag') === ['', 'Your Vote', 'Your Entry'] &&
        array_column($cards, 'chosen') === [false, true, false] &&
        array_column($cards, 'name') === ['Entry 1', 'Entry 2', 'Entry 3'], 'Entries go by number, and nobody can vote for their own');
    preg_match_all('/\{\{[#^\/]?(\w+)\}\}/', preg_replace('/\{\{!.*?\}\}/s', '', file_get_contents($plugin . '/templates/ballot.mustache')), $tags);
    check(!array_diff($tags[1], ['title', 'lead', 'sure', 'cover', 'back', 'action', 'sesskey', 'entries', 'picture', 'str', 'js', ...array_keys($cards[0])]), 'The voting page asks for nothing it is not given');
    check(!\local_ignite\ballot::installed() && \local_ignite\ballot::allowed(1, '1.jpg') === null, 'Nothing is served before the tables are there');
    $none = $board([]);
    check($none['empty'] !== '' && !$none['haspast'], 'An empty board says so');

    // Every value the template prints is one the board supplies.
    preg_match_all('/\{\{[#^\/]?(\w+)\}\}/', preg_replace('/\{\{!.*?\}\}/s', '', file_get_contents($plugin . '/templates/torchboard.mustache')), $tags);
    $given = array_merge(array_keys($all), array_keys($all['open'][0]), array_keys($all['past'][0]), ['label', 'js', 'staffpick', 'edit'],
        array_keys(\local_ignite\hall::wall()), array_keys(\local_ignite\hall::card($won(1, 1, 'Maya', 'The Sticker Match', '2026-12-20'), true, 'x')), ['match', 'month', 'winners']);
    check(!array_diff($tags[1], $given), 'The template asks for nothing the board does not give');
    // The Hall of Flame.
    $DB->rows = [4 => $won(4, 14, 'Maya', 'The Sticker Match', '2026-12-20', 1, 2), 3 => $won(3, 13, 'Leo', 'The Poem Match', '2026-12-10'),
        2 => $won(2, 12, 'Sam', 'The Tote Match', '2026-12-01', 1, 3), 1 => $won(1, 11, 'Ada', 'The Logo Match', '2026-11-20')];
    $DB->answers = [14 => 'Yes, I give permission', 13 => 'Yes, I give permission', 12 => 'No, I do not give permission'];
    $DB->rows[7] = $won(7, 15, 'Kai', 'The Sticker Match', '2026-12-20', 2);
    $DB->rows[7]->cmid = 4;
    $wall = \local_ignite\hall::wall();
    check(array_map('count', array_column($wall['events'], 'winners')) === [2, 1, 1, 1] && $wall['events'][0]['month'] === 'December 2026',
        'The winners of a Match are together under its name');
    unset($DB->rows[7]);
    $wall = \local_ignite\hall::wall();
    check($wall['nobody'] === '' && array_column($wall['events'], 'match') === ['The Sticker Match', 'The Poem Match', 'The Tote Match', 'The Logo Match'],
        'Every winner has a card');
    check(array_column($wall['events'], 'url') === ['/mod/assign/view.php?id=4', '', '', ''],
        'A Match’s name leads to it only for someone who may open it');
    $wall['winners'] = array_merge(...array_column($wall['events'], 'winners'));
    check($wall['winners'][0]['name'] === 'Maya' && $wall['winners'][0]['picture'] !== '',
        'With permission a winner is there by first name, with their work');
    check(array_column($wall['winners'], 'clan') === ['Forgelings', '', '', ''] && $wall['winners'][0]['crest'] === '/campfire/forgelings-medal.png',
        'A winner’s clan is there with its crest, but not for someone with no clan or no permission');
    check($wall['winners'][1]['name'] === 'Leo' && $wall['winners'][1]['picture'] === '', 'A winning entry with no picture still has its winner');
    foreach ([2 => 'said no', 3 => 'never answered'] as $index => $who) {
        check($wall['winners'][$index]['name'] === 'A Secret Torchbearer' && $wall['winners'][$index]['picture'] === '' &&
            !preg_match('/Sam|Ada/', json_encode($wall['winners'][$index])), "Someone who $who is not named or shown");
    }
    check(\local_ignite\hall::allowed(4) !== null && \local_ignite\hall::allowed(2) === null && \local_ignite\hall::allowed(1) === null &&
        \local_ignite\hall::allowed(99) === null, 'The address of a picture answers only while the permission is a yes');
    $DB->answers[14] = 'No, I do not give permission';
    check(\local_ignite\hall::wall()['events'][0]['winners'][0]['name'] === 'A Secret Torchbearer' && \local_ignite\hall::allowed(4) === null,
        'Changing the answer to no takes the name and the work down');

    $DB->rows[5] = $won(5, 14, 'Maya', 'The Pin Match', '2026-12-21', 2);
    $DB->rows[6] = $won(6, 15, 'Kai', 'The Pin Match', '2026-12-21', 3);
    $DB->entered = [14 => [50], 16 => [50, 51], 17 => [21, 50]];
    $first = \local_ignite\hall::standing(0, []);
    check(array_column($first['places'], 'label') === ['1st Place', '2nd Place', '3rd Place'] && $first['canplace'] && !$first['place'],
        'An entry with no place can be given any of the three');
    check(array_column(\local_ignite\hall::standing(0, [12 => '1', 14 => '2'])['places'], 'number') === [3] &&
        !\local_ignite\hall::standing(0, [12 => '1', 14 => '2', 15 => '3'])['canplace'], 'Only the places still open are offered');
    $third = \local_ignite\hall::standing(3, [11 => '3']);
    check([$third['tag'], $third['places']] === ['3rd Place', []] &&
        \local_ignite\hall::standing(1, [11 => '1'])['tag'] === 'Torchbearer', 'An entry with a place says which, and can have it taken back');
    $places = array_map(static fn(int $place): array => \local_ignite\hall::card($won(1, 1, 'Ada', 'The Pin Match', '2026-12-21', $place), $place !== 3, 'x'), [1, 2, 3]);
    check(array_column($places, 'place') === [1, 2, 3] && array_column($places, 'tag') === ['Torchbearer', '2nd Place', '3rd Place'] &&
        array_column($places, 'name') === ['Ada', 'Ada', 'A Secret Winner'] && $places[2]['picture'] === '', 'Each card says its place, and only first place is called the Torchbearer');
    check(\local_ignite\hall::embers(12) === 250 && \local_ignite\hall::embers(15) === 100 && \local_ignite\hall::embers(16) === 100 && \local_ignite\hall::embers(99) === 0,
        'First place is worth 250 Embers, third 100, and each entry that did not place 50, with or without the media permission');
    check(\local_ignite\hall::embers(14) === 450, 'A first place, a second place and an entry add up');
    check(\local_ignite\hall::embers(17) === 60, 'An entry is worth what its own Match gives');
    $DB->rows[21] = $won(21, 18, 'Noor', 'The Caption Match', '2027-01-03', 2);
    check(\local_ignite\hall::embers(18) === 75, 'And so is a place');
    $quote = static fn(): array => array_column(array_merge(...array_column(\local_ignite\hall::wall()['events'], 'winners')), 'words', 'name');
    check(!in_array('Did you order one marshmallow?', $quote(), true), 'A typed entry is not on the wall without the permission');
    $DB->answers[18] = 'Yes, I give permission';
    check($quote()['Noor'] === 'Did you order one marshmallow?' && $quote()['Leo'] === '', 'With it the words are there, and a picture has none');
    unset($DB->rows[5], $DB->rows[6], $DB->rows[21]);
    check(\local_ignite\hall::caption(7) === 'Can I borrow a marshmallow ? It’s urgent.' && \local_ignite\hall::caption(8) === '', 'What was typed is read as plain words');

    // The short form.
    $maker = '\local_ignite\matchmaker';
    $day = static fn(string $when): string => date('Y-m-d H:i', $when);
    check($day($maker::deadline(strtotime('2027-01-10'))) === '2027-01-10 23:59', 'A Match closes in the last minute of its last day');
    $midnight = strtotime('2027-01-01 00:00');
    check($day($maker::lastday($midnight)) === '2026-12-31 00:00' && $maker::deadline($maker::lastday($midnight), $midnight) === $midnight &&
        $day($maker::deadline(strtotime('2027-01-01'), $midnight)) === '2027-01-01 23:59', 'One that closes at midnight keeps that until another day is picked');
    $intro = '<p><img src="@@PLUGINFILE@@/sol%20door.jpg" alt="Sol &amp; friends" width="1" class="img-fluid"></p>' . "\n<p>Look <img src=\"@@PLUGINFILE@@/b.png\" alt=\"\"> up.</p>";
    check($maker::split($intro, 'sol door.jpg') === ['<p>Look <img src="@@PLUGINFILE@@/b.png" alt=""> up.</p>', 'Sol & friends'] &&
        $maker::split($intro, 'b.png')[0] === substr($intro, 0, strpos($intro, "\n")) . "\n<p>Look  up.</p>" && $maker::split('<p>Hi</p>', '') === ['<p>Hi</p>', ''],
        'The form shows a description without its cover picture, and nothing else is lost');
    check($maker::SIZES === ['big' => [1 => 250, 2 => 150, 3 => 100, 0 => 50], 'quick' => [1 => 100, 2 => 75, 3 => 50, 0 => 10]], 'The two sizes have the amounts that were agreed');

    // A phone photo: lying on its side, red on the left, with a place written into the file.
    $photo = imagecreatetruecolor(2400, 1200);
    imagefilledrectangle($photo, 0, 0, 1199, 1199, imagecolorallocate($photo, 255, 0, 0));
    ob_start();
    imagejpeg($photo, null, 90);
    $plain = ob_get_clean();
    $tiff = "II*\0" . pack('V', 8) . pack('v', 2) . pack('vvVV', 0x010E, 2, 12, 38) . pack('vvVvv', 0x0112, 3, 1, 6, 0) . pack('V', 0) . "SECRETPLACE\0";
    $photo = "\xFF\xD8\xFF\xE1" . pack('n', strlen($tiff) + 8) . "Exif\0\0" . $tiff . substr($plain, 2);
    check(str_contains($photo, 'SECRETPLACE') && exif_read_data('data://image/jpeg;base64,' . base64_encode($photo))['Orientation'] === 6,
        'The sample photo carries a place and is on its side');
    $small = \local_ignite\hall::small($photo);
    [$width, $height] = getimagesizefromstring($small);
    check([$width, $height] === [600, 1200], 'The copy for the wall is stood upright and made smaller');
    $copy = imagecreatefromstring($small);
    check((imagecolorat($copy, 300, 200) >> 16) > 200 && (imagecolorat($copy, 300, 1000) >> 16) < 50, 'It is turned the right way round');
    check(!str_contains($small, 'SECRETPLACE') && !str_contains($small, 'Exif'), 'Nothing the phone wrote into the photo is in the copy');
    check(\local_ignite\hall::small('not a picture') === null, 'A file that is not a picture gives none');
    echo "All Torchboard checks passed.\n";
}