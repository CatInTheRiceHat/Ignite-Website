<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite shared email sign-in';
$string['enabled'] = 'Sign in by email when accounts share an address';
$string['enabled_desc'] = 'Moodle signs someone in by email only when one account has that address. With this on, when a few '
    . 'accounts share an address (brothers and sisters on a parent\'s email), the login page tries the typed password on each '
    . 'and signs in the one account it fits. When it fits none of them, or more than one, the usual "Invalid login" message '
    . 'shows and they sign in with their username. The page never says which of the two happened, because that would tell '
    . 'one child that their password is also their brother\'s or sister\'s. This needs Moodle\'s "Allow log in via email" '
    . 'setting and stands aside while the login page has a CAPTCHA. The Moodle app is not covered.';
$string['privacy:metadata'] = 'This plugin stores no personal data. It reads the accounts that Moodle core stores.';
