<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * How the signed-in student is doing in one course, in words Sol can use: what they have finished, their quiz scores and
 * the feedback Sol gave on their work. Never a quiz question or answer, another student, a name or a teacher's comment.
 */
final class progress {
    /** The most of it that is sent with a question. The service takes no more than this (server/sol/mentor.ts). */
    public const MAX = 2500;
    /** Where it helps: a question, a hint and feedback on a draft. The other actions are about the page alone. */
    public const MODES = ['ask', 'stuck', 'draft'];
    /** Unfinished activities named for each week, and how many pieces of feedback are passed on. */
    private const NAMED = 8;
    private const FEEDBACK = 3;
    /** The most of the feedback the student is likely to ask about, which has to arrive whole, and of each other piece. */
    private const WHOLE = 1200;
    private const OTHER = 200;
    /** Follows words that were cut, so that Sol does not take half a sentence for all of it. */
    private const CUT = ' [Cut short here. The student can read the rest on the page of the assignment.]';

    public static function enabled(): bool {
        return (bool)get_config('local_ignite_sol', 'progress');
    }

    /** The student's progress as plain text, or '' when staff or the student switched it off or there is nothing to say. */
    public static function describe(int $courseid, int $userid, int $cmid = 0): string {
        global $CFG;
        if (!self::enabled() || !memory::on($userid)) {
            return '';
        }
        try {
            require_once($CFG->libdir . '/completionlib.php');
            $course = get_course($courseid);
            $modinfo = get_fast_modinfo($course, $userid);
            $context = \context_course::instance($courseid);
            // The feedback takes its room first. It used to come last and lose its end.
            $feedback = self::feedback($courseid, $modinfo, $userid, $cmid);
            $rest = implode("\n", array_filter([self::finished($course, $modinfo, $context, $userid, $cmid),
                self::scores($course, $modinfo, $userid)]));
            return trim(text::clip($rest, self::MAX - text::units($feedback) - 1) . "\n" . $feedback);
        } catch (\Throwable $error) {
            // A question never fails because the student's progress could not be read.
            error_log('Ignite Sol: a student\'s progress could not be read.');
            return '';
        }
    }

    /** What is finished in each week, and what is left in the open week and in the first week that is not finished. */
    private static function finished(\stdClass $course, \course_modinfo $modinfo, \context $context, int $userid, int $cmid): string {
        $completion = new \completion_info($course);
        if (!$completion->is_enabled()) {
            return '';
        }
        $weeks = [];
        $open = null;
        foreach ($modinfo->get_section_info_all() as $section) {
            $number = (int)$section->section;
            foreach ($section->uservisible ? $modinfo->sections[$number] ?? [] : [] as $id) {
                $cm = $modinfo->get_cm($id);
                if ((int)$cm->id === $cmid) {
                    $open = $number;
                }
                if (!$cm->uservisible || !$completion->is_enabled($cm)) {
                    continue;
                }
                $weeks[$number] ??= ['name' => place::label(get_section_name($course, $section), $context), 'all' => 0, 'left' => []];
                $weeks[$number]['all']++;
                $state = (int)$completion->get_data($cm, true, $userid)->completionstate;
                if (!in_array($state, [COMPLETION_COMPLETE, COMPLETION_COMPLETE_PASS], true)) {
                    $weeks[$number]['left'][] = place::label($cm->name, $context) .
                        ($state === COMPLETION_COMPLETE_FAIL ? ' (tried, not passed yet)' : '');
                }
            }
        }
        if (!$weeks) {
            return '';
        }
        $next = array_key_first(array_filter($weeks, static fn(array $week): bool => (bool)$week['left']));
        $all = array_sum(array_column($weeks, 'all'));
        $left = array_sum(array_map(static fn(array $week): int => count($week['left']), $weeks));
        $lines = ['Finished ' . ($all - $left) . ' of the ' . $all . ' activities this course keeps track of.'];
        foreach ($weeks as $number => $week) {
            $line = '- ' . $week['name'] . ': ' . ($week['all'] - count($week['left'])) . ' of ' . $week['all'] . ' finished.';
            if ($week['left'] && ($number === $open || $number === $next)) {
                $line .= ' Not finished yet: ' . implode('; ', array_slice($week['left'], 0, self::NAMED)) .
                    (count($week['left']) > self::NAMED ? '; and more' : '') . '.';
            }
            $lines[] = $line;
        }
        return implode("\n", $lines);
    }

