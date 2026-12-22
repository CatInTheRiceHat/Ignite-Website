<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
require_once(__DIR__ . '/../../config.php');
require_once($CFG->libdir . '/adminlib.php');

use local_ignite\shop;

\local_ignite\access::administrator();
admin_externalpage_setup('local_ignite_orders');
$url = new moodle_url('/local/ignite/orders.php');
if (data_submitted()) {
    require_sesskey();
    $id = required_param('id', PARAM_INT);
    $sent = required_param('do', PARAM_ALPHA) === 'sent';
    $sent ? shop::send($id) : shop::cancel($id);
    redirect($url, get_string($sent ? 'shop_desk_senddone' : 'shop_desk_canceldone', 'local_ignite'), null,
        \core\output\notification::NOTIFY_SUCCESS);
}
$data = shop::desk();
echo $OUTPUT->header();
echo $OUTPUT->heading(get_string('shop_orders', 'local_ignite'));
echo $OUTPUT->render_from_template('local_ignite/shop_orders', $data);
echo $OUTPUT->footer();
