<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

final class campfire {
    public const TEAMS = ['lanternlings' => 'Lanternlings', 'forgelings' => 'Forgelings', 'candlelings' => 'Candlelings'];
    public const TIMEZONE = 'America/Los_Angeles';
    /** The usual order of the teams, which also decides who sits either side of a member's own fire. */
    public const ORDER = ['forgelings', 'candlelings', 'lanternlings'];
    /** How far behind a month's winner starts the next month, by the Team XP it won by. The first step it reaches counts. */
    public const CUTS = [150 => 150, 100 => 100, 0 => 50];
    /** How many of a team's members make its score, so a big team has no head start, and the first month it works that way. */
    public const TOP = 10;
    public const TOP_FROM = 202701;

    /** Stable house IDs, including installations that already used these names under a custom code. */
    public static function ids(): array {
        return json_decode(get_config('local_ignite', 'campfireids') ?: '{}', true);
    }

    public static function period(int $timestamp): \DateTimeImmutable {
        return (new \DateTimeImmutable('@' . $timestamp))->setTimezone(new \DateTimeZone(self::TIMEZONE))
            ->modify('first day of this month')->setTime(0, 0);
    }

    /** Competition ranking, with stable alphabetical ordering inside each tied rank. */
    public static function ranks(array $totals): array {
        ksort($totals, SORT_STRING);
        arsort($totals, SORT_NUMERIC);
        $ranks = [];
        $previous = null;
        foreach ($totals as $team => $points) {
            if ($points !== $previous) {
                $rank = count($ranks) + 1;
                $previous = $points;
            }
            $ranks[$team] = $rank;
        }
        return $ranks;
    }

    public static function winners(array $totals): array {
        return array_keys(array_filter(self::ranks($totals),
            static fn($rank, $code) => $rank === 1 && $totals[$code] > 0, ARRAY_FILTER_USE_BOTH));
    }

    /** The cut a finished month's totals give its winner. Teams that share first place won by nothing, so they lose nothing. */
    public static function cut(array $totals): array {
        $winners = self::winners($totals);
        if (count($winners) !== 1) {
            return [];
        }
        $won = $totals[$winners[0]];
        unset($totals[$winners[0]]);
        foreach (self::CUTS as $margin => $cut) {
            if ($won - max($totals) >= $margin) {
                return [$winners[0] => $cut];
            }
        }
        return [];
    }

    /** The Team XP taken off in a month from the team that won the month before, by team. Nothing until that month's Cup is published. */
    public static function cuts(int $month, ?array $cups = null): array {
        global $DB;
        if (!access::enabled('fuse')) {
            return [];
        }
        $before = (int)\DateTimeImmutable::createFromFormat('!Ym', (string)$month)->modify('-1 month')->format('Ym');
        $totals = $cups === null ? $DB->get_field('local_ignite_cup', 'totals', ['earnmonth' => $before]) : ($cups[$before] ?? '');
        return $totals ? self::cut(json_decode($totals, true)) : [];
    }

