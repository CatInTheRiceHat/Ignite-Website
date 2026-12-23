<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$observers = [
    // A person's posts go when their account does.
    ['eventname' => '\core\event\user_deleted', 'callback' => '\local_ignite_forum\board::user_deleted'],
];
