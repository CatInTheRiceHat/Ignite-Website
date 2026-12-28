<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// The Teachers tab in Site administration: handed-in work that waits for a mark, in the teacher's own courses.
require_once(__DIR__ . '/../../config.php');
require_once($CFG->libdir . '/adminlib.php');

$course = optional_param('course', 0, PARAM_INT);
$page = max(0, optional_param('page', 0, PARAM_INT));
$perpage = 50;
if (!\local_ignite_sol\marking::shown()) {
    require_login();
    redirect(has_capability('local/ignite_sol:viewlogs', context_system::instance())
        ? new moodle_url('/local/ignite_sol/queue.php', ['show' => 'assignments']) : new moodle_url('/admin/search.php'));
}
// Signs people in, and turns away anyone who may not mark in any course: the page is in nobody else's Site administration.
admin_externalpage_setup('local_ignite_sol_marking', '', array_filter(['course' => $course]));
$name = static fn(string $key, $a = null): string => get_string($key, 'local_ignite_sol', $a);
$PAGE->set_title($name('marking'));
$PAGE->set_heading($name('marking'));

$courses = \local_ignite_sol\marking::courses();
$course = isset($courses[$course]) ? $course : 0;
$chosen = $course ? [$course] : array_keys($courses);
$total = array_sum(\local_ignite_sol\marking::counts($chosen));

echo $OUTPUT->header();
echo html_writer::tag('p', $name('marking_intro'));
if ($course) {
    echo html_writer::tag('p', html_writer::tag('strong', s($courses[$course])) . ' · '
        . html_writer::link(new moodle_url('/local/ignite_sol/marking.php'), $name('marking_everything')));
}
if (!$total) {
    echo $OUTPUT->notification($name('marking_none'), 'info', false);
} else {
    $table = new html_table();
    $table->head = [$name('marking_when'), $name('logs_student'), $name('marking_work'), $name('queue_actions')];
    foreach (\local_ignite_sol\marking::rows($chosen, $page * $perpage, $perpage) as $row) {
        $student = s(fullname($row));
        $work = format_string($row->name, true, ['context' => context_module::instance($row->cmid)]);
        $place = html_writer::tag('strong', $work) . html_writer::empty_tag('br') . s($courses[$row->course]);
        if ($row->solnote === \local_ignite_sol\work::ASKED) {
            $place .= html_writer::div($name('marking_asked'), 'small text-muted');
        } else if ((int)$row->grader > 0) {
            $place .= html_writer::div($name($row->timemodified >= $row->replied ? 'marking_again' : 'marking_sol'), 'small text-muted');
        }
        $table->data[] = [userdate($row->timemodified, get_string('strftimedatetimeshort', 'langconfig')),
            html_writer::link(new moodle_url('/user/view.php', ['id' => $row->userid, 'course' => $row->course]), $student), $place,
            html_writer::link(new moodle_url('/mod/assign/view.php', ['id' => $row->cmid, 'action' => 'grader', 'userid' => $row->userid]),
                $name('marking_open'), ['class' => 'btn btn-primary btn-sm',
                    'aria-label' => html_entity_decode($name('marking_open') . ': ' . $student . ', ' . $work, ENT_QUOTES)])];
    }
    $table->responsive = false;
    echo html_writer::div(html_writer::table($table), 'table-responsive',
        ['tabindex' => 0, 'role' => 'region', 'aria-label' => $name('marking')]);
    echo $OUTPUT->paging_bar($total, $page, $perpage, new moodle_url('/local/ignite_sol/marking.php', array_filter(['course' => $course])));
}
echo $OUTPUT->footer();
