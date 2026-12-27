<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Everyone who can see a Match that has ended votes on its entries here.
require_once(__DIR__ . '/../../config.php');

use local_ignite\ballot;

$id = required_param('id', PARAM_INT);
require_login();
$userid = \local_ignite\access::learner('torchboard');
$board = new moodle_url('/local/ignite/torchboard.php');
$cm = get_fast_modinfo(SITEID)->get_cms()[$id] ?? null;
$match = $cm && $cm->modname === 'assign' && $cm->visible && $cm->uservisible ? $DB->get_record('assign', ['id' => $cm->instance]) : false;
if (!$match || ballot::stage($match, $id) !== 'vote') {
    redirect($board, get_string('ballot_closed', 'local_ignite'), null, \core\output\notification::NOTIFY_INFO);
}
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/ballot.php', ['id' => $id]);
if (data_submitted()) {
    require_sesskey();
    $cast = ballot::cast($match, $id, required_param('entry', PARAM_INT), $userid);
    redirect($PAGE->url, get_string($cast ? 'ballot_done' : 'ballot_already', 'local_ignite'), null,
        $cast ? \core\output\notification::NOTIFY_SUCCESS : \core\output\notification::NOTIFY_INFO);
}
$data = ballot::data($id, html_entity_decode(strip_tags($cm->get_formatted_name()), ENT_QUOTES), $userid);
$PAGE->set_pagelayout('standard');
$PAGE->add_body_class('ignite-torchboard-page');
$PAGE->set_title($data['title']);
$PAGE->set_heading($data['title']);
$PAGE->requires->css(new moodle_url('/local/ignite/torchboard.css', ['rev' => filemtime(__DIR__ . '/torchboard.css')]));
echo $OUTPUT->header();
echo $OUTPUT->render_from_template('local_ignite/ballot', $data + ['back' => $board->out(false), 'action' => $PAGE->url->out(false),
    // Captions are for the Match's picture, so it is there to look at.
    'cover' => array_filter(array_column($data['entries'], 'words')) ? \local_ignite\torchboard::cover($cm) : '', 'sesskey' => sesskey()]);
echo $OUTPUT->footer();