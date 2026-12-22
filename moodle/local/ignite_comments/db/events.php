<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$observers = [
    // Comments go when their writer, their activity or their course does.
    ['eventname' => '\core\event\user_deleted', 'callback' => '\local_ignite_comments\thread::user_deleted'],
    ['eventname' => '\core\event\course_module_deleted', 'callback' => '\local_ignite_comments\thread::module_deleted'],
    ['eventname' => '\core\event\course_deleted', 'callback' => '\local_ignite_comments\thread::course_deleted'],
];
