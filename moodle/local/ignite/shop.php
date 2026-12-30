<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
require_once(__DIR__ . '/../../config.php');
require_login();
\local_ignite\access::learner('fuse');
if (!\local_ignite\access::enabled('shop')) {
    // The Shop is switched off: its address leads Home.
    redirect(new moodle_url('/my/'));
}
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/shop.php');
$PAGE->set_pagelayout('standard');
$PAGE->add_body_class('ignite-shop-page');
$PAGE->set_title(get_string('shop', 'local_ignite'));
$PAGE->set_heading(get_string('shop', 'local_ignite'));
$PAGE->requires->css(new moodle_url('/local/ignite/shop.css', ['rev' => filemtime(__DIR__ . '/shop.css')]));
// The address page sends a learner back here with the reason when their package cannot go through.
// So does a gift code, with what happened to it.
$data = \local_ignite\shop::data(optional_param('why', '', PARAM_ALPHA), optional_param('gift', '', PARAM_ALPHA));
if ($data['gift']) {
    $PAGE->requires->js(new moodle_url('/local/ignite/shop-gift.js', ['rev' => filemtime(__DIR__ . '/shop-gift.js')]));
}
echo $OUTPUT->header();
echo $OUTPUT->render_from_template('local_ignite/shop', $data);
echo $OUTPUT->footer();
