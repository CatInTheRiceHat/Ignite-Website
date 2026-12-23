<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$callbacks = [
    // After the Ignite plugin has put its own tabs in the bar, so that this one can stand among them.
    ['hook' => \core\hook\navigation\primary_extend::class,
        'callback' => '\local_ignite_forum\page::tab', 'priority' => 50],
];
