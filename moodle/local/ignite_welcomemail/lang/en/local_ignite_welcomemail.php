<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite Welcome Emails';
$string['enabled'] = 'Send the Welcome Emails';
$string['enabled_desc'] = 'The first time a student is let in to the Hub, they get the student welcome email, and the parent or '
    . 'guardian on their account gets the parent one. Each is sent once, within a few minutes. Nothing goes out before the '
    . 'launch time on the login page, and staff never get one. While this is off nothing is sent, and a student who signs in '
    . 'meanwhile gets the emails the next time they sign in after it is switched on.';
$string['task'] = 'Send a new student\'s welcome emails';
$string['privacy:queued'] = 'When the welcome emails were lined up for this person.';
$string['privacy:student'] = 'When the student welcome email was sent.';
$string['privacy:parent'] = 'When the parent or guardian welcome email was sent.';
