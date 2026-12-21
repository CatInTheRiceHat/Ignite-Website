<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$callbacks = [
    // Right after any sign-in: the form, an emailed confirmation link, a new password.
    ['hook' => \core_user\hook\after_login_completed::class,
        'callback' => '\local_ignite_launchgate\gate::after_login'],
    // The login page a refused student is sent back to says why.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_launchgate\gate::login_notice'],
];
