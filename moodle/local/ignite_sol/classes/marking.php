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

    /** The work itself, the longest wait first. */
    public static function rows(array $courseids, int $offset, int $limit): array {
        global $DB;
        [$from, $params] = self::from($courseids);
        $names = \core_user\fields::for_name()->get_sql('u', false, '', '', false)->selects;
        return $DB->get_records_sql("SELECT s.id, s.userid, s.timemodified, a.course, a.name, cm.id AS cmid, g.grader,
            g.timemodified AS replied, CASE WHEN w.state = 'review' THEN w.note ELSE '' END AS solnote, $names $from ORDER BY s.timemodified, s.id", $params, $offset, $limit);
    }

    /**
     * Work waits when nobody has replied to it, when it was handed in again after the last reply, or when the only reply is
     * Sol asking for changes, or when the student has asked for a person since the last reply. A teacher's reply without a mark counts as a reply: then it is the student's turn.
     */
    private static function from(array $courseids): array {
        global $DB;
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
                  AND (g.id IS NULL OR g.grade IS NULL OR g.grader < 1 OR s.timemodified >= g.timemodified
                       OR (g.grade < 0 AND w.state = 'done' AND w.verdict = 'revise' AND w.decidedby = 0 AND g.timemodified <= w.timemodified)
                       OR (w.state = 'review' AND w.note = '" . work::ASKED . "' AND g.timemodified <= w.timemodified))",
            $params];
    }
}
