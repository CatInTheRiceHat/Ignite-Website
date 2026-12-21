<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$callbacks = [
    // Before the login page reads its form: an email that several accounts share becomes the one username the password fits.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_sharedemail\resolver::before_login'],
];
