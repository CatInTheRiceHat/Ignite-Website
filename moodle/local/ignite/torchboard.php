<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
require_once(__DIR__ . '/../../config.php');
require_login();
\local_ignite\access::learner();
if (!\local_ignite\access::enabled('torchboard')) {
    // The Torchboard is switched off: its address leads Home.
    redirect(new moodle_url('/my/'));
}
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/torchboard.php');
$PAGE->set_pagelayout('standard');
$PAGE->add_body_class('ignite-torchboard-page');
$PAGE->set_title(get_string('torchboard_title', 'local_ignite'));
$PAGE->set_heading(get_string('torchboard_title', 'local_ignite'));
$PAGE->requires->css(new moodle_url('/local/ignite/torchboard.css', ['rev' => filemtime(__DIR__ . '/torchboard.css')]));
$data = \local_ignite\torchboard::data();
echo $OUTPUT->header();
echo $OUTPUT->render_from_template('local_ignite/torchboard', $data);
echo $OUTPUT->footer();
