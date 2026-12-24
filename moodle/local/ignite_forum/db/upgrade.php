<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

function xmldb_local_ignite_forum_upgrade(int $oldversion): bool {
    global $DB;
    $dbman = $DB->get_manager();
    if ($oldversion < 2026122301) {
        // A room for college students and adults beside the high school one. Everything written before is in the high school room.
        $table = new xmldb_table('local_ignite_forum');
        $field = new xmldb_field('room', XMLDB_TYPE_CHAR, '10', null, XMLDB_NOTNULL, null, 'high', 'parent');
        if (!$dbman->field_exists($table, $field)) {
            $dbman->add_field($table, $field);
        }
        upgrade_plugin_savepoint(true, 2026122301, 'local', 'ignite_forum');
    }
    return true;
}
