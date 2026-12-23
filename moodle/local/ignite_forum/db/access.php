<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$capabilities = [
    // Staff: read what is waiting or hidden, decide on reports, pause and unpause people, and pin the week's prompt.
    // These can be children's words that were kept from others: give this to as few adults as possible.
    // Reading and writing needs no permission of its own: that goes by the grade on the account.
    'local/ignite_forum:manage' => [
        'riskbitmask' => RISK_PERSONAL,
        'captype' => 'write',
        'contextlevel' => CONTEXT_SYSTEM,
        'archetypes' => ['manager' => CAP_ALLOW],
    ],
];
