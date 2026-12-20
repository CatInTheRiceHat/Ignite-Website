<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$definitions = [
    // The text of a lesson's Google file, so that Sol does not fetch it again for every question.
    'docs' => ['mode' => cache_store::MODE_APPLICATION, 'simplekeys' => true, 'ttl' => 6 * HOURSECS],
];
