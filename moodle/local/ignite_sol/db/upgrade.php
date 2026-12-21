<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.

defined('MOODLE_INTERNAL') || die();

/** Steps that bring an older install of the plugin up to date. */
function xmldb_local_ignite_sol_upgrade($oldversion) {
    if ($oldversion < 2026122002) {
        // Students are no longer held to a number of messages a day, so the 30 a day saved by the first install goes.
        // Staff can still enter a number in the settings afterwards.
        set_config('dailylimit', 0, 'local_ignite_sol');
        upgrade_plugin_savepoint(true, 2026122002, 'local', 'ignite_sol');
    }
    return true;
}
