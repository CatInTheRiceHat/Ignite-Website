<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

/** The page script may mark a person's own welcome as finished. Their number is not listed, so no browser can change it. */
function local_ignite_welcome_user_preferences(): array {
    return [
        \local_ignite_welcome\welcome::DONE => [
            'type' => PARAM_BOOL,
            'null' => NULL_NOT_ALLOWED,
            'default' => 0,
            'permissioncallback' => [\core_user::class, 'is_current_user'],
        ],
    ];
}
