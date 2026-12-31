<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.

/**
 * Ignite Family Referrals: the page for a learner's parent or guardian, who has no account here. It never looks at Moodle's own
 * session, because a child may be signed in on the same computer. A private link from an email opens it, see family_links.
 *
 * Opening an address changes nothing, whichever link it is: mail programs open links by themselves to check them. Whatever
 * counts is a button on the page.
 */
define('NO_MOODLE_COOKIES', true);
require_once(__DIR__ . '/../../config.php');

use local_ignite\family;
use local_ignite\family_links;
use local_ignite\family_mail;
use local_ignite\family_page;
use local_ignite\family_rewards;

$PAGE->set_context(context_system::instance());
$PAGE->set_url(family_links::PAGE);
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
// The address of this page can hold a private link, so no other website may be told it.
header('Referrer-Policy: no-referrer');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: default-src 'none'; img-src 'self' data:; script-src 'self'; connect-src 'self'; style-src 'self' https://fonts.googleapis.com; " .
    "font-src https://fonts.gstatic.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");

$go = static function(array $params = []): never {
    redirect(new moodle_url(family_links::PAGE, $params));
};
/** Let this browser in to the family's page. */
$open = static function(stdClass $parent): void {
    family_links::remember(family_links::issue($parent, 'view'));
};
/** The parent this browser was let in for, or null. */
$who = static fn(): ?stdClass => family_links::read(family_links::remembered(), 'view')?->parent;
$token = static fn(string $name): string => optional_param($name, '', PARAM_ALPHANUM);

$claimerror = false;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // The unsubscribe button that mail programs show by themselves (RFC 8058).
    if (optional_param('List-Unsubscribe', '', PARAM_RAW) === 'One-Click') {
        if ($row = family_links::read($token('stop'), 'stop')) {
            family::stop($row->parent->email);
        }
        header('Content-Type: text/plain; charset=utf-8');
        echo 'OK';
        exit;
    }
    $do = optional_param('do', '', PARAM_ALPHA);
    $child = optional_param('child', 1, PARAM_INT);
    if ($do === 'request') {
        // The answer is the same whether the address is known, unknown or not an address at all.
        $email = optional_param('email', '', PARAM_RAW_TRIMMED);
        if (family::on() && family_links::may_ask() && family::normal($email) !== '') {
            family_mail::request(family::normal($email));
        }
        $go(['said' => 'asked']);
    }
    if ($do === 'join') {
        $row = family::on() ? family_links::read($token('key'), 'verify') : null;
        if (!$row) {
            $go(['said' => 'expired']);
        }
        family::join($row->parent);
        $open($row->parent);
        $go(['said' => 'joined']);
    }
    if ($do === 'claim') {
        $row = family_links::read($token('claim'), 'claim');
        $result = family::on() ? family_rewards::claim($token('claim'), (bool)optional_param('adult', 0, PARAM_BOOL)) : 'gone';
        if ($result === 'claimed') {
            $open($row->parent);
            $go(['said' => 'claimed']);
        }
        if ($result === 'gone') {
            $go(['said' => 'gone']);
        }
        $claimerror = true; // Without the box ticked the page is shown again, and says so.
    }
    if ($do === 'stop' || $do === 'resume') {
        // From an email's link, or from the page itself.
        $stop = $token('stop');
        $parent = $stop !== '' ? family_links::read($stop, 'stop')?->parent : (family_links::genuine($token('form')) ? $who() : null);
        if ($parent) {
            $do === 'stop' ? family::stop($parent->email) : family::resume($parent->email);
        }
        $go($stop !== '' ? ['stop' => $stop] : ['said' => !$parent ? 'expired' : ($do === 'stop' ? 'stopped' : 'resumed'), 'child' => $child]);
    }
    if ($do === 'start' || $do === 'leave') {
        $parent = family::on() && family_links::genuine($token('form')) ? $who() : null;
        if (!$parent) {
            $go(['said' => 'expired']);
        }
        if ($do === 'leave') {
            family_links::forget(family_links::remembered());
            family_links::remember('');
            $go(['said' => 'left']);
        }
        $of = family::children($parent->email)[$child - 1] ?? null;
        $result = $of ? family_rewards::start($of, optional_param('friends', 0, PARAM_INT)) : 'closed';
        $go(['said' => 'claim' . $result, 'child' => $child]);
    }
}

$said = optional_param('said', '', PARAM_ALPHA);
$page = ['url' => family_links::url(), 'home' => $CFG->wwwroot . '/'];
$status = 200;
if (($stop = $token('stop')) !== '') {
    $row = family_links::read($stop, 'stop');
    $page += $row ? ['stop' => ['token' => $stop, 'off' => !$row->parent->mail, 'email' => $row->parent->email]] : ['ask' => ['expired' => true]];
} else if (!family::on()) {
    $page += ['closed' => true];
} else if (($claim = $token('claim')) !== '') {
    $row = family_links::read($claim, 'claim');
    $reward = family_rewards::claimable($row);
    $page += $reward ? ['claim' => family_page::claim($reward, $row->parent, $claim) + ['error' => $claimerror]] : ['gone' => true];
} else if (($key = $token('key')) !== '') {
    if (family_links::read($key, 'view')) {
        family_links::remember($key);
        $go();
    }
    $row = family_links::read($key, 'verify');
    $page += $row ? ['join' => ['token' => $key, 'email' => $row->parent->email, 'gifts' => family_rewards::on() && family_rewards::milestones()]] : ['ask' => ['expired' => true]];
} else if ($said === 'gone') {
    $page += ['gone' => true];
} else if (in_array($said, ['asked', 'left'], true)) {
    $page += [$said => true];
} else if ($parent = $who()) {
    $data = family_page::data($parent, optional_param('child', 1, PARAM_INT));
    if (optional_param('live', 0, PARAM_BOOL)) {
        // The page asks for its own numbers again while it is open.
        header('Content-Type: text/html; charset=utf-8');
        echo $OUTPUT->render_from_template('local_ignite/family_now', $data) . $OUTPUT->render_from_template('local_ignite/family_milestones', $data);
        exit;
    }
    $good = ['joined', 'claimed', 'claimsent', 'resumed'];
    $bad = ['claimwait', 'claimclosed', 'stopped', 'expired'];
    $page += ['view' => $data + (in_array($said, [...$good, ...$bad], true) ? ['said' => get_string('family_said_' . $said, 'local_ignite'), 'good' => in_array($said, $good, true)] : [])];
} else {
    $status = optional_param('live', 0, PARAM_BOOL) ? 403 : 200;
    $page += ['ask' => ['expired' => $said === 'expired' || family_links::remembered() !== '']];
}
http_response_code($status);
$file = static fn(string $name): string => (new moodle_url('/local/ignite/' . $name, ['v' => filemtime(__DIR__ . '/' . $name)]))->out(false);
$page += ['sol' => $file('pix/family.webp'), 'letter' => $file('pix/family-mail.webp'), 'logo' => $file('pix/family-logo.webp'), 'styles' => $file('family.css'),
    'script' => $file('family.js'), 'fusestyles' => $file('fuse-home.css'), 'fusescript' => $file('fuse-home.js')];
header('Content-Type: text/html; charset=utf-8');
echo $OUTPUT->render_from_template('local_ignite/family', $page);
