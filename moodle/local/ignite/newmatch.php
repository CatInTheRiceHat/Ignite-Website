<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Staff make a Match here, or change one that is still going, without Moodle's long Assignment form.
require_once(__DIR__ . '/../../config.php');

use local_ignite\matchmaker;

$id = optional_param('id', 0, PARAM_INT);
require_login();
\local_ignite\access::administrator();
\local_ignite\access::learner('torchboard');
$cm = $id ? get_coursemodule_from_id('assign', $id, SITEID, false, MUST_EXIST) : null;
$board = new moodle_url('/local/ignite/torchboard.php');
if ($cm && isset(\local_ignite\hall::crowned()[$cm->id])) {
    // Its winners have their Embers.
    redirect($board, get_string('newmatch_over', 'local_ignite'), null, \core\output\notification::NOTIFY_INFO);
}
$title = get_string($cm ? 'torchboard_edit' : 'torchboard_new', 'local_ignite');
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/newmatch.php', $cm ? ['id' => $cm->id] : []);
$PAGE->set_pagelayout('standard');
$PAGE->add_body_class('ignite-newmatch-page');
$PAGE->set_title($title);
$PAGE->set_heading($title);
$PAGE->requires->css(new moodle_url('/local/ignite/torchboard.css', ['rev' => filemtime(__DIR__ . '/torchboard.css')]));
$form = new \local_ignite\form\new_match($PAGE->url, ['closes' => matchmaker::closing($cm)]);
if ($form->is_cancelled()) {
    redirect($board);
}
if ($data = $form->get_data()) {
    matchmaker::save($data, $cm);
    redirect($board, get_string($cm ? 'newmatch_saved' : 'newmatch_pinned', 'local_ignite'), null, \core\output\notification::NOTIFY_SUCCESS);
}
if (!$form->is_submitted()) {
    $form->set_data(matchmaker::read($cm));
}
echo $OUTPUT->header();
$form->display();
echo $OUTPUT->footer();
