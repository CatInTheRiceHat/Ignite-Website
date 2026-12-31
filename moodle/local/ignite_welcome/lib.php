<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

/**
 * The page script may mark a person's own welcome as finished, put an announcement away, and clear a note staff left them. Their number is not listed,
 * so no browser can change it.
 */
function local_ignite_welcome_user_preferences(): array {
    return [
        \local_ignite_welcome\welcome::DONE => [
            'type' => PARAM_BOOL,
            'null' => NULL_NOT_ALLOWED,
            'default' => 0,
            'permissioncallback' => [\core_user::class, 'is_current_user'],
        ],
        \local_ignite_welcome\welcome::NEWS => [
            'type' => PARAM_ALPHA,
            'null' => NULL_NOT_ALLOWED,
            'default' => '',
            'permissioncallback' => [\core_user::class, 'is_current_user'],
        ],
    ] + array_fill_keys([\local_ignite_welcome\welcome::STOP, \local_ignite_welcome\welcome::NOTE], [
        'type' => PARAM_TEXT,
        'null' => NULL_NOT_ALLOWED,
        'default' => '',
        // Whatever a browser sends, the note is only ever cleared. Staff write it on the server.
        'cleancallback' => static fn(): string => '',
        'permissioncallback' => [\core_user::class, 'is_current_user'],
    ]);
}
