<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.

/**
 * Where Givebutter's webhook calls when a donation succeeds or is refunded. The call only has to prove that it comes from
 * Givebutter and to name a donation: everything else is looked up with Givebutter's API, see classes/givebutter.php.
 */
define('NO_MOODLE_COOKIES', true);
define('AJAX_SCRIPT', true);
require_once(__DIR__ . '/../../config.php');

use local_ignite\givebutter;
use local_ignite\gifts;

$answer = static function(int $status, string $result): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode(['result' => $result]);
    exit;
};
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    $answer(405, 'post only');
}
if (!gifts::on() || !givebutter::ready()) {
    // Nothing is lost: once it is switched on, the first look reads every donation.
    $answer(503, 'switched off');
}
$body = (string)file_get_contents('php://input', false, null, 0, 262145);
if (strlen($body) > 262144) {
    $answer(413, 'too long');
}
$now = time();
if (!givebutter::signed($body, $_SERVER)) {
    // Noted for the staff page, at most every ten minutes: anyone can knock here.
    if ((int)get_config('local_ignite', 'givebutterrefused') < $now - 600) {
        set_config('givebutterrefused', $now, 'local_ignite');
    }
    $answer(401, 'not signed');
}
set_config('givebuttercalled', $now, 'local_ignite');
$event = json_decode($body, true);
$what = is_array($event) ? (string)($event['event'] ?? $event['type'] ?? '') : '';
$data = is_array($event) && is_array($event['data'] ?? null) ? $event['data'] : [];
$refund = str_contains($what, 'refund');
$id = (string)($data[$refund ? 'transaction_id' : 'id'] ?? '');
if (!$refund && !str_starts_with($what, 'transaction.')) {
    $answer(200, 'not needed');
}
if (!preg_match('/^[A-Za-z0-9_-]{5,64}$/', $id)) {
    // Givebutter's own test calls name no real donation.
    $answer(200, 'no donation');
}
try {
    $transaction = givebutter::fetch($id);
    if ($transaction !== null) {
        gifts::record(givebutter::read($transaction));
        $answer(200, 'done');
    }
} catch (\Throwable $error) {
    // Givebutter's API is away, or another call is working on this donation. The next run of the task looks again.
    gifts::hurry();
    $answer(503, 'try again');
}
if ($refund) {
    // A refund can name the payment and not the donation. The next look finds the donation it belongs to.
    gifts::hurry();
}
$answer(200, 'not found');
