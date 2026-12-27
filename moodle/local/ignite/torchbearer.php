<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Staff put a Match's entries up for vote here, and give the top three their places in the Hall of Flame.
require_once(__DIR__ . '/../../config.php');

use local_ignite\hall;

$id = required_param('id', PARAM_INT);
require_login();
\local_ignite\access::administrator();
\local_ignite\access::learner('torchboard');
$cm = get_coursemodule_from_id('assign', $id, SITEID, false, MUST_EXIST);
$board = new moodle_url('/local/ignite/torchboard.php');
$prizes = hall::prizes((int)$cm->id);
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/torchbearer.php', ['id' => $id]);
if (data_submitted()) {
    require_sesskey();
    $entry = optional_param('entry', 0, PARAM_INT);
    if ($vote = optional_param('vote', '', PARAM_ALPHA)) {
        $vote === 'up' ? \local_ignite\ballot::put_up($cm, $entry) :
            \local_ignite\ballot::take_down(['cmid' => $cm->id, 'submissionid' => $entry]);
        redirect(new moodle_url($PAGE->url, [], 'entry-' . $entry), get_string($vote === 'up' ? 'ballot_up' : 'ballot_down', 'local_ignite'),
            null, \core\output\notification::NOTIFY_SUCCESS);
    }
    $place = required_param('place', PARAM_INT);
    $entry ? hall::crown($cm, $entry, $place) : hall::clear(['cmid' => $cm->id, 'place' => $place]);
    // Back to this page, since there are three places to give.
    $place = isset(hall::PRIZES[$place]) ? $place : 1;
    redirect($PAGE->url, get_string($entry ? 'hall_done' : 'hall_removed', 'local_ignite',
        (object)['embers' => $prizes[$place], 'place' => get_string('hall_place' . $place, 'local_ignite')]),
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
    'intro' => get_string('hall_pick_intro', 'local_ignite', (object)['first' => $prizes[1], 'second' => $prizes[2],
        'third' => $prizes[3], 'entry' => $prizes[0], 'title' => html_entity_decode(strip_tags(format_string($cm->name)), ENT_QUOTES)]),
    'back' => $board->out(false), 'entries' => $entries, 'none' => $entries ? '' : get_string('hall_pick_none', 'local_ignite'),
    'action' => $PAGE->url->out(false), 'sesskey' => sesskey()]);
echo $OUTPUT->footer();