<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
require_once(__DIR__ . '/../../config.php');

require_login(null, false);
$from = optional_param('from', '', PARAM_ALPHA) === 'edit' ? 'edit' : '';
$PAGE->set_context(context_user::instance($USER->id));
$PAGE->set_url(\local_ignite_avatar\places::url($from));
$PAGE->set_pagelayout('standard');
$PAGE->add_body_class('ignite-sol-page');
$PAGE->set_title(get_string('title', 'local_ignite_avatar'));
$PAGE->set_heading(get_string('title', 'local_ignite_avatar'));
if (!\local_ignite_avatar\avatar::available()) {
    redirect(new moodle_url('/user/profile.php'), get_string('notavailable', 'local_ignite_avatar'), null, \core\output\notification::NOTIFY_ERROR);
}
$PAGE->requires->css(new moodle_url('/local/ignite_avatar/avatar.css', ['v' => filemtime(__DIR__ . '/avatar.css')]));
foreach (['build/art.js', 'avatar.js'] as $script) {
    $PAGE->requires->js(new moodle_url('/local/ignite_avatar/' . $script, ['v' => filemtime(__DIR__ . '/' . $script)]));
}
$data = \local_ignite_avatar\places::editor($from);
echo $OUTPUT->header();
echo $OUTPUT->render_from_template('local_ignite_avatar/editor', $data);
echo $OUTPUT->footer();