    /** What each member added to each team in a month, by house and user: their XP, and the bonus from a finished fuse. */
    public static function added(int $month): array {
        global $DB;
        $added = [];
        $records = $DB->get_recordset_sql('SELECT userid, houseid, SUM(regularxp) AS xp FROM {local_ignite_xp}
            WHERE houseid <> 0 AND earnmonth = ? AND reversed = 0 GROUP BY userid, houseid', [$month]);
        foreach ($records as $record) {
            $added[(int)$record->houseid][(int)$record->userid] = (int)$record->xp;
        }
        $records->close();
        foreach (fuse::blasts($month)['users'] as $userid => $blast) {
            $added[$blast['houseid']][$userid] = ($added[$blast['houseid']][$userid] ?? 0) + $blast['xp'];
        }
        return $added;
    }

    /** A team's score for a month from what each member added: the best ten of them, or everyone before January 2027. */
    public static function total(array $members, int $month): int {
        rsort($members);
        return array_sum($month < self::TOP_FROM ? $members : array_slice($members, 0, self::TOP));
    }

    /** What the last of a team's best ten has added, which a member must reach to count. 0 while there is room for anyone. */
    public static function needed(array $members, int $month): int {
        rsort($members);
        return $month < self::TOP_FROM ? 0 : $members[self::TOP - 1] ?? 0;
    }

    /** The teams from the fewest members to the most, so someone picking a team meets the smallest first. */
    public static function smallest_first(): array {
        global $DB;
        $sizes = $DB->get_records_sql_menu('SELECT houseid, COUNT(1) FROM {local_ignite_member} GROUP BY houseid');
        $ids = self::ids();
        $order = self::ORDER;
        usort($order, static fn(string $one, string $other): int =>
            (int)($sizes[$ids[$one] ?? 0] ?? 0) <=> (int)($sizes[$ids[$other] ?? 0] ?? 0));
        return $order;
    }

    public static function standings(string $month = ''): array {
        global $DB, $OUTPUT, $CFG;
        $userid = access::learner('passport');
        $now = time();
        $current = self::period($now);
        $first = self::period((int)get_config('local_ignite', 'xpstart'));
        $period = $current;
        if ($month !== '') {
            $period = \DateTimeImmutable::createFromFormat('!Y-m', $month, new \DateTimeZone(self::TIMEZONE));
            if (!$period || $period->format('Y-m') !== $month || $period < $first || $period > $current) {
                throw new \invalid_parameter_exception('Choose an available Campfire month');
            }
        }
        $ids = self::ids();
        $key = (int)$period->format('Ym');
        $added = self::added($key);
        $published = $period < $current ? $DB->get_record('local_ignite_cup', ['earnmonth' => $key]) : null;
        $scores = $published ? json_decode($published->totals, true) : [];
        // A finished fuse blasts bonus XP onto the learner's team. Published months already carry theirs.
        $blasts = fuse::blasts($key);
        $cuts = self::cuts($key);
        foreach ($ids as $code => $id) {
            $scores[$code] ??= self::total($added[$id] ?? [], $key) - ($cuts[$code] ?? 0);
        }
        $chooseurl = '';
        $houseid = 0;
        if (access::enabled('houses')) {
            $houseid = $DB->get_field('local_ignite_member', 'houseid', ['userid' => $userid]);
            if (!in_array((int)$houseid, $ids, true)) {
                $chooseurl = (new \moodle_url('/local/ignite/choosehearth.php',
                    ['returnurl' => '/local/ignite/passport.php']))->out(false);
            }
        }
        $rows = [];
        foreach (self::ranks($scores) as $code => $rank) {
            $champion = $published && $rank === 1 && $scores[$code] > 0;
            $own = $added[$ids[$code]][$userid] ?? 0;
            $rows[] = ['code' => $code, 'name' => self::TEAMS[$code], 'halves' => $scores[$code], 'rank' => $rank,
                'ownhalves' => $own, 'needed' => self::needed($added[$ids[$code]] ?? [], $key), 'cut' => $cuts[$code] ?? 0,
                'representing' => $period == $current && (int)$houseid === (int)$ids[$code],
                'champion' => $champion, 'trophy' => $champion ? campfire_cup::title($key) : '',
                'total' => xp::team_points($scores[$code]), 'own' => xp::team_points($own),
                'art' => $OUTPUT->image_url('campfire/' . $code, 'local_ignite')->out(false)];
        }
        // The latest big bombs on the member's own team this month, newest first and without names.
        $feed = array_filter($blasts['users'], static fn(array $shared): bool => $houseid && $shared['houseid'] === (int)$houseid);
        usort($feed, static fn(array $one, array $other): int => $other['time'] <=> $one['time']);
        $feed = array_map(static fn(array $shared): string => get_string('home_blast', 'local_ignite', (object)[
            'xp' => xp::team_points($shared['xp']), 'ago' => format_time(max(60, $now - $shared['time']))]), array_slice($feed, 0, 5));
        $url = static fn($date) => (new \moodle_url('/local/ignite/passport.php',
            $date == $current ? [] : ['month' => $date->format('Y-m')], 'campfire-standings'))->out(false);
        return ['chooseurl' => $chooseurl,
            'learnurl' => (new \moodle_url(empty($CFG->enablemycourses) ? '/course/index.php' : '/my/courses.php'))->out(false),
            'cupart' => $rows[0]['champion'] ? $OUTPUT->image_url('campfire/cup', 'local_ignite')->out(false) : '',
            'reviewneeded' => !empty($published->reviewneeded), 'awaitingclose' => $period < $current && !$published,
            'feed' => $period == $current ? $feed : [],
            'live' => $month === '', 'archives' => $current > $first,
            'rolloverseconds' => $current->modify('+1 month')->getTimestamp() - $now,
            'month' => userdate($period->getTimestamp(), '%B %Y', self::TIMEZONE),
            'rows' => $rows, 'empty' => $rows[0]['halves'] === 0, 'closed' => $period < $current,
            'previousurl' => $period > $first ? $url($period->modify('-1 month')) : '',
            'nexturl' => $period < $current ? $url($period->modify('+1 month')) : ''];
    }

    /** The time left in a month's Heat, in its two largest units: "5 days 2 hours". */
    public static function timeleft(int $seconds): string {
        $minutes = max(1, (int)ceil($seconds / 60));
        $unit = static fn(int $count, string $word): string =>
            $count . ' ' . get_string('home_' . $word . ($count === 1 ? '' : 's'), 'local_ignite');
        [$days, $hours] = [intdiv($minutes, 1440), intdiv($minutes % 1440, 60)];
        return $days ? $unit($days, 'day') . ' ' . $unit($hours, 'hour') :
            ($hours ? $unit($hours, 'hour') . ' ' . $unit($minutes % 60, 'minute') : $unit($minutes, 'minute'));
    }

    /** The box on Home for someone with no Campfire yet, with the XP that goes with them when they join. Null for a member. */
    public static function pick(): ?array {
        global $DB, $OUTPUT;
        if (!access::enabled('houses') || !access::enabled('passport')) {
            return null;
        }
        $userid = access::learner('passport');
        if ($DB->record_exists('local_ignite_member', ['userid' => $userid]) || !houses::available()) {
            return null;
        }
        $xp = (int)$DB->get_field_sql('SELECT SUM(regularxp) FROM {local_ignite_xp}
            WHERE userid = ? AND houseid = 0 AND earnmonth = ? AND reversed = 0', [$userid, (int)self::period(time())->format('Ym')]);
        return ['url' => (new \moodle_url('/local/ignite/passport.php'))->out(false),
            'words' => $xp ? get_string('pick_xp', 'local_ignite', $xp) : get_string('pick_noxp', 'local_ignite'),
            'medals' => array_map(static fn(string $code): string =>
                $OUTPUT->image_url('campfire/' . $code . '-medal', 'local_ignite')->out(false), self::ORDER)];
    }

    /** A member's own Campfire page for the current month's Heat, or null for someone without a Campfire. */
    public static function home(array $standings): ?array {
        global $OUTPUT, $USER;
        $rows = array_column($standings['rows'], null, 'code');
        $mine = current(array_filter($rows, static fn($row) => $row['representing']));
        if (!$mine || array_diff(self::ORDER, array_keys($rows))) {
            return null;
        }
        $leader = max(array_column($rows, 'halves'));
        $shared = array_count_values(array_column($rows, 'rank'));
        $place = static function(array $row) use ($shared): string {
            $ordinal = get_string('home_rank' . $row['rank'], 'local_ignite');
            return $shared[$row['rank']] > 1 ? get_string('home_tied', 'local_ignite', $ordinal) : $ordinal;
        };
        $image = static fn(string $name): string => $OUTPUT->image_url('campfire/' . $name, 'local_ignite')->out(false);
        // The member's fire burns in the middle, with the other two in their usual places beside it.
        $index = array_search($mine['code'], self::ORDER, true);
        $fires = [];
        foreach ([2, 0, 1] as $step) {
            $row = $rows[self::ORDER[($index + $step) % 3]];
            $fires[] = ['code' => $row['code'], 'name' => $row['name'], 'yours' => $row['representing'],
                'lit' => $leader > 0, 'place' => $leader ? $place($row) : '', 'xp' => $row['total'],
                // The leader's flame is full size; any Team XP at all keeps a small flame alight.
                'size' => $row['halves'] > 0 ? number_format(.4 + .6 * $row['halves'] / $leader, 3, '.', '') : '0',
                'flame' => $image($row['code'] . '-flame')];
        }
        // A learner's share is of what the team earned, before the cut for winning last month.
        $earned = $mine['halves'] + $mine['cut'];
        $share = $earned ? (int)round($mine['ownhalves'] / $earned * 100) : 0;
        if ($mine['ownhalves'] < $mine['needed']) {
            // Ten teammates have added more, so this member's Team XP is not in the fire yet.
            $contribution = get_string($mine['ownhalves'] ? 'home_outside' : 'home_outsidenone', 'local_ignite',
                (object)['xp' => $mine['own'], 'top' => self::TOP, 'needed' => xp::team_points($mine['needed'])]);
        } else if ($mine['ownhalves']) {
            $contribution = get_string($share ? 'home_added' : 'home_addedsmall', 'local_ignite',
                (object)['xp' => $mine['own'], 'share' => $share, 'team' => $mine['name']]);
        } else {
            $contribution = get_string($leader || $mine['cut'] ? 'home_notyet' : 'home_nofires', 'local_ignite', $mine['name']);
        }
        $month = userdate(time(), '%B', self::TIMEZONE);
        $behind = current(array_filter($rows, static fn($row) => $row['cut'] > 0));
        $started = array_filter($rows, static fn($row) => $row['halves'] + $row['cut'] > 0);
        $key = (int)self::period(time())->format('Ym');
        $limit = xp::open_limit($key);
        return ['code' => $mine['code'], 'name' => $mine['name'], 'letters' => \core_text::strlen($mine['name']),
            'line' => get_string('tagline_' . $mine['code'], 'local_ignite'),
            'artlarge' => $image($mine['code'] . '-large'), 'topcrest' => $image($mine['code'] . '-top'),
            'medal' => $image($mine['code'] . '-medal'), 'bottomcrest' => $image($mine['code'] . '-bottom'),
            'logs' => $image('logs'), 'teamxp' => $mine['total'],
            'lit' => $leader > 0, 'place' => $leader ? $place($mine) : '',
            'unlituntil' => get_string($started ? 'home_untilabove' : 'home_untilfirst', 'local_ignite'),
            'firesheading' => get_string('home_fires', 'local_ignite', $month),
            // How Team XP is earned, and what each place is worth in Embers once the Heat ends.
            'prizes' => access::enabled('fuse') ? ($key < self::TOP_FROM ? '' : get_string('home_top', 'local_ignite', self::TOP) . ' ') .
                get_string($limit ? 'home_prizeslimit' : 'home_prizes', 'local_ignite', (object)[
                'limit' => $limit,
                'graded' => (int)(get_config('local_ignite', 'xpaward') ?: xp::DEFAULT_AWARD),
                'reading' => (int)(($open = get_config('local_ignite', 'xpopen')) === false ? xp::DEFAULT_OPEN : $open),
                'first' => fuse::PLACES[1], 'second' => fuse::PLACES[2], 'third' => fuse::PLACES[3]]) : '',
            // Why last month's winner is behind.
            'cut' => $behind ? get_string('home_cut', 'local_ignite', (object)['team' => $behind['name'], 'cut' => $behind['cut'],
                'last' => userdate(self::period(time())->modify('-1 month')->getTimestamp(), '%B', self::TIMEZONE), 'month' => $month]) : '',
            'heatends' => get_string('home_heatends', 'local_ignite', $month),
            // This month's Campfire badge, beside the countdown. It is earned when the Heat ends, at the grade of the team's place.
            // The co-founders always see it in Gold.
            'cupbadge' => access::enabled('fuse') ? ['title' => get_string('home_cupbadge', 'local_ignite',
                userdate(time(), '%B %Y', self::TIMEZONE)), 'gold' => $gold = fuse::gilded((int)$USER->id),
                'state' => get_string($gold ? 'fuse_grade_gold' : 'fuse_grade_none', 'local_ignite'),
                'photo' => fuse::art((int)self::period(time())->format('Ym'), true)] : null,
            'timeleft' => self::timeleft($standings['rolloverseconds']), 'rolloverseconds' => $standings['rolloverseconds'],
            'fires' => $fires, 'contribution' => $contribution, 'learnurl' => $standings['learnurl'],
            'changeurl' => (new \moodle_url('/local/ignite/passport.php', ['change' => 1]))->out(false),
            'feed' => $standings['feed'], 'hasfeed' => (bool)$standings['feed']];
    }
}
