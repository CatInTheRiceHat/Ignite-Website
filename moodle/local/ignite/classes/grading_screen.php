<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * A tidier version of the screen where staff grade a piece of work: what was handed in, what Sol told the student, one short
 * row for each score with the total under them, and a plain box for feedback.
 *
 * Moodle still draws the screen, keeps the scores and saves them. grading-screen.js puts Moodle's own fields in a clearer
 * order, so if it finds something it does not know, or fails, Moodle's screen stays as it was.
 */
final class grading_screen {
    /** The words grading-screen.js uses. */
    private const WORDS = ['handed', 'solsaid', 'how', 'scores', 'score', 'of', 'scorefor', 'comment', 'commenton', 'total', 'topass',
        'pass', 'feedback', 'hint', 'keep', 'tell', 'save', 'savenext'];

    /** The assignment being graded, or null where Moodle's screen stays: Matches, group work, hidden names and marking in stages. */
    private static function assignment(\moodle_page $page): ?\stdClass {
        global $DB;
        if (!access::enabled('gradingscreen') || $page->pagetype !== 'mod-assign-grader' || !$page->cm
                || (int)$page->course->id === (int)SITEID) {
            return null;
        }
        return $DB->get_record('assign', ['id' => $page->cm->instance, 'teamsubmission' => 0, 'blindmarking' => 0, 'markingworkflow' => 0],
            'id, name, grade') ?: null;
    }

    /** Before the page starts: the class its styles go by. */
    public static function mark(\core\hook\output\before_http_headers $hook): void {
        global $PAGE;
        try {
            if (self::assignment($PAGE)) {
                $PAGE->add_body_class('ignite-gs');
            }
        } catch (\Throwable $problem) {
            debugging('Ignite grading screen: ' . $problem->getMessage(), DEBUG_DEVELOPER);
        }
    }

    /** At the end of the page: what grading-screen.js works with. */
    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $PAGE;
        try {
            if ($assignment = self::assignment($PAGE)) {
                $hook->add_html('<script type="application/json" id="ignite-gs-data">' . json_encode(self::data($PAGE->cm, $assignment),
                    JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) . '</script>' .
                    '<script>' . file_get_contents(dirname(__DIR__) . '/grading-screen.js') . '</script>');
            }
        } catch (\Throwable $problem) {
            // Staff must still be able to grade.
            debugging('Ignite grading screen: ' . $problem->getMessage(), DEBUG_DEVELOPER);
        }
    }

    private static function data(\cm_info $cm, \stdClass $assignment): array {
        global $DB;
        $assign = new \moodle_url('/mod/assign/view.php', ['id' => $cm->id]);
        $sol = is_callable([\local_ignite_sol\marking::class, 'waiting']);
        // Only some of the staff can open Needs a Person. Everyone else goes back to the assignment.
        $queue = $sol && has_capability('local/ignite_sol:viewlogs', \context_system::instance());
        $why = [];
        foreach ($sol ? \local_ignite_sol\marking::waiting((int)$cm->course) : [] as $work) {
            if ((int)$work->cmid === (int)$cm->id) {
                $why[(int)$work->userid] = get_string(self::reason((string)$work->solnote), 'local_ignite');
            }
        }
        return [
            'back' => ['url' => ($queue ? new \moodle_url('/local/ignite_sol/queue.php') : $assign)->out(false),
                'text' => get_string($queue ? 'gs_backqueue' : 'gs_back', 'local_ignite')],
            'work' => ['url' => $assign->out(false), 'text' => dashboard::plain($assignment->name)],
            'why' => (object)$why,
            'max' => max(0.0, (float)$assignment->grade),
            'topass' => (float)$DB->get_field('grade_items', 'gradepass',
                ['itemtype' => 'mod', 'itemmodule' => 'assign', 'iteminstance' => $assignment->id, 'itemnumber' => 0]),
            // Sol's feedback starts with the first line, which is how the script tells it from a person's. Both are for the student only.
            'sol' => $sol ? [get_string('grade_by', 'local_ignite_sol'), get_string('grade_ai', 'local_ignite_sol')] : [],
            'text' => array_combine(self::WORDS,
                array_map(static fn(string $word): string => get_string('gs_' . $word, 'local_ignite'), self::WORDS)),
        ];
    }

    /** Why a person has to grade this: the student asked, Sol passed it on, or nobody has looked at it yet. */
    public static function reason(string $note): string {
        return $note === 'asked' ? 'gs_asked' : ($note === '' ? 'gs_waits' : 'gs_left');
    }
}
