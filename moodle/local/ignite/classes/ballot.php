<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The vote on a Match that has ended, held on the Match's own card. Staff look through the entries and put up the ones people may
 * choose from, without names. Everyone who can see the Match has one vote, and the students' votes and the staff's count for half each.
 * It closes by itself two weeks after it opens, or sooner if first place is given.
 */
final class ballot {
    /** Site roles whose votes count as staff's, besides site administrators. */
    private const STAFF = ['manager', 'ignite_course_developer', 'ignite_manas_course_developer_viewer'];

    /** How long people can vote. */
    private const DAYS = 14;

    /** Whether the upgrade that adds the tables has run. */
    public static function installed(): bool {
        return (bool)get_config('local_ignite', 'matchvotes');
    }

    /** The last minute of voting: 11:59 PM in Campfire time, two weeks after the day the vote opened. */
    public static function deadline(int $opened): int {
        return (new \DateTimeImmutable('@' . $opened))->setTimezone(new \DateTimeZone(campfire::TIMEZONE))
            ->modify('+' . self::DAYS . ' days')->setTime(23, 59)->getTimestamp();
    }

    /** When the vote on a Match closes, or 0 before it opens. It opens at the Match's deadline, or when the first entry goes up after that. */
    public static function closes(\stdClass $match, int $cmid): int {
        global $DB;
        $first = self::installed() ? (int)$DB->get_field_sql('SELECT MIN(timecreated) FROM {local_ignite_ballot} WHERE cmid = ?', [$cmid]) : 0;
        return $first ? self::deadline(max($first, (int)($match->duedate ?: $match->cutoffdate))) : 0;
    }

    /** Where an ended Match is: '' with no vote to hold or a winner already, 'soon' until staff put entries up, 'vote', and 'count' once voting has closed. */
    public static function stage(\stdClass $match, int $cmid): string {
        global $DB;
        $closes = (int)($match->duedate ?: $match->cutoffdate);
        if (!self::installed() || !$closes || $closes > time() ||
                $DB->record_exists('local_ignite_winner', ['cmid' => $cmid, 'place' => 1])) {
            return '';
        }
        if (($last = self::closes($match, $cmid)) && $last <= time()) {
            return 'count';
        }
        return self::entries($cmid) ? 'vote' : ($DB->record_exists('assign_submission',
            ['assignment' => $match->id, 'latest' => 1, 'status' => 'submitted']) ? 'soon' : '');
    }

