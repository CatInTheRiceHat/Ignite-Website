<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The Hall of Flames, on the Matches page: each Match's winner, the Torchbearer, with a picture of the entry that won.
 * Staff pick the winner from the entries. A winner is shown by first name, and only while their media permission is a yes.
 */
final class hall {
    /** The longest side of a picture on the wall, and the largest one opened to make it, in pixels. */
    private const SIDE = 1200;
    private const LARGEST = 50000000;

    /** Whether the upgrade that adds the winners' table has run. */
    public static function installed(): bool {
        return (bool)get_config('local_ignite', 'hallwinners');
    }

    /** The wall, newest winner first. */
    public static function wall(): array {
        global $DB, $OUTPUT;
        $winners = [];
        $rows = self::installed() ? $DB->get_records_sql('SELECT w.id, w.cmid, w.userid, w.title, w.timecreated, u.firstname
            FROM {local_ignite_winner} w JOIN {user} u ON u.id = w.userid AND u.deleted = 0
            ORDER BY w.timecreated DESC, w.id DESC') : [];
        $matches = $rows ? get_fast_modinfo(SITEID)->get_cms() : [];
        foreach ($rows as $row) {
            $shared = self::shared((int)$row->userid);
            // The Match's name leads to it, for those who may open it: it can be for other grades, or gone.
            $cm = $matches[$row->cmid] ?? null;
            $file = $shared ? self::picture((int)$row->id) : null;
            $winners[] = self::card($row, $shared, $file ? \moodle_url::make_pluginfile_url($file->get_contextid(), 'local_ignite',
                'winner', (int)$row->id, '/', $file->get_filename())->out(false) : '',
                $cm && $cm->visible && $cm->uservisible ? $cm->url->out(false) : '');
        }
        return ['halltitle' => get_string('hall_title', 'local_ignite'), 'halllead' => $winners ? get_string('hall_lead', 'local_ignite') : '',
            'tag' => get_string('hall_tag', 'local_ignite'), 'sol' => $OUTPUT->image_url('sol', 'local_ignite')->out(false),
            'winners' => $winners, 'nobody' => $winners ? '' : get_string('hall_empty', 'local_ignite')];
    }

    /** One winner as the wall shows them. Without the permission there is no name and no picture. */
    public static function card(\stdClass $row, bool $shared, string $picture, string $url): array {
        $name = $shared ? $row->firstname : get_string('hall_secret', 'local_ignite');
        return ['name' => $name, 'match' => $row->title, 'url' => $url, 'month' => userdate($row->timecreated, '%B %Y'),
            'picture' => $shared ? $picture : '',
            'alt' => get_string('hall_alt', 'local_ignite', (object)['name' => $name, 'title' => $row->title])];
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
        return self::installed() ? $DB->get_records_menu('local_ignite_winner', null, '', 'cmid, id') : [];
    }

    /** What staff choose from: every entry sent in for a Match. */
    public static function entries(\stdClass $cm): array {
        global $DB;
        $context = \context_module::instance($cm->id);
        $winner = $DB->get_field('local_ignite_winner', 'userid', ['cmid' => $cm->id]);
        $entries = [];
        foreach ($DB->get_records_sql("SELECT s.id, s.userid, u.firstname, u.lastname FROM {assign_submission} s
                JOIN {user} u ON u.id = s.userid AND u.deleted = 0
                WHERE s.assignment = ? AND s.latest = 1 AND s.status = 'submitted' ORDER BY s.timemodified, s.id", [$cm->instance]) as $row) {
            $file = self::work($context, (int)$row->id);
            $notes = [];
            if (!self::shared((int)$row->userid)) {
                $notes[] = ['note' => get_string('hall_noshare', 'local_ignite')];
            } else if (!$file) {
                $notes[] = ['note' => get_string('hall_nopicture', 'local_ignite')];
            }
            $entries[] = ['id' => (int)$row->id, 'name' => $row->firstname . ' ' . $row->lastname, 'notes' => $notes,
                'winner' => (int)$winner === (int)$row->userid,
                'image' => $file ? \moodle_url::make_pluginfile_url($context->id, 'assignsubmission_file', 'submission_files',
                    (int)$row->id, $file->get_filepath(), $file->get_filename())->out(false) : '',
                'open' => (new \moodle_url('/mod/assign/view.php', ['id' => $cm->id, 'action' => 'grader',
                    'userid' => $row->userid]))->out(false)];
        }
        return $entries;
    }

    /** Put an entry on the wall as its Match's winner, in place of any winner it had. */
    public static function crown(\stdClass $cm, int $submissionid): void {
        global $DB;
        $entry = $DB->get_record('assign_submission', ['id' => $submissionid, 'assignment' => $cm->instance, 'latest' => 1,
            'status' => 'submitted'], 'id, userid', MUST_EXIST);
        $file = self::work(\context_module::instance($cm->id), (int)$entry->id);
        $picture = $file ? self::small($file->get_content()) : null;
        access::locked('hall', static function() use ($DB, $cm, $entry, $picture) {
            self::clear(['cmid' => $cm->id]);
            $id = $DB->insert_record('local_ignite_winner', (object)['cmid' => $cm->id, 'userid' => $entry->userid,
                'title' => \core_text::substr(html_entity_decode(strip_tags(format_string($cm->name)), ENT_QUOTES), 0, 255),
                'timecreated' => time()]);
            if ($picture !== null) {
                get_file_storage()->create_file_from_string(['contextid' => \context_system::instance()->id, 'component' => 'local_ignite',
                    'filearea' => 'winner', 'itemid' => $id, 'filepath' => '/', 'filename' => 'winner.jpg'], $picture);
            }
        });
    }

    /** Take winners off the wall, with their pictures: one Match's, or everything of someone whose account is erased. */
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

    /** The first picture among the files of an entry, or null. */
    private static function work(\context_module $context, int $submissionid): ?\stored_file {
        foreach (get_file_storage()->get_area_files($context->id, 'assignsubmission_file', 'submission_files', $submissionid,
                'filepath, filename', false) as $file) {
            if ($file->is_valid_image()) {
                return $file;
            }
        }
        return null;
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
