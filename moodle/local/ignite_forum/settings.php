<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_ignite_forum', get_string('pluginname', 'local_ignite_forum'));
    if ($ADMIN->fulltree) {
        $settings->add(new admin_setting_configcheckbox('local_ignite_forum/enabled',
            get_string('enabled', 'local_ignite_forum'), get_string('enabled_desc', 'local_ignite_forum'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_forum/emails',
            get_string('emails', 'local_ignite_forum'), get_string('emails_desc', 'local_ignite_forum'), 0));
        $settings->add(new admin_setting_configtextarea('local_ignite_forum/adults',
            get_string('adults', 'local_ignite_forum'), get_string('adults_desc', 'local_ignite_forum'), '', PARAM_RAW, 60, 4));
    }
    $ADMIN->add('localplugins', $settings);
}
