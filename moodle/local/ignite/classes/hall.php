<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The Hall of Flame, on the Matches page: each Match's top three, the first of them the Torchbearer, with pictures of their entries.
 * Staff pick the top three from the entries. They get Embers by place and go up on the wall, with gold, silver and bronze borders, and
 * everyone else who entered gets a few Embers too. A winner is shown by first name and clan, and only while their media permission is a yes.
 */
final class hall {
    /** What a Match with no amounts of its own is worth, in Embers: to each of its places, and to everyone who entered and did not place. */
    public const PRIZES = [1 => 250, 2 => 150, 3 => 100];
    public const ENTRY = 50;
    /** The file the words of an entry are kept in, beside the copies of its pictures. */
    public const WORDS = 'words.txt';
    /** The longest side of a picture on the wall, and the largest one opened to make it, in pixels. */
    private const SIDE = 1200;
    private const LARGEST = 50000000;

    /** Whether the upgrade that adds the winners' table has run. */
    public static function installed(): bool {
        return (bool)get_config('local_ignite', 'hallwinners');
    }

    /** What one Match is worth, in Embers: to each of its places, and at 0 to everyone else who entered. */
    public static function prizes(int $cmid): array {
        return (json_decode((string)get_config('local_ignite', 'matchprizes'), true)[$cmid] ?? []) + self::PRIZES + [0 => self::ENTRY];
    }

    /** Give a Match amounts of its own. They stay when the Match is deleted, since its winners keep their Embers. */
    public static function set_prizes(int $cmid, array $amounts): void {
        access::locked('hall', static function() use ($cmid, $amounts) {
            $all = json_decode((string)get_config('local_ignite', 'matchprizes'), true) ?: [];
            $all[$cmid] = array_map('intval', $amounts);
            set_config('matchprizes', json_encode($all, JSON_FORCE_OBJECT), 'local_ignite');
        });
    }

