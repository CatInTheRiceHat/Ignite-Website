<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

/** Moodle calls this once the public sign-up form is valid, before it creates the account. */
function local_ignite_staffimports_post_signup_requests($data): void {
    \local_ignite_staffimports\signup_merge::handle($data);
}
