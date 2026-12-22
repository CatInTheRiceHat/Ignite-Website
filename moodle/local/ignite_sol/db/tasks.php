<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$tasks = [[
    'classname' => '\local_ignite_sol\task\cleanup', 'blocking' => 0,
    'minute' => '17', 'hour' => '3', 'day' => '*', 'month' => '*', 'dayofweek' => '*',
], [
    // Monday, 14:00 on the server's clock, which is early morning on the US west coast when the server keeps UTC.
    'classname' => '\local_ignite_sol\task\weekly_summary', 'blocking' => 0,
    'minute' => '0', 'hour' => '14', 'day' => '*', 'month' => '*', 'dayofweek' => '1',
]];
