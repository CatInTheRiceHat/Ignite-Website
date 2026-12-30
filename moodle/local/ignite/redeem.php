<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
require_once(__DIR__ . '/../../config.php');

/** A learner redeems a gift code. The box is on the Shop, which then says what happened. */
require_login();
\local_ignite\access::learner('fuse');
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/redeem.php');
$params = [];
if (data_submitted()) {
    require_sesskey();
    $params = ['gift' => \local_ignite\gifts::redeem(optional_param('code', '', PARAM_TEXT))];
}
redirect(new moodle_url('/local/ignite/shop.php', $params));
