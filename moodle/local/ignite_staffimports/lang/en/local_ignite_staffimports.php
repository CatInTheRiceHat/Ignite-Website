<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite staff imports';
$string['enabled'] = 'Default staff uploads to Course Developer';
$string['enabled_desc'] = 'For new accounts created by Upload users CSV rows with no role, course, category, or cohort assignment, '
    . 'assign Course Developer after the upload completes. Existing roles and explicit CSV assignments take precedence. '
    . 'Public sign-ups and accounts created outside Upload users are not affected.';
$string['mergesignups'] = 'Connect repeat sign-ups to unused accounts';
$string['mergesignups_desc'] = 'When someone signs up with the same first and last name as exactly one staff-made account '
    . 'that has never been signed in to, give that account the new email address and password instead of creating a second '
    . 'account. The match is by name only, so anyone who types that name receives the account. Administrator accounts and '
    . 'accounts that have been used are never connected. Site administrators are notified each time.';
$string['messageprovider:signupmerged'] = 'A sign-up was connected to an existing account';
$string['signupmerged_title'] = 'Your account is ready';
$string['signupmerged_notice'] = 'You already have an Ignite Learning account, so we connected it to {$a} instead of making '
    . 'a second one. Continue to log in with that email address and the password you just chose.';
$string['signupmerged_subject'] = 'Sign-up connected to {$a->name}\'s existing account';
$string['signupmerged_body'] = 'Someone signed up as {$a->name}, which matches an account that had never been signed in to '
    . '(username {$a->username}). No second account was created. The existing account now uses the email address and password '
    . 'from the sign-up.' . "\n\n" . 'Previous email: {$a->old}' . "\n" . 'New email: {$a->new}' . "\n\n"
    . 'If this was not {$a->name}, change the email address back and reset the password from the account\'s profile.';
$string['privacy:metadata'] ='This plugin stores no personal data of its own. '
    . 'Role assignments and their audit events are stored by Moodle core.';