    /** The wall: the newest Match first, and its places in order. A Match keeps its spot when one of its places is picked again. */
    public static function wall(): array {
        global $DB, $OUTPUT;
        $events = [];
        $rows = self::installed() ? $DB->get_records_sql('SELECT w.id, w.cmid, w.userid, w.place, w.title, m.picked AS timecreated, u.firstname, t.houseid
            FROM {local_ignite_winner} w JOIN {user} u ON u.id = w.userid AND u.deleted = 0
            LEFT JOIN {local_ignite_member} t ON t.userid = w.userid
            JOIN (SELECT cmid, MIN(timecreated) AS picked FROM {local_ignite_winner} GROUP BY cmid) m ON m.cmid = w.cmid
            ORDER BY m.picked DESC, w.cmid DESC, w.place') : [];
        $matches = $rows ? get_fast_modinfo(SITEID)->get_cms() : [];
        $clans = access::enabled('houses') ? array_flip(campfire::ids()) : [];
        foreach ($rows as $row) {
            $shared = self::shared((int)$row->userid);
            // The Match's name leads to it, for those who may open it: it can be for other grades, or gone.
            $cm = $matches[$row->cmid] ?? null;
            $file = $shared ? self::picture((int)$row->id) : null;
            $events[$row->cmid] ??= ['match' => $row->title, 'month' => userdate($row->timecreated, '%B %Y'),
                'url' => $cm && $cm->visible && $cm->uservisible ? $cm->url->out(false) : '', 'winners' => []];
            $events[$row->cmid]['winners'][] = self::card($row, $shared, $file ? \moodle_url::make_pluginfile_url($file->get_contextid(), 'local_ignite',
                'winner', (int)$row->id, '/', $file->get_filename())->out(false) : '',
                $clans[(int)$row->houseid] ?? '', $shared ? self::kept('winner', (int)$row->id) : '');
        }
        return ['halltitle' => get_string('hall_title', 'local_ignite'), 'halllead' => $events ? get_string('hall_lead', 'local_ignite') : '',
            'sol' => $OUTPUT->image_url('sol', 'local_ignite')->out(false),
            'ember' => $OUTPUT->image_url('ember', 'local_ignite')->out(false),
            'events' => array_values($events), 'nobody' => $events ? '' : get_string('hall_empty', 'local_ignite')];
    }

    /** One winner as the wall shows them. Without the permission there is no name, no picture, and no clan, which could give a member of a small one away. */
    public static function card(\stdClass $row, bool $shared, string $picture, string $clan = '', string $words = ''): array {
        global $OUTPUT;
        $clan = $shared ? $clan : '';
        $place = (int)$row->place;
        $name = $shared ? $row->firstname : get_string($place === 1 ? 'hall_secret' : 'hall_secret_place', 'local_ignite');
        return ['name' => $name, 'place' => $place, 'tag' => self::tag($place),
            'picture' => $shared ? $picture : '', 'words' => $shared ? $words : '', 'clan' => campfire::TEAMS[$clan] ?? '',
            'crest' => $clan ? $OUTPUT->image_url('campfire/' . $clan . '-medal', 'local_ignite')->out(false) : '',
            'alt' => get_string('hall_alt', 'local_ignite', (object)['name' => $name, 'title' => $row->title])];
    }

    /** What a place is called: first place is the Torchbearer. */
    private static function tag(int $place): string {
        return get_string($place === 1 ? 'hall_tag' : 'hall_place' . $place, 'local_ignite');
    }

    /**
     * Whether this person's work and first name may be shown: only a clear yes to the sign-up page's media question counts.
     * It is asked again each time, so changing the answer to no takes them off the wall.
     */
    public static function shared(int $userid): bool {
        global $DB;
        $answer = $DB->get_field_sql('SELECT d.data FROM {user_info_data} d JOIN {user_info_field} f ON f.id = d.fieldid
            WHERE f.shortname = ? AND d.userid = ?', ['mediapermission', $userid]);
        return stripos(trim((string)$answer), 'yes') === 0;
    }

    /** The Matches that have a winner: activity id => winner id. */
    public static function crowned(): array {
        global $DB;
        return self::installed() ? $DB->get_records_menu('local_ignite_winner', ['place' => 1], '', 'cmid, id') : [];
    }

    /** One entry sent in for a Match. */
    public static function entry(\stdClass $cm, int $submissionid): \stdClass {
        global $DB;
        return $DB->get_record('assign_submission', ['id' => $submissionid, 'assignment' => $cm->instance, 'latest' => 1,
            'status' => 'submitted'], 'id, userid', MUST_EXIST);
    }

    /**
     * The Embers someone has from Matches: the prize of every place they have, and the smaller one of every Match they entered
     * without placing, which is known once its winners are picked. An entry sent in after that has no part in it.
     */
    public static function embers(int $userid): int {
        global $DB;
        if (!self::installed()) {
            return 0;
        }
        $embers = 0;
        foreach ($DB->get_records('local_ignite_winner', ['userid' => $userid], '', 'id, cmid, place') as $row) {
            $embers += self::prizes((int)$row->cmid)[(int)$row->place];
        }
        $entered = $DB->get_fieldset_sql("SELECT DISTINCT cm.id FROM {assign_submission} s
            JOIN {course_modules} cm ON cm.instance = s.assignment
            JOIN {modules} m ON m.id = cm.module AND m.name = 'assign'
            WHERE s.userid = ? AND s.latest = 1 AND s.status = 'submitted'
                AND EXISTS (SELECT 1 FROM {local_ignite_winner} w WHERE w.cmid = cm.id AND w.timecreated >= s.timemodified)
                AND NOT EXISTS (SELECT 1 FROM {local_ignite_winner} p WHERE p.cmid = cm.id AND p.userid = s.userid)", [$userid]);
        foreach ($entered as $cmid) {
            $embers += self::prizes((int)$cmid)[0];
        }
        return $embers;
    }

    /** What staff choose from: every entry sent in for a Match, the best scores first once there are votes. */
    public static function entries(\stdClass $cm): array {
        global $DB;
        $context = \context_module::instance($cm->id);
        $placed = $DB->get_records_menu('local_ignite_winner', ['cmid' => $cm->id], '', 'userid, place');
        $votes = ballot::installed() ? ballot::tally((int)$cm->id) : [];
        // The vote ends by itself after its two weeks, or when first place is given.
        $closes = ballot::closes($DB->get_record('assign', ['id' => $cm->instance], '*', MUST_EXIST), (int)$cm->id);
        $voting = ballot::installed() && !in_array(1, array_map('intval', $placed), true) && (!$closes || $closes > time());
        $entries = [];
        foreach ($DB->get_records_sql("SELECT s.id, s.userid, u.firstname, u.lastname FROM {assign_submission} s
                JOIN {user} u ON u.id = s.userid AND u.deleted = 0
                WHERE s.assignment = ? AND s.latest = 1 AND s.status = 'submitted' ORDER BY s.timemodified, s.id", [$cm->instance]) as $row) {
            $file = self::works($context, (int)$row->id)[0] ?? null;
            $words = self::caption((int)$row->id);
            $shared = self::shared((int)$row->userid);
            $vote = $votes[$row->id] ?? null;
            $notes = [];
            if (!$shared) {
                $notes[] = ['note' => get_string('hall_noshare', 'local_ignite')];
            } else if (!$file && $words === '') {
                $notes[] = ['note' => get_string('hall_nopicture', 'local_ignite')];
            }
            $entries[] = ['id' => (int)$row->id, 'name' => $row->firstname . ' ' . $row->lastname, 'notes' => $notes,
                'votes' => $vote ? get_string('ballot_count', 'local_ignite', (object)$vote) : '', 'score' => $vote['score'] ?? -1,
                'putup' => $voting && !$vote && $shared && ($file || $words !== ''), 'words' => $words, 'takedown' => $voting && $vote,
                'image' => $file ? \moodle_url::make_pluginfile_url($context->id, 'assignsubmission_file', 'submission_files',
                    (int)$row->id, $file->get_filepath(), $file->get_filename())->out(false) : '',
                'open' => (new \moodle_url('/mod/assign/view.php', ['id' => $cm->id, 'action' => 'grader',
                    'userid' => $row->userid]))->out(false)] + self::standing((int)($placed[$row->userid] ?? 0), $placed);
        }
        usort($entries, static fn(array $a, array $b): int => $b['score'] <=> $a['score']);
        return $entries;
    }

    /** Where one entry stands: the place it has, or the places still open to it. */
    public static function standing(int $place, array $taken): array {
        $open = $place ? [] : array_values(array_diff(array_keys(self::PRIZES), array_map('intval', $taken)));
        return ['place' => $place, 'tag' => $place ? self::tag($place) : '', 'canplace' => (bool)$open,
            'places' => array_map(static fn(int $number): array => ['number' => $number, 'short' => get_string('hall_short' . $number, 'local_ignite'),
                'label' => get_string('hall_place' . $number, 'local_ignite')], $open)];
    }

    /** Give an entry a place in its Match, instead of whoever had that place, and put it up on the wall. */
    public static function crown(\stdClass $cm, int $submissionid, int $place): void {
        global $DB;
        if (!isset(self::PRIZES[$place])) {
            throw new \invalid_parameter_exception('There is no such place');
        }
        $entry = self::entry($cm, $submissionid);
        $file = self::works(\context_module::instance($cm->id), $submissionid)[0] ?? null;
        $picture = $file ? self::small($file->get_content()) : null;
        $words = self::caption($submissionid);
        access::locked('hall', static function() use ($DB, $cm, $entry, $place, $picture, $words) {
            // One person to a place, and one place to a person.
            self::clear(['cmid' => $cm->id, 'place' => $place]);
            self::clear(['cmid' => $cm->id, 'userid' => $entry->userid]);
            $id = $DB->insert_record('local_ignite_winner', (object)['cmid' => $cm->id, 'userid' => $entry->userid, 'place' => $place,
                'title' => \core_text::substr(html_entity_decode(strip_tags(format_string($cm->name)), ENT_QUOTES), 0, 255),
                'timecreated' => time()]);
            if ($picture !== null) {
                self::keep('winner', $id, 'winner.jpg', $picture);
            }
            if ($words !== '') {
                self::keep('winner', $id, self::WORDS, $words);
            }
        });
    }

    /** Keep a copy of part of an entry, for the wall or the vote: one of its pictures, or its words. */
    public static function keep(string $area, int $id, string $name, string $content): void {
        get_file_storage()->create_file_from_string(['contextid' => \context_system::instance()->id, 'component' => 'local_ignite',
            'filearea' => $area, 'itemid' => $id, 'filepath' => '/', 'filename' => $name], $content);
    }

    /** The words kept that way, or nothing for an entry that is only a picture. */
    public static function kept(string $area, int $id): string {
        $file = get_file_storage()->get_file(\context_system::instance()->id, 'local_ignite', $area, $id, '/', self::WORDS);
        return $file ? $file->get_content() : '';
    }

    /** What someone typed as their entry, such as a caption, as plain text. */
    public static function caption(int $submissionid): string {
        global $DB;
        $typed = $DB->get_record('assignsubmission_onlinetext', ['submission' => $submissionid], 'id, onlinetext, onlineformat');
        return $typed ? torchboard::plain(format_text($typed->onlinetext, $typed->onlineformat,
            ['context' => \context_system::instance(), 'filter' => false])) : '';
    }

    /** Take places back, with the pictures on the wall: one place in a Match, or everything of someone whose account is erased. */
    public static function clear(array $which): void {
        global $DB;
        if (!self::installed()) {
            return;
        }
        foreach ($DB->get_records('local_ignite_winner', $which, '', 'id') as $row) {
            get_file_storage()->delete_area_files(\context_system::instance()->id, 'local_ignite', 'winner', $row->id);
            $DB->delete_records('local_ignite_winner', ['id' => $row->id]);
        }
    }

    /** A winner's picture, for whoever may see the wall, or null. */
    public static function picture(int $id): ?\stored_file {
        return get_file_storage()->get_file(\context_system::instance()->id, 'local_ignite', 'winner', $id, '/', 'winner.jpg') ?: null;
    }

    /** The same, for the picture's own address: nothing once the permission is gone. */
    public static function allowed(int $id): ?\stored_file {
        global $DB;
        $userid = self::installed() ? $DB->get_field('local_ignite_winner', 'userid', ['id' => $id]) : false;
        return $userid && self::shared((int)$userid) ? self::picture($id) : null;
    }

    /** The pictures among the files of an entry. */
    public static function works(\context_module $context, int $submissionid): array {
        return array_values(array_filter(get_file_storage()->get_area_files($context->id, 'assignsubmission_file', 'submission_files',
            $submissionid, 'filepath, filename', false), static fn(\stored_file $file): bool => $file->is_valid_image()));
    }

    /**
     * A copy of a picture for the wall: the right way up, no larger than it needs to be, and with nothing in it but the
     * picture. A phone writes where and when a photo was taken into its file, and that must not reach other students.
     */
    public static function small(string $content): ?string {
        $size = @getimagesizefromstring($content);
        if (!$size || $size[0] * $size[1] > self::LARGEST) {
            return null;
        }
        raise_memory_limit(MEMORY_HUGE);
        if (!($image = @imagecreatefromstring($content))) {
            return null;
        }
        if ($size['mime'] === 'image/jpeg' && function_exists('exif_read_data')) {
            $details = @exif_read_data('data://image/jpeg;base64,' . base64_encode($content));
            $turn = [3 => 180, 6 => -90, 8 => 90][(int)($details['Orientation'] ?? 0)] ?? 0;
            $image = $turn ? imagerotate($image, $turn, 0) : $image;
        }
        [$width, $height] = [imagesx($image), imagesy($image)];
        $scale = min(1, self::SIDE / max($width, $height));
        [$across, $down] = [max(1, (int)round($width * $scale)), max(1, (int)round($height * $scale))];
        $copy = imagecreatetruecolor($across, $down);
        imagefill($copy, 0, 0, imagecolorallocate($copy, 255, 255, 255));
        imagecopyresampled($copy, $image, 0, 0, 0, 0, $across, $down, $width, $height);
        ob_start();
        imagejpeg($copy, null, 88);
        return ob_get_clean() ?: null;
    }
}