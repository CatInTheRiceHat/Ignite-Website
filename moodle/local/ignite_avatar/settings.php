<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_ignite_avatar', get_string('pluginname', 'local_ignite_avatar'));
    if ($ADMIN->fulltree) {
        $settings->add(new admin_setting_configcheckbox('local_ignite_avatar/enabled',
            get_string('enabled', 'local_ignite_avatar'), get_string('enabled_desc', 'local_ignite_avatar'), 1));
        $settings->add(new admin_setting_configcheckbox('local_ignite_avatar/give',
            get_string('give', 'local_ignite_avatar'), get_string('give_desc', 'local_ignite_avatar'), 1));
        $settings->add(new admin_setting_configcheckbox('local_ignite_avatar/colors',
            get_string('colors', 'local_ignite_avatar'), get_string('colors_desc', 'local_ignite_avatar'), 0));
        $settings->add(new admin_setting_configtext('local_ignite_avatar/cofounders',
            get_string('cofounders', 'local_ignite_avatar'), get_string('cofounders_desc', 'local_ignite_avatar'), '', PARAM_SEQUENCE));
    }
    $ADMIN->add('localplugins', $settings);
}