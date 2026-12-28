<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

if (has_capability('local/ignite_emails:manage', context_system::instance())) {
    // Site administration → Server → Email, beside Moodle's own mail settings.
    $ADMIN->add($ADMIN->locate('email') ? 'email' : 'server', new admin_externalpage('local_ignite_emails',
        get_string('studio', 'local_ignite_emails'), new moodle_url('/local/ignite_emails/index.php'),
        'local/ignite_emails:manage'));
}

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_ignite_emails_settings', get_string('pluginname', 'local_ignite_emails'));
    if ($ADMIN->fulltree) {
        $name = static fn(string $key): string => get_string($key, 'local_ignite_emails');
        $settings->add(new admin_setting_heading('local_ignite_emails/studio', $name('studio'),
            html_writer::tag('p', $name('studio_desc')) . html_writer::link(new moodle_url('/local/ignite_emails/index.php'),
                $name('studio_open'), ['class' => 'btn btn-primary'])));
        $settings->add(new admin_setting_heading('local_ignite_emails/automatic', $name('heading_automatic'), ''));
        // Off until someone at Ignite decides the emails may go out.
        $settings->add(new admin_setting_configcheckbox('local_ignite_emails/welcome', $name('welcome'), $name('welcome_desc'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_emails/finish', $name('finish'), $name('finish_desc'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_emails/certificate', $name('certificate'), $name('certificate_desc'), 0));
    }
    $ADMIN->add('localplugins', $settings);
}