    /** Quiz scores as percentages: only the ones the student can see in their own grades. */
    private static function scores(\stdClass $course, \course_modinfo $modinfo, int $userid): string {
        global $DB;
        if (empty($course->showgrades)) {
            return '';
        }
        $rows = $DB->get_records_sql("SELECT gi.iteminstance, gi.grademin, gi.grademax, gi.gradepass, gi.hidden AS itemhidden,
                gg.finalgrade, gg.hidden AS gradehidden
                FROM {grade_items} gi JOIN {grade_grades} gg ON gg.itemid = gi.id AND gg.userid = ?
                WHERE gi.courseid = ? AND gi.itemtype = 'mod' AND gi.itemmodule = 'quiz' AND gi.itemnumber = 0
                AND gg.finalgrade IS NOT NULL", [$userid, $course->id]);
        // Hidden is 0 for no, 1 for yes, or the time until which the mark stays hidden.
        $shown = static fn($hidden): bool => (int)$hidden === 0 || ((int)$hidden > 1 && (int)$hidden < time());
        $lines = [];
        foreach ($modinfo->get_cms() as $cm) {
            $row = $cm->modname === 'quiz' && $cm->uservisible ? $rows[$cm->instance] ?? null : null;
            $range = $row ? (float)$row->grademax - (float)$row->grademin : 0;
            if ($range <= 0 || !$shown($row->itemhidden) || !$shown($row->gradehidden)) {
                continue;
            }
            $percent = static fn($grade): int => (int)round(((float)$grade - (float)$row->grademin) / $range * 100);
            $lines[] = '- ' . place::label($cm->name, \context_course::instance($course->id)) . ': ' . $percent($row->finalgrade) . '%' .
                ((float)$row->gradepass > 0 ? ' (pass mark ' . $percent($row->gradepass) . '%)' : '');
        }
        return $lines ? "Quiz scores:\n" . implode("\n", $lines) : '';
    }

    /**
     * Sol's own feedback on handed-in work: whole for the assignment the student has open, or else for the newest, and the start
     * of the others. A teacher's comment stays out: it may use the student's name.
     */
    private static function feedback(int $courseid, \course_modinfo $modinfo, int $userid, int $cmid = 0): string {
        global $DB;
        $open = $others = [];
        $context = \context_course::instance($courseid);
        foreach ($DB->get_records('local_ignite_sol_work', ['kind' => 'assign', 'userid' => $userid, 'courseid' => $courseid,
                'concern' => 'none'], 'timemodified DESC, id DESC') as $work) {
            $cm = $modinfo->get_cms()[(int)$work->cmid] ?? null;
            if (!$cm || !$cm->uservisible || !in_array($work->verdict, ['complete', 'revise'], true) || trim((string)$work->feedback) === '') {
                continue;
            }
            $piece = ['- ' . place::label($cm->name, $context) . ' (' . ($work->verdict === 'complete' ? 'complete' : 'needed changes') . '): ',
                trim(preg_replace('~\s+~u', ' ', (string)$work->feedback))];
            if ((int)$work->cmid === $cmid) {
                $open[] = $piece;
            } else {
                $others[] = $piece;
            }
        }
        $lines = [];
        foreach (array_slice([...$open, ...$others], 0, self::FEEDBACK) as $place => [$label, $words]) {
            $most = $place === 0 ? self::WHOLE : self::OTHER;
            $lines[] = $label . (text::units($words) <= $most ? $words : text::clip($words, $most) . self::CUT);
        }
        return $lines ? "Your earlier feedback on their work:\n" . implode("\n", $lines) : '';
    }
}
