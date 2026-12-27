<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * Makes a Match, and changes one, from the short form. A Match is an Assignment on the site's front page. The form asks only for what
 * differs from one Match to the next, and the rest of the Assignment's settings are filled in here.
 */
final class matchmaker {
    /** The sizes to choose from, in Embers: 1st, 2nd and 3rd place, and at 0 everyone else who enters. */
    public const SIZES = ['big' => hall::PRIZES + [0 => hall::ENTRY], 'quick' => [1 => 100, 2 => 75, 3 => 50, 0 => 10]];
    /** What people can send in. */
    public const ANSWERS = ['picture', 'words', 'both'];
    /** The picture files people can choose, on the form and in an entry, and the largest one. */
    public const PICTURES = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    public const LARGEST = 20971520;

    /** What the form starts with: a new Match's usual answers, or those of the Match being changed. */
    public static function read(?\stdClass $cm): array {
        global $DB;
        $draft = file_get_submitted_draft_itemid('picture');
        if (!$cm) {
            file_prepare_draft_area($draft, null, null, null, null);
            return ['picture' => $draft, 'answer' => 'picture', 'limit' => 25, 'lastday' => strtotime('+2 weeks'), 'size' => 'big'] +
                self::amounts(self::SIZES['big']);
        }
        $match = $DB->get_record('assign', ['id' => $cm->instance], '*', MUST_EXIST);
        $context = \context_module::instance($cm->id);
        file_prepare_draft_area($draft, $context->id, 'mod_assign', 'intro', 0, ['subdirs' => true]);
        $cover = torchboard::cover_file($context->id, 'assign');
        [$about, $alt] = self::split($match->intro, $cover ? $cover->get_filename() : '');
        $typed = $DB->get_records_menu('assign_plugin_config', ['assignment' => $match->id, 'subtype' => 'assignsubmission',
            'plugin' => 'onlinetext'], '', 'name, value');
        $files = $DB->get_field('assign_plugin_config', 'value', ['assignment' => $match->id, 'subtype' => 'assignsubmission',
            'plugin' => 'file', 'name' => 'enabled']);
        $prizes = hall::prizes((int)$cm->id);
        return ['id' => $cm->id, 'name' => $match->name, 'picture' => $draft, 'alt' => $alt,
            'about' => ['text' => $about, 'format' => $match->introformat],
            'answer' => empty($typed['enabled']) ? 'picture' : ($files ? 'both' : 'words'),
            'limit' => !empty($typed['wordlimitenabled']) ? (int)$typed['wordlimit'] : 25,
            'lastday' => ($closes = self::closes($match)) ? self::lastday($closes) : strtotime('+2 weeks'),
            'size' => array_search($prizes, self::SIZES) ?: 'own'] + self::amounts($prizes);
    }

    /** The four amounts under the names their boxes have on the form. */
    private static function amounts(array $prizes): array {
        return ['first' => $prizes[1], 'second' => $prizes[2], 'third' => $prizes[3], 'entry' => $prizes[0]];
    }

    private static function closes(\stdClass $match): int {
        return (int)($match->duedate ?: $match->cutoffdate);
    }

    /** The start of the last day people can enter, in Campfire time. A Match that closes at midnight has the day before as its last. */
    public static function lastday(int $closes): int {
        return (new \DateTimeImmutable('@' . ($closes - 1)))->setTimezone(new \DateTimeZone(campfire::TIMEZONE))->setTime(0, 0)->getTimestamp();
    }

    /** The last minute of that day, 11:59 PM. A Match whose day is not changed keeps the time it has. */
    public static function deadline(int $lastday, int $before = 0): int {
        $day = (new \DateTimeImmutable('@' . $lastday))->setTimezone(new \DateTimeZone(campfire::TIMEZONE));
        return $before && self::lastday($before) === $day->setTime(0, 0)->getTimestamp() ? $before : $day->setTime(23, 59)->getTimestamp();
    }

    /** When the Match being changed closes now, or 0. */
    public static function closing(?\stdClass $cm): int {
        global $DB;
        return $cm ? self::closes($DB->get_record('assign', ['id' => $cm->instance], 'id, duedate, cutoffdate', MUST_EXIST)) : 0;
    }

    /** A description without its cover picture, and the words for people who cannot see that picture. */
    public static function split(string $intro, string $cover): array {
        if ($cover === '') {
            return [$intro, ''];
        }
        $picture = '<img\b[^>]*@@PLUGINFILE@@/(?:' . preg_quote(rawurlencode($cover), '~') . '|' . preg_quote($cover, '~') . ')"[^>]*>';
        if (!preg_match("~<p[^>]*>\\s*$picture\\s*</p>\\s*|$picture~iu", $intro, $found)) {
            return [$intro, ''];
        }
        return [trim(str_replace($found[0], '', $intro)),
            preg_match('~\balt="([^"]*)"~i', $found[0], $alt) ? html_entity_decode($alt[1], ENT_QUOTES) : ''];
    }

    /** The picture someone chose on the form, before it is saved. */
    public static function chosen(int $draft): ?\stored_file {
        global $USER;
        $files = get_file_storage()->get_area_files(\context_user::instance($USER->id)->id, 'user', 'draft', $draft, 'id DESC', false);
        return reset($files) ?: null;
    }

