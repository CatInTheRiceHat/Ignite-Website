<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
require_once(__DIR__ . '/../../config.php');

use local_ignite\shop;

require_login();
\local_ignite\access::learner('fuse');
$shopurl = new moodle_url('/local/ignite/shop.php');
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/checkout.php');
$PAGE->set_pagelayout('standard');
$PAGE->add_body_class('ignite-shop-page');
$PAGE->set_title(get_string('shop_checkout', 'local_ignite'));
$PAGE->set_heading(get_string('shop_checkout', 'local_ignite'));
// A package comes here from the Shop's own form, and only while cashing in is open.
if (!shop::open() || !data_submitted()) {
    redirect($shopurl);
}
require_sesskey();
$basket = shop::basket(optional_param_array('q', [], PARAM_INT));
if (($why = shop::problem($basket)) !== '') {
    redirect(new moodle_url($shopurl, ['why' => $why]));
}
$address = [];
$missing = [];
if (optional_param('send', 0, PARAM_BOOL)) {
    [$address, $missing] = shop::address(optional_param_array('to', [], PARAM_TEXT), (bool)optional_param('guardian', 0, PARAM_BOOL));
    if (!$missing) {
        $why = shop::place($basket, $address);
        // A second click finds the package already waiting, which is what the Shop then shows.
        redirect($why === '' || $why === 'waiting' ? $shopurl : new moodle_url($shopurl, ['why' => $why]));
    }
}
$PAGE->requires->css(new moodle_url('/local/ignite/shop.css', ['rev' => filemtime(__DIR__ . '/shop.css')]));
$data = shop::checkout($basket, $address, $missing);
echo $OUTPUT->header();
echo $OUTPUT->render_from_template('local_ignite/shop_checkout', $data);
echo $OUTPUT->footer();
