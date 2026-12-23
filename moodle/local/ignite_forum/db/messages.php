<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$bell = ['defaults' => ['popup' => MESSAGE_PERMITTED + MESSAGE_DEFAULT_ENABLED, 'email' => MESSAGE_DISALLOWED]];
$messageproviders = [
    // Someone replied to your post. The bell only, never an email.
    'reply' => $bell,
    // What happened to your own post, or to your place in the forum. The bell only.
    'mine' => $bell,
    // Something waits for an adult. The bell only.
    'waiting' => $bell,
    // Something serious waits for an adult: the bell and an email. Used only while the "Emails to Adults" setting is on.
    'serious' => ['defaults' => [
        'popup' => MESSAGE_PERMITTED + MESSAGE_DEFAULT_ENABLED,
        'email' => MESSAGE_PERMITTED + MESSAGE_DEFAULT_ENABLED,
    ]],
];
