<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

function xmldb_local_ignite_comments_upgrade(int $oldversion): bool {
    global $DB;
    $dbman = $DB->get_manager();
    if ($oldversion < 2026122200) {
        // When a comment's writer last changed its words, and how many changes are in that run of them.
        $table = new xmldb_table('local_ignite_comments');
        $field = new xmldb_field('timeedited', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL, null, '0', 'timemodified');
        if (!$dbman->field_exists($table, $field)) {
            $dbman->add_field($table, $field);
        }
        $field = new xmldb_field('edits', XMLDB_TYPE_INTEGER, '4', null, XMLDB_NOTNULL, null, '0', 'timeedited');
        if (!$dbman->field_exists($table, $field)) {
            $dbman->add_field($table, $field);
        }
        upgrade_plugin_savepoint(true, 2026122200, 'local', 'ignite_comments');
    }
    if ($oldversion < 2026122700) {
        // Sol's answers: which comment each one is for.
        $table = new xmldb_table('local_ignite_comments');
        $field = new xmldb_field('solto', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL, null, '0', 'edits');
        if (!$dbman->field_exists($table, $field)) {
            $dbman->add_field($table, $field);
        }
        upgrade_plugin_savepoint(true, 2026122700, 'local', 'ignite_comments');
    }
    return true;
}
