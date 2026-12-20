<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$functions = [
    'local_ignite_emails_request' => [
        'classname' => 'local_ignite_emails\external\request',
        'methodname' => 'execute',
        'description' => 'Read and save the shared Email Studio library: templates and uploaded pictures. It never sends email.',
        'type' => 'write',
        'ajax' => true,
        'capabilities' => 'local/ignite_emails:manage',
    ],
];
