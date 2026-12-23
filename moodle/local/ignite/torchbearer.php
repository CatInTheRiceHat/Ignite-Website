<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Staff pick a Match's top three here, and they go up in the Hall of Flames.
require_once(__DIR__ . '/../../config.php');

use local_ignite\hall;

$id = required_param('id', PARAM_INT);
require_login();
\local_ignite\access::administrator();
\local_ignite\access::learner('torchboard');
$cm = get_coursemodule_from_id('assign', $id, SITEID, false, MUST_EXIST);
$board = new moodle_url('/local/ignite/torchboard.php');
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/torchbearer.php', ['id' => $id]);
if (data_submitted()) {
    require_sesskey();
    $entry = optional_param('entry', 0, PARAM_INT);
    $place = required_param('place', PARAM_INT);
    $entry ? hall::crown($cm, $entry, $place) : hall::clear(['cmid' => $cm->id, 'place' => $place]);
    // Back to this page, since there are three places to give.
    $place = isset(hall::PRIZES[$place]) ? $place : 1;
    redirect($PAGE->url, get_string($entry ? 'hall_done' : 'hall_removed', 'local_ignite',
        (object)['embers' => hall::PRIZES[$place], 'place' => get_string('hall_place' . $place, 'local_ignite')]),
        null, \core\output\notification::NOTIFY_SUCCESS);
}
$PAGE->set_pagelayout('standard');
$PAGE->add_body_class('ignite-torchboard-page');
$PAGE->set_title(get_string('hall_pick', 'local_ignite'));
$PAGE->set_heading(get_string('hall_pick', 'local_ignite'));
$PAGE->requires->css(new moodle_url('/local/ignite/torchboard.css', ['rev' => filemtime(__DIR__ . '/torchboard.css')]));
$entries = hall::entries($cm);
echo $OUTPUT->header();
echo $OUTPUT->render_from_template('local_ignite/torchbearer', ['title' => get_string('hall_pick', 'local_ignite'),
    'intro' => get_string('hall_pick_intro', 'local_ignite', (object)['first' => hall::PRIZES[1], 'second' => hall::PRIZES[2],
        'third' => hall::PRIZES[3], 'entry' => hall::ENTRY, 'title' => html_entity_decode(strip_tags(format_string($cm->name)), ENT_QUOTES)]),
    'back' => $board->out(false), 'entries' => $entries, 'none' => $entries ? '' : get_string('hall_pick_none', 'local_ignite'),
    'action' => $PAGE->url->out(false), 'sesskey' => sesskey()]);
echo $OUTPUT->footer();
