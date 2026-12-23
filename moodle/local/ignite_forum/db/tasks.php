<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$tasks = [
    ['classname' => 'local_ignite_forum\task\remind', 'blocking' => 0, 'minute' => '*/15', 'hour' => '*', 'day' => '*',
        'month' => '*', 'dayofweek' => '*'],
];
