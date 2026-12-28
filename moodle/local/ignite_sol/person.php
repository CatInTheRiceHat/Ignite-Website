<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Where a student asks for a person to grade their work instead of Sol. The button is in Sol's feedback on the work.
require(__DIR__ . '/../../config.php');

use local_ignite_sol\work;

[$course, $cm] = get_course_and_cm_from_cmid(required_param('id', PARAM_INT), 'assign');
require_login($course, false, $cm);
$name = static fn(string $key, $a = null): string => get_string($key, 'local_ignite_sol', $a);
$back = new moodle_url('/mod/assign/view.php', ['id' => $cm->id]);
$url = new moodle_url('/local/ignite_sol/person.php', ['id' => $cm->id]);
$PAGE->set_url($url);
$PAGE->set_title($name('ask'));
$PAGE->set_heading($course->fullname);

// Only ever the signed-in student's own work, and the newest of it.
$submission = $DB->get_record('assign_submission', ['assignment' => $cm->instance, 'userid' => $USER->id, 'latest' => 1], 'id');
$work = $submission ? $DB->get_record('local_ignite_sol_work', ['kind' => 'assign', 'itemid' => $submission->id]) : null;
if ($work && $work->state === 'review' && $work->note === work::ASKED) {
    redirect($back, $name('ask_done'), null, \core\output\notification::NOTIFY_INFO);
}
if (!work::askable($work ?: null)) {
    redirect($back, $name('ask_none'), null, \core\output\notification::NOTIFY_INFO);
}
if (data_submitted() && confirm_sesskey()) {
    work::ask($work);
    redirect($back, $name('ask_done'), null, \core\output\notification::NOTIFY_SUCCESS);
}

echo $OUTPUT->header();
echo $OUTPUT->heading($name('ask'));
echo html_writer::tag('p', s($name('ask_what', html_entity_decode($cm->get_formatted_name(), ENT_QUOTES))));
echo html_writer::tag('p', s($name('ask_first')));
echo html_writer::tag('form', html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'id', 'value' => $cm->id])
    . html_writer::empty_tag('input', ['type' => 'hidden', 'name' => 'sesskey', 'value' => sesskey()])
    . html_writer::tag('button', $name('ask_yes'), ['type' => 'submit', 'class' => 'btn btn-primary']) . ' '
    . html_writer::link($back, $name('ask_no'), ['class' => 'btn btn-link']), ['method' => 'post', 'action' => $url->out_omit_querystring()]);
echo $OUTPUT->footer();
