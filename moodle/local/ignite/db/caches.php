<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$definitions = [
    // How many unknown invite codes an internet address has tried in the last hour. The address itself is not kept.
    'referraltries' => ['mode' => cache_store::MODE_APPLICATION, 'simplekeys' => true, 'simpledata' => true, 'ttl' => 3600],
    // How often an internet address has asked for a parent's private link in the last hour.
    'familytries' => ['mode' => cache_store::MODE_APPLICATION, 'simplekeys' => true, 'simpledata' => true, 'ttl' => 3600],
];
