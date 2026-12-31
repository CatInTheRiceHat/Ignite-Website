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
// Facebook, WhatsApp, iMessage and other apps fetch a link to draw its picture and words. They would find the sign-up page's
// first step, so they get a small page of their own. A person's browser never names itself like this.
if (preg_match('~facebookexternalhit|Facebot|^WhatsApp/|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|Pinterestbot|redditbot|SkypeUriPreview|Google-PageRenderer~i', $_SERVER['HTTP_USER_AGENT'] ?? '')) {
    header('Content-Type: text/html; charset=utf-8');
    echo $OUTPUT->render_from_template('local_ignite/invite', ['link' => \local_ignite\referrals::link(optional_param('ref', '', PARAM_ALPHANUM)),
        'picture' => (new moodle_url('/local/ignite/pix/invite.jpg', ['v' => filemtime(__DIR__ . '/pix/invite.jpg')]))->out(false),
        'signup' => (new moodle_url('/login/signup.php'))->out(false)]);
    exit;
}
if (isloggedin() && !isguestuser()) {
    redirect(new moodle_url(\local_ignite\access::enabled('passport') ? '/local/ignite/passport.php' : '/'));
}
try {
    \local_ignite\referral_signup::arrive(optional_param('ref', '', PARAM_ALPHANUM));
} catch (Throwable $problem) {
    error_log('Ignite referrals: an invite link could not be read (' . get_class($problem) . ').');
}
redirect(new moodle_url(signup_is_enabled() ? '/login/signup.php' : '/login/index.php'));
