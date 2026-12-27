<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

function xmldb_local_ignite_emails_upgrade(int $oldversion): bool {
    global $DB;
    if ($oldversion < 2026122700) {
        // 1.0.0 takes in Ignite Welcome Emails. Its switches keep the position they had, and emails already lined up still go.
        // Who has had which email is kept under the old names on purpose, see mail::QUEUED.
        foreach (['welcome' => 'enabled', 'finish' => 'finish', 'finishsince' => 'finishsince'] as $name => $old) {
            $value = get_config('local_ignite_welcomemail', $old);
            if ($value !== false) {
                set_config($name, $value, 'local_ignite_emails');
            }
        }
        $DB->execute("UPDATE {task_adhoc} SET classname = :new, component = :component WHERE classname = :old",
            ['new' => '\\local_ignite_emails\\task\\send', 'component' => 'local_ignite_emails',
                'old' => '\\local_ignite_welcomemail\\task\\send']);
        upgrade_plugin_savepoint(true, 2026122700, 'local', 'ignite_emails');
    }
    return true;
}
