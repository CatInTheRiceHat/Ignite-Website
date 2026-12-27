<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

function xmldb_local_ignite_signup_upgrade(int $oldversion): bool {
    if ($oldversion < 2026122701) {
        // 2.0.0 takes in Shared Email Sign-In, the Launch Gate and Staff Imports. Every switch keeps the position it had.
        $instant = get_config('local_ignite_signup', 'enabled');
        if ($instant !== false) {
            // This one used to say "without a confirmation email", so it turns around.
            set_config('confirmemail', $instant ? 0 : 1, 'local_ignite_signup');
            unset_config('enabled', 'local_ignite_signup');
        }
        foreach (['sharedemail' => ['local_ignite_sharedemail', 'enabled'], 'launchgate' => ['local_ignite_launchgate', 'enabled'],
                'staffuploads' => ['local_ignite_staffimports', 'enabled'],
                'mergesignups' => ['local_ignite_staffimports', 'mergesignups']] as $name => [$plugin, $old]) {
            $value = get_config($plugin, $old);
            if ($value !== false) {
                set_config($name, $value, 'local_ignite_signup');
            }
        }
        upgrade_plugin_savepoint(true, 2026122701, 'local', 'ignite_signup');
    }
    return true;
}
