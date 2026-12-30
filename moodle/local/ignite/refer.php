<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// A learner's invite link. It gives nothing by itself: it only leads to the sign-up page, and leads there just the same when
// the code is unknown or the program is switched off.
require_once(__DIR__ . '/../../config.php');
require_once($CFG->libdir . '/authlib.php');

$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/refer.php');
// The code stays out of search engines, shared caches and the addresses the next page is told about.
header('Cache-Control: no-store, private');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');
if (isloggedin() && !isguestuser()) {
    redirect(new moodle_url(\local_ignite\access::enabled('passport') ? '/local/ignite/passport.php' : '/'));
}
try {
    \local_ignite\referral_signup::arrive(optional_param('ref', '', PARAM_ALPHANUM));
} catch (Throwable $problem) {
    error_log('Ignite referrals: an invite link could not be read (' . get_class($problem) . ').');
}
redirect(new moodle_url(signup_is_enabled() ? '/login/signup.php' : '/login/index.php'));
