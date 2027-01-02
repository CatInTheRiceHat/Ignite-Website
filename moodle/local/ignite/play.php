<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.

/** The way into Second Life, the daily game on the Ignite website: sign in if needed, then play. */
require_once(__DIR__ . '/../../config.php');
require_login(null, false);
$PAGE->set_url(new moodle_url('/local/ignite/play.php'));
$PAGE->set_context(context_system::instance());
\local_ignite\second_life::play();
