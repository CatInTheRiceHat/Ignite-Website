<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_ignite_comments', get_string('pluginname', 'local_ignite_comments'));
    if ($ADMIN->fulltree) {
        $settings->add(new admin_setting_configcheckbox('local_ignite_comments/enabled',
            get_string('enabled', 'local_ignite_comments'), get_string('enabled_desc', 'local_ignite_comments'), 0));
        $types = [];
        foreach (core_component::get_plugin_list('mod') as $name => $directory) {
            $types[$name] = get_string('modulename', 'mod_' . $name);
        }
        core_collator::asort($types);
        $settings->add(new admin_setting_configmulticheckbox('local_ignite_comments/skipped',
            get_string('skipped', 'local_ignite_comments'), get_string('skipped_desc', 'local_ignite_comments'),
            array_fill_keys(\local_ignite_comments\thread::SKIPPED, 1), $types));
        $settings->add(new admin_setting_configtextarea('local_ignite_comments/tags',
            get_string('tags', 'local_ignite_comments'), get_string('tags_desc', 'local_ignite_comments'), '', PARAM_RAW, 60, 6));
    }
    $ADMIN->add('localplugins', $settings);
}