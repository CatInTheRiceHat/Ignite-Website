<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The Grades page in the account menu (Moodle's overview of a person's courses and grades, outside any course): each
 * course is a card like the ones on Home, with the course's letter grade where Home has its button. The cards take
 * the place of Moodle's two tables there. Moodle's own report works them out, so they list the courses and show the
 * grades the tables would.
 */
final class grades {
    /** Moodle's page type for that page. */
    private const PAGE = 'grade-report-overview-index';

    /**
     * One course's card. $course gives the course's id and name and the url its name opens, which is empty where the
     * viewer may not open it. $facts is its catalog card. $grade is the letter for the course total, or null for a
     * course the person teaches, which has no grade to show. Where Moodle has no letter to give ("-" or nothing),
     * the card says there is no grade yet. The course may also give a certificate, the address of the person's own.
     */
    public static function card(array $course, array $facts, string $image, ?string $grade): array {
        $chips = my_courses::chips($facts);
        $teachers = array_values($facts['teachers'] ?? []);
        $letter = trim((string)$grade);
        $graded = $letter !== '' && $letter !== '-';
        $certificate = $course['certificate'] ?? '';
        return ['id' => $course['id'], 'name' => $course['name'], 'url' => $course['url'], 'haslink' => $course['url'] !== '',
            'certificate' => $certificate === '' ? false : ['label' => get_string('certificate_get', 'local_ignite'), 'url' => $certificate],
            'image' => $image, 'teachers' => $teachers, 'hasteachers' => (bool)$teachers,
            'chips' => $chips, 'haschips' => (bool)$chips,
            'graded' => $graded, 'grade' => $graded ? $letter : '', 'gradelabel' => get_string('grades_label', 'local_ignite'),
            'ungraded' => $grade !== null && !$graded, 'nograde' => get_string('grades_nograde', 'local_ignite')];
    }

    /**
     * The cards for one person's Grades page, as the signed-in viewer may see them: the courses the person takes, each
     * with its grade, then the courses the person teaches. Moodle's report decides which courses are listed and which
     * grades the viewer may see, and a grade it holds back comes out as none.
     */
    public static function current(int $userid): array {
        global $CFG, $OUTPUT, $USER;
        access::learner('courseview');
        require_once($CFG->libdir . '/gradelib.php');
        require_once($CFG->dirroot . '/grade/lib.php');
        require_once($CFG->dirroot . '/grade/report/overview/lib.php');
        $site = get_site();
        $sitecontext = \context_course::instance($site->id);
        $personal = \context_user::instance($userid);
        // The page has made this check already, but a page that ends in an error still has a footer.
        if (!\grade_report_overview::check_access(\context_system::instance(), $sitecontext, $personal, $site, $userid)) {
            throw new \moodle_exception('nopermissiontoviewgrades', 'error');
        }
        $report = new \grade_report_overview($userid, new \grade_plugin_return(['type' => 'report', 'plugin' => 'overview',
            'courseid' => $site->id, 'userid' => $userid]), $sitecontext);
        // As the report's own table: a course's name opens the person's grades in it for a viewer who may see those.
        $viewasuser = $site->showgrades &&
            has_any_capability(['moodle/grade:viewall', 'moodle/user:viewuseractivitiesreport'], $personal);
        $taking = [];
        foreach ($report->studentcourseids ? $report->setup_courses_data(true) : [] as $row) {
            $linked = $viewasuser || has_capability('gradereport/' . $CFG->grade_profilereport . ':view', $row['context']);
            $taking[$row['course']->id] = [$row['course'], !$linked ? '' : (new \moodle_url('/course/user.php',
                ['mode' => 'grade', 'id' => $row['course']->id, 'user' => $userid]))->out(false),
                (string)grade_format_gradevalue($row['finalgrade'], $row['courseitem'], true, GRADE_DISPLAY_TYPE_LETTER)];
        }
        $teaching = [];
        foreach ($report->teachercourses as $course) {
            $teaching[$course->id] = [$course, (new \moodle_url('/grade/report/index.php', ['id' => $course->id]))->out(false), null];
        }
        // One course record for each course on the page, by id, whichever list it is in.
        $courses = [];
        foreach ($taking + $teaching as $id => [$course]) {
            $courses[$id] = $course;
        }
        $facts = course_catalog::describe($courses);
        $groups = [];
        foreach (['taking' => $taking, 'teaching' => $teaching] as $key => $rows) {
            $cards = [];
            foreach ($rows as [$course, $url, $grade]) {
                $cards[] = self::card(['id' => (int)$course->id, 'name' => dashboard::plain(get_course_display_name_for_list($course)),
                    'url' => $url, 'certificate' => $key === 'taking' && $userid === (int)$USER->id ? certificate::url($course) : ''],
                    $facts[$course->id] ?? [],
                    \core_course\external\course_summary_exporter::get_course_image($course)
                        ?: $OUTPUT->get_generated_image_for_id($course->id), $grade);
            }
            if ($cards) {
                $groups[] = ['key' => $key, 'title' => get_string('coursesiam' . $key, 'grades'), 'courses' => $cards];
            }
        }
        return ['groups' => $groups];
    }

    /**
     * Show the cards at the end of the Grades page. The stylesheet leaves Moodle's tables out while the cards are
     * there, so if the cards cannot be put together the page keeps its tables.
     */
    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $OUTPUT, $PAGE;
        if ($PAGE->pagetype !== self::PAGE || (int)$PAGE->course->id !== (int)SITEID || !$PAGE->has_set_url() ||
                !isloggedin() || isguestuser() || !access::enabled('courseview')) {
            return;
        }
        try {
            $userid = (int)$PAGE->url->param('userid');
            $data = $userid ? self::current($userid) : [];
            $cards = empty($data['groups']) ? '' : $OUTPUT->render_from_template('local_ignite/grades', $data);
        } catch (\Throwable $problem) {
            debugging('Ignite grade cards: ' . $problem->getMessage(), DEBUG_DEVELOPER);
            return;
        }
        if ($cards !== '') {
            $styles = new \moodle_url('/local/ignite/my-courses.css', ['v' => get_config('local_ignite', 'version')]);
            $hook->add_html('<link rel="stylesheet" href="' . $styles->out() . '">' . $cards);
        }
    }
}
