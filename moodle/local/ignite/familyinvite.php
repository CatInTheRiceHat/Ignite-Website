<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.

/** A learner asks us to email their parent or guardian about sharing the invite link. The address is the one on their account. */
require_once(__DIR__ . '/../../config.php');

$userid = \local_ignite\access::learner('familyreferrals');
$back = new moodle_url('/local/ignite/passport.php', null, 'bring-a-friend');
if (!data_submitted()) {
    redirect($back);
}
require_sesskey();
$result = \local_ignite\family::ask($DB->get_record('user', ['id' => $userid], '*', MUST_EXIST));
redirect($back, get_string('family_asking_' . $result, 'local_ignite'), null,
    $result === 'sent' ? \core\output\notification::NOTIFY_SUCCESS : \core\output\notification::NOTIFY_INFO);
