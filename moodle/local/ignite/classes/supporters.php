<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The names on the website's Wall of Supporters. A name is there only because a donor ticked the box and typed that name for it,
 * never because of who paid. The website is given the names and their tiers, and nothing else.
 */
final class supporters {
    /** The longest and the shortest name the wall takes. */
    private const LONGEST = 60;
    private const SHORTEST = 2;
    /** The tiers of the website's Donate page, and the donation in cents each one starts at. */
    private const TIERS = ['Nova' => 10000, 'Cobalt' => 5000, 'Solaris' => 2500, 'Flare' => 1000, 'Ember' => 0];
    /** A name with one of these in it waits for staff. The first ones count anywhere in a name, the others only as a word of their own. */
    private const ANYWHERE = ['fuck', 'bullshit', 'cunt', 'nigger', 'nigga', 'faggot', 'bitch', 'whore', 'pornhub', 'hitler', 'rapist', 'pussy', 'asshole'];
    private const ALONE = ['shit', 'shitty', 'ass', 'fag', 'dick', 'cock', 'penis', 'vagina', 'sex', 'sexy', 'tits', 'boobs', 'slut', 'rape', 'porn', 'nazi',
        'nazis', 'kkk', 'isis', 'cum', 'anal', 'kill', 'kys', 'suicide', 'murder', 'anonymous', 'test', 'none', 'na', 'no', 'yes', 'null'];

    /** Take in what a donor answered. A name is looked at once: later news about the same donation does not bring it back. */
    public static function add(int $giftid, ?bool $wants, string $typed): void {
        global $DB;
        $name = self::tidy($typed);
        if ($wants === false || $name === '' || $DB->record_exists('local_ignite_supporter', ['giftid' => $giftid])) {
            return;
        }
        $key = self::key($name);
        // A name staff took down stays down with the next donation, and nobody is asked again.
        $state = $DB->record_exists('local_ignite_supporter', ['namekey' => $key, 'state' => 'hidden']) ? 'hidden' :
            ($wants === true && self::fine($name) ? 'shown' : 'waiting');
        $now = time();
        $DB->insert_record('local_ignite_supporter', (object)['giftid' => $giftid, 'name' => $name, 'namekey' => $key,
            'state' => $state, 'timecreated' => $now, 'timemodified' => $now]);
    }

    /** What was typed, as one line of plain text: no tags, no invisible characters, no more than the table can hold. */
    public static function tidy(string $typed): string {
        $text = fix_utf8($typed);
        $text = \Normalizer::normalize($text, \Normalizer::FORM_C) ?: '';
        $text = preg_replace('/[\p{Cf}\p{Co}\p{Cn}]+/u', '', strip_tags($text));
        return \core_text::substr(trim(preg_replace('/[\s\p{Cc}\p{Z}]+/u', ' ', $text)), 0, 100);
    }

    /** Whether a name can go up by itself: it reads as a name, and holds no address, number to call or word that has no place there. */
    public static function fine(string $name): bool {
        $length = \core_text::strlen($name);
        if ($length < self::SHORTEST || $length > self::LONGEST || !preg_match('/^[\p{L}\p{M}\p{N} .,\'’&()\-]+$/u', $name) ||
                preg_match_all('/\p{L}/u', $name) < 2 || preg_match('/(\p{N}\D*){5}|\bwww\b|\.\p{L}{2,}/u', $name) || preg_match('/(.)\1{3}/u', $name)) {
            return false;
        }
        $plain = strtr(\core_text::strtolower($name), ['0' => 'o', '1' => 'i', '3' => 'e', '4' => 'a', '5' => 's', '7' => 't']);
        $words = preg_split('/[^\p{L}\p{M}]+/u', $plain, -1, PREG_SPLIT_NO_EMPTY);
        $joined = implode('', $words);
        foreach (self::ANYWHERE as $word) {
            if (str_contains($joined, $word)) {
                return false;
            }
        }
        return !array_intersect(self::ALONE, [...$words, $joined]);
    }

    /** Two names that differ only in capitals, spaces or dots are the same name. */
    private static function key(string $name): string {
        return \core_text::substr(preg_replace('/[^\p{L}\p{M}\p{N}]+/u', '', \core_text::strtolower($name)) ?: $name, 0, 100);
    }

    /** The tier of a donation. A donation below the first amount is an Ember one too. */
    public static function tier(int $cents): string {
        foreach (self::TIERS as $tier => $from) {
            if ($cents >= $from) {
                return $tier;
            }
        }
        return 'Ember';
    }

    /** The names on the wall by tier, the newest first. Each name is there once, in the tier of its largest donation. */
    public static function wall(): array {
        global $DB;
        $wall = array_fill_keys(array_reverse(array_keys(self::TIERS)), []);
        if (!gifts::on()) {
            return $wall;
        }
        $names = $largest = [];
        foreach ($DB->get_records_sql('SELECT s.id, s.name, s.namekey, g.cents FROM {local_ignite_supporter} s
                JOIN {local_ignite_gift} g ON g.id = s.giftid WHERE s.state = :state ORDER BY s.id DESC', ['state' => 'shown']) as $row) {
            $names[$row->namekey] ??= $row->name;
            $largest[$row->namekey] = max($largest[$row->namekey] ?? 0, (int)$row->cents);
        }
        foreach ($names as $key => $name) {
            $wall[self::tier($largest[$key])][] = $name;
        }
        return $wall;
    }

    /** A refunded donation takes its name off the wall. */
    public static function refunded(int $giftid): void {
        global $DB;
        $DB->delete_records('local_ignite_supporter', ['giftid' => $giftid]);
    }

    /** Staff: put a name up, or take it down everywhere it stands. */
    public static function decide(int $id, bool $show): void {
        global $DB;
        access::administrator();
        require_sesskey();
        $key = $DB->get_field('local_ignite_supporter', 'namekey', ['id' => $id], MUST_EXIST);
        $DB->set_field('local_ignite_supporter', 'timemodified', time(), ['namekey' => $key]);
        $DB->set_field('local_ignite_supporter', 'state', $show ? 'shown' : 'hidden', ['namekey' => $key]);
    }

    /** Staff: every name once, the ones that wait first. */
    public static function desk(): array {
        global $DB;
        $names = [];
        foreach (gifts::installed() ? $DB->get_records('local_ignite_supporter', [], 'id DESC') : [] as $row) {
            $names[$row->namekey] ??= ['id' => (int)$row->id, 'name' => $row->name, 'state' => $row->state,
                'label' => get_string('gift_desk_name_' . $row->state, 'local_ignite'), 'canshow' => $row->state !== 'shown', 'canhide' => $row->state !== 'hidden'];
        }
        usort($names, static fn(array $a, array $b): int => ($b['state'] === 'waiting') <=> ($a['state'] === 'waiting'));
        return ['names' => $names, 'hasnames' => (bool)$names];
    }
}
