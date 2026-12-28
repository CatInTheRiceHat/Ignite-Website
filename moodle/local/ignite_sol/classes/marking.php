<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * Handed-in work that waits for a teacher's mark, in the courses where the signed-in person may mark. It reads Moodle's
 * own assignment tables, so it is right whether or not Sol checks handed-in work.
 */
final class marking {
    /** The tab steps aside while Sol checks handed-in work: what then needs a person is under Assignments to Check. It comes back when that is switched off. */
    public static function shown(): bool {
        return !(get_config('local_ignite_sol', 'enabled') && get_config('local_ignite_sol', 'grading'));
    }

    /** The courses with marked assignments where this person may mark, by name, as plain text. Matches sit on the front page and are judged elsewhere. */
    public static function courses(): array {
        global $DB;
        $with = array_flip($DB->get_fieldset_sql('SELECT DISTINCT course FROM {assign} WHERE grade <> 0'));
        $courses = [];
        foreach (get_user_capability_course('mod/assign:grade', null, true, 'fullname', 'fullname') ?: [] as $course) {
            if ((int)$course->id !== (int)SITEID && isset($with[$course->id])) {
                $courses[(int)$course->id] = format_string($course->fullname, true,
                    ['context' => \context_course::instance($course->id), 'escape' => false]);
            }
        }
        return $courses;
    }

    /** How much waits in each of these courses. A course with nothing waiting is left out. */
    public static function counts(array $courseids): array {
        global $DB;
        [$from, $params] = self::from($courseids);
        return array_map('intval', $DB->get_records_sql_menu("SELECT a.course, COUNT(1) $from GROUP BY a.course", $params));
    }

    /**
     * What a person has to grade in one course, the longest wait first, for the boxes on the course's own pages. Empty for
     * anyone who may not mark there. While Sol checks handed-in work, that is what Sol left to a person or never saw. Work held
     * with proof of AI, or for the safeguarding lead, stays out: those have a list only some of the staff can open.
     */
    public static function waiting(int $courseid): array {
        return has_capability('mod/assign:grade', \context_course::instance($courseid))
            ? array_values(self::rows([$courseid], 0, 0, !self::shown())) : [];
    }

    /** How much of the work handed in for one assignment was graded by Sol alone. */
    public static function checked(int $cmid): int {
        global $DB;
        return $DB->count_records_sql("SELECT COUNT(1) FROM {local_ignite_sol_work} w
                 JOIN {assign_submission} s ON s.id = w.itemid AND s.latest = 1 AND s.status = 'submitted'
                WHERE w.kind = 'assign' AND w.cmid = :cmid AND w.state = 'done' AND w.decidedby = 0
                  AND w.verdict IN ('complete', 'revise')", ['cmid' => $cmid]);
    }

    /** The work itself, the longest wait first. With $left, only what Sol does not take care of. */
    public static function rows(array $courseids, int $offset, int $limit, bool $left = false): array {
        global $DB;
        [$from, $params] = self::from($courseids, $left);
        $names = \core_user\fields::for_name()->get_sql('u', false, '', '', false)->selects;
        return $DB->get_records_sql("SELECT s.id, s.userid, s.timemodified, a.course, a.name, cm.id AS cmid, g.grader,
            g.timemodified AS replied, CASE WHEN w.state = 'review' THEN w.note ELSE '' END AS solnote, $names $from ORDER BY s.timemodified, s.id", $params, $offset, $limit);
    }

    /**
     * Work waits when nobody has replied to it, when it was handed in again after the last reply, or when the only reply is
     * Sol asking for changes, or when the student has asked for a person since the last reply. A teacher's reply without a mark counts as a reply: then it is the student's turn.
     */
    private static function from(array $courseids, bool $left = false): array {
        global $DB;
        $unanswered = 'g.id IS NULL OR g.grade IS NULL OR g.grader < 1 OR s.timemodified >= g.timemodified';
        $waits = $left ? "(w.id IS NULL AND ($unanswered)) OR (w.state = 'review' AND w.note NOT IN ('" . proof::NOTE . "', 'concern')
                       AND (g.id IS NULL OR g.timemodified <= w.timemodified))"
            : "$unanswered
                       OR (g.grade < 0 AND w.state = 'done' AND w.verdict = 'revise' AND w.decidedby = 0 AND g.timemodified <= w.timemodified)
                       OR (w.state = 'review' AND w.note = '" . work::ASKED . "' AND g.timemodified <= w.timemodified)";
        [$in, $params] = $DB->get_in_or_equal($courseids, SQL_PARAMS_NAMED, 'course', true, 0);
        return ["FROM {assign_submission} s
                 JOIN {assign} a ON a.id = s.assignment AND a.grade <> 0
                 JOIN {course_modules} cm ON cm.instance = a.id AND cm.course = a.course AND cm.deletioninprogress = 0
                 JOIN {modules} m ON m.id = cm.module AND m.name = 'assign'
                 JOIN {user} u ON u.id = s.userid AND u.deleted = 0 AND u.suspended = 0
                 JOIN {context} x ON x.instanceid = a.course AND x.contextlevel = " . CONTEXT_COURSE . "
            LEFT JOIN {assign_grades} g ON g.assignment = s.assignment AND g.userid = s.userid AND g.attemptnumber = s.attemptnumber
            LEFT JOIN {local_ignite_sol_work} w ON w.kind = 'assign' AND w.itemid = s.id
                WHERE s.latest = 1 AND s.status = 'submitted' AND a.course $in AND (w.id IS NULL OR w.state <> 'queued')
                  AND EXISTS (SELECT 1 FROM {user_enrolments} ue JOIN {enrol} e ON e.id = ue.enrolid
                               WHERE ue.userid = s.userid AND e.courseid = a.course AND ue.status = 0 AND e.status = 0)
                  AND NOT EXISTS (SELECT 1 FROM {role_assignments} ra JOIN {role} r ON r.id = ra.roleid
                               WHERE ra.userid = s.userid AND ra.contextid = x.id AND r.archetype IN ('teacher', 'editingteacher'))
                  AND ($waits)",
            $params];
    }
}