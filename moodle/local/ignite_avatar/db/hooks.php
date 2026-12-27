<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$callbacks = [
    ['hook' => \core\hook\output\before_http_headers::class,
        'callback' => '\local_ignite_avatar\places::defaults'],
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite_avatar\places::footer'],
];