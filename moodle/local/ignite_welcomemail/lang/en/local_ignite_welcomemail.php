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
$string['finish'] = 'Send the Finish Your Account Email';
$string['finish_desc'] = 'Someone who made an account with Google or Microsoft and stopped before the sign-up questions gets one '
    . 'reminder, a day after they signed up, if they still have not finished. Nobody gets it twice, and staff never get it. While '
    . 'this is off nothing is sent. When it is switched on again, people who signed up meanwhile and are still not finished get theirs.';
$string['task'] = 'Send a new student\'s welcome emails';
$string['task:finish'] = 'Send the Finish Your Account emails';
$string['privacy:finish'] = 'When the reminder to finish signing up was sent.';
$string['privacy:queued'] = 'When the welcome emails were lined up for this person.';
$string['privacy:student'] = 'When the student welcome email was sent.';
$string['privacy:parent'] = 'When the parent or guardian welcome email was sent.';
