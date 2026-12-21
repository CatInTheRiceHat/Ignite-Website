<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite launch gate';
$string['enabled'] = 'Only staff can sign in before launch';
$string['enabled_desc'] = 'Until the launch time on the login page, an account gets in only if it is a site administrator '
    . 'or has a manager, course developer or teacher role somewhere on the site (a mentor counts as a teacher). Anyone else '
    . 'is signed out again and told when student access opens; creating an account still works. This covers the login '
    . 'form, people who were already signed in, and the Moodle app. Administrators can still use "Log in as" to see the '
    . 'site as a student.';
$string['studentslocked'] = 'Student access opens on {$a}. Your account is ready, so come back then! '
    . 'Ignite staff: ask an Ignite administrator to add your staff role.';
$string['status_locked'] = 'Right now only staff can sign in. Students are let in from {$a}, the launch time on the login page.';
$string['status_open'] = 'The launch time on the login page ({$a}) has passed, so everyone can sign in.';
$string['status_off'] = 'Switched off, so everyone can sign in. The launch time on the login page is {$a}.';
$string['status_nolaunch'] = 'The login page has no launch time, so everyone can sign in.';
$string['privacy:metadata'] = 'This plugin stores no personal data. It reads role assignments that Moodle core stores.';
