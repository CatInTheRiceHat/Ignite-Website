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
