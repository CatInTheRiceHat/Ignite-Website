<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$functions = [
    'local_ignite_avatar_save' => [
        'classname' => 'local_ignite_avatar\external\save',
        'methodname' => 'execute',
        'description' => 'Save what the signed-in person\'s Sol wears and draw it as their profile picture.',
        'type' => 'write',
        'ajax' => true,
        'capabilities' => 'moodle/user:editownprofile',
    ],
    'local_ignite_avatar_remove' => [
        'classname' => 'local_ignite_avatar\external\remove',
        'methodname' => 'execute',
        'description' => 'Stop using Sol as the signed-in person\'s profile picture and bring back the photo they had before.',
        'type' => 'write',
        'ajax' => true,
        'capabilities' => 'moodle/user:editownprofile',
    ],
];
