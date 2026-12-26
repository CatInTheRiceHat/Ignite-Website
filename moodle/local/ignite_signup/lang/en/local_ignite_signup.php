<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite Sign-Up';
$string['enabled'] = 'Create Accounts Without a Confirmation Email';
$string['enabled_desc'] = 'An account made on the sign-up page is ready straight away. No confirmation email is sent and '
    . 'there is no link to click, so nobody checks that the email address belongs to the person. Switch this off to go '
    . 'back to Moodle\'s confirmation email, which needs outgoing mail to be working.';
$string['askdetails'] = 'Ask Earlier Sign-Ups for Missing Details';
$string['askdetails_desc'] = 'An account made on the sign-up page that has left a required sign-up question empty, such as Grade '
    . 'or School, is sent to answer the sign-up questions after signing in, before any other page. So is an account made '
    . 'by signing in with Google. Staff-made accounts and site administrators are never asked.';
$string['finishedurl'] = 'Page After a Finished Sign-Up';
$string['finishedurl_desc'] = 'Where a person goes once a new account is ready: after the link in the confirmation email, or after '
    . 'the sign-up questions for an account made with Google or Microsoft. Google Ads counts sign-ups on this page. Leave it '
    . 'empty to stay on the Learning Hub.';
$string['details_title'] = 'Finish Your Account';
$string['details_intro'] = 'We added a few questions to sign-up after you made your account. Please answer them to keep going.';
$string['details_intro_new'] = 'Last step! Answer these quick questions and you\'re in.';
$string['details_required'] = 'Every question needs an answer.';
$string['details_media'] = 'Can Ignite share your work?';
$string['details_media_about'] = 'Work, screenshots and recordings (no last names) in newsletters, on our website and on social media.';
$string['details_save'] = 'Save and Continue';
$string['details_parent'] = 'Parent or Guardian';
$string['details_parent_desc'] = 'We need this for every student who is not in college or an adult.';
$string['details_parentname_missing'] = 'Please enter a parent or guardian\'s name.';
$string['details_parentrelationship_missing'] = 'Please choose one.';
$string['details_parentemail_missing'] = 'Please enter a parent or guardian\'s email.';
$string['details_parentemail_invalid'] = 'Please check this email address.';
$string['details_school_hint'] = 'Homeschool or none is okay';
$string['agreements_missed'] = 'Check this box to continue.';
$string['login_new'] = 'New here? Create an account first.';
$string['login_signup'] = 'Sign Up';
$string['provider_again'] = 'That didn\'t go through. Please choose Google or Microsoft again.';
$string['provider_signup'] = 'Sign Up with {$a}';
$string['provider_sharedemail'] = 'More than one account uses that email address. Please log in with your own username and password.';
$string['privacy:metadata'] = 'This plugin stores no personal data of its own. Accounts are stored by Moodle core.';