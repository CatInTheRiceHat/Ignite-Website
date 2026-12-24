<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_ignite_signup', get_string('pluginname', 'local_ignite_signup'));
    $settings->add(new admin_setting_configcheckbox('local_ignite_signup/enabled',
        get_string('enabled', 'local_ignite_signup'),
        get_string('enabled_desc', 'local_ignite_signup'), 1));
    $settings->add(new admin_setting_configcheckbox('local_ignite_signup/askdetails',
        get_string('askdetails', 'local_ignite_signup'),
        get_string('askdetails_desc', 'local_ignite_signup'), 1));
    $settings->add(new admin_setting_configtext('local_ignite_signup/finishedurl',
        get_string('finishedurl', 'local_ignite_signup'),
        get_string('finishedurl_desc', 'local_ignite_signup'), \local_ignite_signup\finish::PAGE, PARAM_URL));
    $ADMIN->add('localplugins', $settings);
}