<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// What waits for an adult in the forum. For staff only.
require_once(__DIR__ . '/../../config.php');
require_login();
require_capability('local/ignite_forum:manage', context_system::instance());
$url = new moodle_url('/local/ignite_forum/desk.php');
$act = optional_param('act', '', PARAM_ALPHA);
if ($act !== '' && data_submitted() && confirm_sesskey()) {
    \local_ignite_forum\guard::act($act, required_param('id', PARAM_INT));
    redirect($url, get_string('desk_saved', 'local_ignite_forum'), null, \core\output\notification::NOTIFY_SUCCESS);
}
\local_ignite_forum\page::open($url->out_as_local_url(false), get_string('desk_title', 'local_ignite_forum'));
echo $OUTPUT->header();
echo \local_ignite_forum\page::desk();
echo $OUTPUT->footer();
