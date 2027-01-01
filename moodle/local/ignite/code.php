<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// The sign-up page asks here about a typed referral code before it sends someone on to Google or Microsoft. A good one is kept
// for the account they are about to make.
define('AJAX_SCRIPT', true);
require_once(__DIR__ . '/../../config.php');

$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/code.php');
header('Cache-Control: no-store, private');
header('Content-Type: application/json; charset=utf-8');
$good = true;
try {
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && (!isloggedin() || isguestuser())) {
        $good = \local_ignite\referral_signup::choose(optional_param('code', '', PARAM_TEXT));
    }
} catch (Throwable $problem) {
    // Trouble here never stops a sign-up.
    error_log('Ignite referrals: a typed code could not be read (' . get_class($problem) . ').');
}
echo json_encode(['good' => $good]);