    /** The entries up for vote, in the order they went up. One whose media permission is no longer a yes is left out. */
    public static function entries(int $cmid): array {
        global $DB;
        return array_filter($DB->get_records_sql('SELECT b.id, b.userid FROM {local_ignite_ballot} b
            JOIN {user} u ON u.id = b.userid AND u.deleted = 0 WHERE b.cmid = ? ORDER BY b.id', [$cmid]),
            static fn(\stdClass $row): bool => hall::shared((int)$row->userid));
    }

    /** The entry someone voted for in a Match, or 0. */
    public static function choice(int $cmid, int $userid): int {
        global $DB;
        return (int)$DB->get_field('local_ignite_vote', 'ballotid', ['cmid' => $cmid, 'userid' => $userid]);
    }

    /** Put an entry up for vote, with small copies of its pictures and a copy of its words. */
    public static function put_up(\stdClass $cm, int $submissionid): void {
        global $DB;
        $entry = hall::entry($cm, $submissionid);
        $pictures = array_values(array_filter(array_map(static fn(\stored_file $file): ?string => hall::small($file->get_content()),
            hall::works(\context_module::instance($cm->id), $submissionid))));
        $words = hall::caption($submissionid);
        if ((!$pictures && $words === '') || !hall::shared((int)$entry->userid)) {
            throw new \invalid_parameter_exception('This entry cannot be shown to students');
        }
        access::locked('hall', static function() use ($DB, $cm, $entry, $pictures, $words) {
            if ($DB->record_exists('local_ignite_ballot', ['submissionid' => $entry->id])) {
                return;
            }
            $id = $DB->insert_record('local_ignite_ballot', (object)['cmid' => $cm->id, 'submissionid' => $entry->id,
                'userid' => $entry->userid, 'timecreated' => time()]);
            foreach ($pictures as $index => $picture) {
                hall::keep('ballot', $id, $index + 1 . '.jpg', $picture);
            }
            if ($words !== '') {
                hall::keep('ballot', $id, hall::WORDS, $words);
            }
        });
    }

    /** Take entries down again, with their pictures and the votes they had. */
    public static function take_down(array $which): void {
        global $DB;
        if (!self::installed()) {
            return;
        }
        foreach ($DB->get_records('local_ignite_ballot', $which, '', 'id') as $row) {
            get_file_storage()->delete_area_files(\context_system::instance()->id, 'local_ignite', 'ballot', $row->id);
            $DB->delete_records('local_ignite_vote', ['ballotid' => $row->id]);
            $DB->delete_records('local_ignite_ballot', ['id' => $row->id]);
        }
    }

    /** Whether someone has an entry up for vote or has voted. */
    public static function has(int $userid): bool {
        global $DB;
        return self::installed() && ($DB->record_exists('local_ignite_ballot', ['userid' => $userid]) ||
            $DB->record_exists('local_ignite_vote', ['userid' => $userid]));
    }

    /** Everything of someone whose account is erased: their entries with the votes for them, and their own votes. */
    public static function erase(int $userid): void {
        global $DB;
        if (self::installed()) {
            self::take_down(['userid' => $userid]);
            $DB->delete_records('local_ignite_vote', ['userid' => $userid]);
        }
    }

    /**
     * One vote each, for someone else's entry, and it stays as it is. False for someone who has voted already.
     * Someone whose entry of choice is no longer there may vote again.
     */
    public static function cast(\stdClass $match, int $cmid, int $ballotid, int $userid): bool {
        global $DB;
        $entry = self::stage($match, $cmid) === 'vote' ? self::entries($cmid)[$ballotid] ?? null : null;
        if (!$entry || (int)$entry->userid === $userid) {
            throw new \moodle_exception('ballot_closed', 'local_ignite');
        }
        return access::locked('user:' . $userid, static function() use ($DB, $cmid, $ballotid, $userid): bool {
            if (isset(self::entries($cmid)[self::choice($cmid, $userid)])) {
                return false;
            }
            $vote = ['ballotid' => $ballotid, 'staff' => (int)self::staff($userid), 'timemodified' => time()];
            $id = $DB->get_field('local_ignite_vote', 'id', ['cmid' => $cmid, 'userid' => $userid]);
            $id ? $DB->update_record('local_ignite_vote', (object)(['id' => $id] + $vote)) :
                $DB->insert_record('local_ignite_vote', (object)(['cmid' => $cmid, 'userid' => $userid] + $vote));
            return true;
        });
    }

    private static function staff(int $userid): bool {
        global $DB;
        [$in, $roles] = $DB->get_in_or_equal(self::STAFF);
        return is_siteadmin($userid) || $DB->record_exists_sql("SELECT 1 FROM {role_assignments} a JOIN {role} r ON r.id = a.roleid
            WHERE a.userid = ? AND a.contextid = ? AND r.shortname $in", [$userid, \context_system::instance()->id, ...$roles]);
    }

    /** What staff count: for each entry up for vote, by its number in the Match, its votes and its score out of 100. */
    public static function tally(int $cmid): array {
        global $DB;
        $votes = [];
        foreach ($DB->get_records_sql('SELECT b.submissionid, COUNT(v.id) AS votes, COALESCE(SUM(v.staff), 0) AS staff
                FROM {local_ignite_ballot} b LEFT JOIN {local_ignite_vote} v ON v.ballotid = b.id
                WHERE b.cmid = ? GROUP BY b.submissionid', [$cmid]) as $id => $row) {
            $votes[$id] = ['students' => $row->votes - $row->staff, 'staff' => (int)$row->staff];
        }
        return self::score($votes);
    }

    /** An entry's score is its share of the students' votes and its share of the staff's, half each. Until both have voted it is the one there is. */
    public static function score(array $votes): array {
        $totals = array_filter(['students' => array_sum(array_column($votes, 'students')), 'staff' => array_sum(array_column($votes, 'staff'))]);
        foreach ($votes as $id => $entry) {
            $shares = array_map(static fn(string $side): float => $entry[$side] / $totals[$side], array_keys($totals));
            $votes[$id]['score'] = $shares ? (int)round(100 * array_sum($shares) / count($shares)) : 0;
        }
        return $votes;
    }

    /** The page people vote on: the entries by number, with no names. */
    public static function data(int $cmid, string $title, int $userid): array {
        $choice = self::choice($cmid, $userid);
        $rows = self::entries($cmid);
        $entries = [];
        foreach (array_values($rows) as $index => $row) {
            $files = array_filter(get_file_storage()->get_area_files(\context_system::instance()->id, 'local_ignite', 'ballot', $row->id, 'filename', false),
                static fn(\stored_file $file): bool => $file->get_filename() !== hall::WORDS);
            $entries[] = self::card((int)$row->id, $index + 1, array_values(array_map(static fn(\stored_file $file): string =>
                \moodle_url::make_pluginfile_url($file->get_contextid(), 'local_ignite', 'ballot', (int)$row->id, '/',
                    $file->get_filename())->out(false), $files)), (int)$row->id === $choice, (int)$row->userid === $userid, isset($rows[$choice]),
                hall::kept('ballot', (int)$row->id));
        }
        return ['title' => get_string('ballot_title', 'local_ignite', $title), 'lead' => get_string('ballot_lead', 'local_ignite'),
            // The script puts the entry's name in place of the #.
            'sure' => get_string('ballot_suretext', 'local_ignite', '#'),
            'entries' => $entries];
    }

    public static function card(int $id, int $number, array $pictures, bool $chosen, bool $own, bool $voted, string $words = ''): array {
        $name = get_string('ballot_entry', 'local_ignite', $number);
        return ['id' => $id, 'name' => $name, 'pictures' => array_map(static fn(string $url): array => ['picture' => $url], $pictures), 'words' => $words,
            'chosen' => $chosen, 'tag' => $chosen || $own ? get_string($own ? 'ballot_own' : 'ballot_chosen', 'local_ignite') : '',
            'canvote' => !$voted && !$own, 'label' => get_string('ballot_votefor', 'local_ignite', $name)];
    }

    /** A picture on that page, for someone who may see the Match, while the vote is on. */
    public static function allowed(int $id, string $name): ?\stored_file {
        global $DB;
        $cmid = self::installed() ? (int)$DB->get_field('local_ignite_ballot', 'cmid', ['id' => $id]) : 0;
        $cm = $cmid ? get_fast_modinfo(SITEID)->get_cms()[$cmid] ?? null : null;
        if (!$cm || !$cm->visible || !$cm->uservisible || !isset(self::entries($cmid)[$id]) ||
                self::stage($DB->get_record('assign', ['id' => $cm->instance], '*', MUST_EXIST), $cmid) !== 'vote') {
            return null;
        }
        return get_file_storage()->get_file(\context_system::instance()->id, 'local_ignite', 'ballot', $id, '/', $name) ?: null;
    }
}