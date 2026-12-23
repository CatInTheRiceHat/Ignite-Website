<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

/** Moodle calls this on every page that needs a sign-in, once the person is let in. */
function local_ignite_welcomemail_after_require_login($courseorid, $autologinguest, $cm, $setwantsurltome, $preventredirect): void {
    if (class_exists(\local_ignite_welcomemail\mail::class)) {
        \local_ignite_welcomemail\mail::arrived();
    }
}
