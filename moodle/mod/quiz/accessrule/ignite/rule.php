<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

use mod_quiz\local\access_rule_base;
use mod_quiz\question\display_options;
use mod_quiz\quiz_settings;

/**
 * A finished quiz shows its score, and keeps its questions and answers hidden while the student has not passed and may still
 * try again, so nobody can fail once, copy the answers and pass. After a pass, or the last try, everything can be read again.
 * Moodle loads a quiz's settings through here for its pages and its app alike, so nothing is stored and no quiz is changed.
 */
class quizaccess_ignite extends access_rule_base {
    /** The pass mark in percent while a quiz's questions are hidden from the signed-in person, or 0 when they are not. */
    private static function mark(int $quizid): int {
        global $CFG, $DB, $USER;
        if (empty($USER->id) || get_config('quizaccess_ignite', 'off') || !($cm = get_coursemodule_from_instance('quiz', $quizid)) ||
                has_any_capability(['mod/quiz:viewreports', 'mod/quiz:preview'], \context_module::instance($cm->id))) {
            return 0;
        }
        $item = $DB->get_record('grade_items', ['courseid' => $cm->course, 'itemtype' => 'mod', 'itemmodule' => 'quiz',
            'iteminstance' => $quizid, 'itemnumber' => 0], 'id, gradepass, grademax');
        if (!$item || $item->gradepass <= 0 || $item->grademax <= 0) {
            return 0;
        }
        $grade = $DB->get_field('grade_grades', 'finalgrade', ['itemid' => $item->id, 'userid' => $USER->id]);
        if (is_numeric($grade) && $grade >= $item->gradepass) {
            return 0;
        }
        require_once($CFG->dirroot . '/mod/quiz/lib.php');
        $quiz = quiz_update_effective_access($DB->get_record('quiz', ['id' => $quizid], '*', MUST_EXIST), $USER->id);
        if ($quiz->attempts && count(quiz_get_user_attempts($quizid, $USER->id)) >= $quiz->attempts) {
            return 0;
        }
        return (int)round(100 * $item->gradepass / $item->grademax);
    }

    /** While they are hidden, the quiz is loaded as one that lets nobody look back at a finished try or at the right answers. */
    public static function get_extra_settings($quizid) {
        global $DB;
        if (!($mark = self::mark((int)$quizid))) {
            return [];
        }
        // What a quiz shows during a try, such as whether an answer is right, stays as it is, apart from the right answer itself.
        return ['quizaccess_ignite' => $mark, 'reviewrightanswer' => 0,
            'reviewattempt' => (int)$DB->get_field('quiz', 'reviewattempt', ['id' => $quizid]) & display_options::DURING];
    }

    public static function make(quiz_settings $quizobj, $timenow, $canignoretimelimits) {
        return empty($quizobj->get_quiz()->quizaccess_ignite) ? null : new self($quizobj, $timenow);
    }

    /** The quiz's own page says when the questions can be seen. */
    public function description() {
        return get_string($this->quiz->attempts ? 'hiddentries' : 'hidden', 'quizaccess_ignite', $this->quiz->quizaccess_ignite);
    }

    /** Moodle opens the review as soon as a try is handed in. Go to the quiz's own page, where the score is, and say why. */
    public function setup_attempt_page($page) {
        global $SCRIPT;
        if ($SCRIPT === '/mod/quiz/review.php') {
            redirect($this->quizobj->view_url(), get_string('finished', 'quizaccess_ignite') . ' ' . $this->description(), null,
                \core\output\notification::NOTIFY_INFO);
        }
    }
}
