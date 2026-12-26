<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_ignite_welcomemail', get_string('pluginname', 'local_ignite_welcomemail'));
    if ($ADMIN->fulltree) {
        // Off until someone at Ignite decides the emails may go out.
        $settings->add(new admin_setting_configcheckbox('local_ignite_welcomemail/enabled',
            get_string('enabled', 'local_ignite_welcomemail'), get_string('enabled_desc', 'local_ignite_welcomemail'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_welcomemail/finish',
            get_string('finish', 'local_ignite_welcomemail'), get_string('finish_desc', 'local_ignite_welcomemail'), 0));
    }
    $ADMIN->add('localplugins', $settings);
}
