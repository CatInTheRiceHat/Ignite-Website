<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

function xmldb_local_ignite_avatar_upgrade($oldversion): bool {
    global $DB;
    if ($oldversion < 2026122702) {
        $table = new xmldb_table('local_ignite_avatar');
        $field = new xmldb_field('skin', XMLDB_TYPE_CHAR, '20', null, XMLDB_NOTNULL, null, 'campfire', 'colors');
        if (!$DB->get_manager()->field_exists($table, $field)) {
            $DB->get_manager()->add_field($table, $field);
        }
        upgrade_plugin_savepoint(true, 2026122702, 'local', 'ignite_avatar');
    }
    return true;
}