    /** Make a Match from the form's answers, or change one, and say which activity it is. Nobody is emailed about it. */
    public static function save(\stdClass $form, ?\stdClass $cm = null): int {
        global $CFG, $DB;
        require_once($CFG->dirroot . '/course/modlib.php');
        require_once($CFG->dirroot . '/mod/assign/locallib.php');
        $site = get_site();
        $closes = self::deadline((int)$form->lastday, self::closing($cm));
        $prizes = self::SIZES[$form->size] ?? [1 => (int)$form->first, 2 => (int)$form->second, 3 => (int)$form->third, 0 => (int)$form->entry];
        $about = $form->about['format'] == FORMAT_HTML ? $form->about['text'] :
            format_text($form->about['text'], $form->about['format'], ['noclean' => true, 'filter' => false]);
        $settings = ['name' => trim($form->name),
            'introeditor' => ['itemid' => $form->picture, 'format' => FORMAT_HTML,
                'text' => self::picture((int)$form->picture, trim($form->alt), $cm) . $about],
            'activityeditor' => ['itemid' => file_get_unused_draft_itemid(), 'format' => FORMAT_HTML, 'text' => '<p>' .
                s(get_string('newmatch_send_' . $form->answer, 'local_ignite', torchboard::date($closes))) . ' ' .
                s(get_string('newmatch_worth', 'local_ignite', (object)self::amounts($prizes))) . '</p>'],
            // The deadline is the cut-off date. With a due date Moodle emails a reminder to everyone who has not entered.
            'duedate' => 0, 'cutoffdate' => $closes, 'gradingduedate' => 0, 'timelimit' => 0, 'grade' => 0, 'alwaysshowdescription' => 1,
            'submissionattachments' => 0, 'submissiondrafts' => 0, 'requiresubmissionstatement' => 0, 'sendnotifications' => 0,
            'sendlatenotifications' => 0, 'sendstudentnotifications' => 0, 'teamsubmission' => 0, 'requireallteammemberssubmit' => 0,
            'teamsubmissiongroupingid' => 0, 'blindmarking' => 0, 'hidegrader' => 0, 'maxattempts' => 1, 'attemptreopenmethod' => 'untilpass',
            'preventsubmissionnotingroup' => 0, 'markingworkflow' => 0, 'markingallocation' => 0,
            // What is not named here, such as comments and feedback, is switched off.
            'assignsubmission_file_enabled' => (int)($form->answer !== 'words'), 'assignsubmission_file_maxfiles' => 3,
            'assignsubmission_file_maxsizebytes' => self::LARGEST, 'assignsubmission_file_filetypes' => implode(',', self::PICTURES),
            'assignsubmission_onlinetext_enabled' => (int)($form->answer !== 'picture'),
            'assignsubmission_onlinetext_wordlimit_enabled' => 1, 'assignsubmission_onlinetext_wordlimit' => (int)($form->limit ?? 0)];
        if ($cm) {
            // Its place on the front page and who may see it stay as they are.
            $info = (object)($settings + (array)get_moduleinfo_data($cm, $site)[3]);
            update_moduleinfo($cm, $info, $site);
            $id = (int)$cm->id;
        } else {
            $id = (int)add_moduleinfo((object)($settings + ['modulename' => 'assign', 'section' => 0, 'visible' => 1, 'visibleoncoursepage' => 1,
                'module' => $DB->get_field('modules', 'id', ['name' => 'assign'], MUST_EXIST), 'cmidnumber' => '', 'groupmode' => 0,
                'groupingid' => 0, 'allowsubmissionsfromdate' => 0, 'completion' => COMPLETION_TRACKING_NONE, 'completionview' => 0,
                'completionexpected' => 0, 'completiongradeitemnumber' => '']), $site)->coursemodule;
        }
        hall::set_prizes($id, $prizes);
        return $id;
    }

    /** The cover picture for the top of the description. A new one is made smaller first, so the board stays quick to load. */
    private static function picture(int $draft, string $alt, ?\stdClass $cm): string {
        global $USER;
        if (!($file = self::chosen($draft))) {
            return '';
        }
        $before = $cm ? torchboard::cover_file(\context_module::instance($cm->id)->id, 'assign') : null;
        if (!$before || $before->get_contenthash() !== $file->get_contenthash()) {
            $small = hall::small($file->get_content());
            $record = ['contextid' => \context_user::instance($USER->id)->id, 'component' => 'user', 'filearea' => 'draft', 'itemid' => $draft,
                'filepath' => '/', 'userid' => $USER->id,
                // A new picture has a new name, so nobody's browser goes on showing the one before.
                'filename' => 'match-' . substr(sha1($small), 0, 12) . '.jpg'];
            $file->delete();
            $file = get_file_storage()->create_file_from_string($record, $small);
        }
        $size = $file->get_imageinfo();
        return '<p>' . \html_writer::empty_tag('img', ['src' => '@@PLUGINFILE@@/' . rawurlencode($file->get_filename()), 'alt' => $alt,
            'width' => $size['width'], 'height' => $size['height'], 'class' => 'img-fluid']) . '</p>' . "\n";
    }
}
