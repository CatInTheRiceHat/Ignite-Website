<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_ignite_signup', get_string('pluginname', 'local_ignite_signup'));
    if ($ADMIN->fulltree) {
        $name = static fn(string $key): string => get_string($key, 'local_ignite_signup');
        $switch = static fn(string $key): admin_setting_configcheckbox => new admin_setting_configcheckbox(
            'local_ignite_signup/' . $key, $name($key), $name($key . '_desc'), 1);

        $settings->add(new admin_setting_heading('local_ignite_signup/accounts', $name('heading_accounts'), ''));
        $settings->add($switch('confirmemail'));
        $settings->add($switch('askdetails'));
        $settings->add(new admin_setting_configcheckbox('local_ignite_signup/homefirst', $name('homefirst'), $name('homefirst_desc'), 0));
        $settings->add(new admin_setting_configtext('local_ignite_signup/finishedurl', $name('finishedurl'),
            $name('finishedurl_desc'), \local_ignite_signup\finish::PAGE, PARAM_URL));

        // Says what the launch gate is doing right now.
        $settings->add(new admin_setting_heading('local_ignite_signup/signin', $name('heading_signin'),
            \local_ignite_signup\gate::status()));
        $settings->add($switch('sharedemail'));
        $settings->add($switch('launchgate'));

        $settings->add(new admin_setting_heading('local_ignite_signup/staff', $name('heading_staff'), ''));
        $settings->add($switch('staffuploads'));
        $settings->add($switch('mergesignups'));
    }
    $ADMIN->add('localplugins', $settings);
}
