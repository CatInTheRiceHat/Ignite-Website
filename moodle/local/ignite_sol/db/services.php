<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$functions = [
    'local_ignite_sol_ask' => [
        'classname' => 'local_ignite_sol\external\ask',
        'methodname' => 'execute',
        'description' => 'Ask Sol about the lesson the signed-in student has open.',
        'type' => 'write',
        'ajax' => true,
        'capabilities' => 'local/ignite_sol:use',
    ],
    'local_ignite_sol_acknowledge' => [
        'classname' => 'local_ignite_sol\external\acknowledge',
        'methodname' => 'execute',
        'description' => 'Record that the signed-in student has read what Sol is and that chats are saved.',
        'type' => 'write',
        'ajax' => true,
        'capabilities' => 'local/ignite_sol:use',
    ],
];
