<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$everyone = ['student' => CAP_ALLOW, 'teacher' => CAP_ALLOW, 'editingteacher' => CAP_ALLOW, 'manager' => CAP_ALLOW];
$capabilities = [
    // Read the comments under an activity.
    'local/ignite_comments:view' => [
        'captype' => 'read',
        'contextlevel' => CONTEXT_MODULE,
        'archetypes' => $everyone,
    ],
    // Write a comment or a reply, and upvote someone else's.
    'local/ignite_comments:post' => [
        'riskbitmask' => RISK_SPAM,
        'captype' => 'write',
        'contextlevel' => CONTEXT_MODULE,
        'archetypes' => $everyone,
    ],
    // Staff: see comments that are waiting or hidden, delete anyone's comment, and post without Sol reading it first.
    // These can be children's words that were kept from the class: give this to as few adults as possible.
    'local/ignite_comments:manage' => [
        'riskbitmask' => RISK_PERSONAL,
        'captype' => 'write',
        'contextlevel' => CONTEXT_MODULE,
        'archetypes' => ['editingteacher' => CAP_ALLOW, 'manager' => CAP_ALLOW],
    ],
];
