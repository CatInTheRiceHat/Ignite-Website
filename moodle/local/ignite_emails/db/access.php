<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$capabilities = [
    // Open Email Studio, and save templates and pictures that every other person with this permission shares.
    // Uploaded pictures are public, because an email is read outside Moodle: give this to staff only.
    'local/ignite_emails:manage' => [
        'riskbitmask' => RISK_SPAM | RISK_XSS,
        'captype' => 'write',
        'contextlevel' => CONTEXT_SYSTEM,
        'archetypes' => ['manager' => CAP_ALLOW],
    ],
];
