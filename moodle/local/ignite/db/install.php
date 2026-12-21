<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

function xmldb_local_ignite_install(): void {
    set_config('xpstart', time(), 'local_ignite');
    \local_ignite\installation::seed_houses();
    // The account menu keeps Profile and Grades, as the upgrade to 0.15.0 leaves it on an existing site.
    $menu = (string)get_config('core', 'customusermenuitems');
    if (($trimmed = \local_ignite\navigation::menu_setting($menu)) !== $menu) {
        set_config('customusermenuitems', $trimmed);
    }
}
