<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$tasks = [
    // A picture is drawn again as soon as its owner opens a page. This catches everyone else, such as after new artwork.
    // It also gives a Sol to people who have just joined a Campfire team and have no picture.
    ['classname' => 'local_ignite_avatar\task\redraw', 'blocking' => 0, 'minute' => '*/5', 'hour' => '*',
        'day' => '*', 'month' => '*', 'dayofweek' => '*'],
];