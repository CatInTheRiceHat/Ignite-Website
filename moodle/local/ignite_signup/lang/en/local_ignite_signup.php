<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite Sign-Up';
$string['heading_accounts'] = 'New Accounts';
$string['heading_signin'] = 'Signing In';
$string['heading_staff'] = 'Staff Accounts';
$string['confirmemail'] = 'Create Accounts With Confirmation Email';
$string['confirmemail_desc'] = 'Someone who signs up with an email address has to click a link we email them before they can log in. Unchecked, no '
    . 'email is sent and the account is ready straight away, so nobody checks that the address belongs to the person. This needs '
    . 'outgoing mail to be working.';
$string['askdetails'] = 'Ask Earlier Sign-Ups for Missing Details';
$string['askdetails_desc'] = 'An account made on the sign-up page that has left a required sign-up question empty, such as Grade '
    . 'or School, is sent to answer the sign-up questions after signing in, before any other page. So is an account made '
    . 'by signing in with Google. Staff-made accounts and site administrators are never asked.';
$string['finishedurl'] = 'Page After a Finished Sign-Up';
$string['finishedurl_desc'] = 'Where a person goes once a new account is ready: after the link in the confirmation email, or after '
    . 'the sign-up questions for an account made with Google or Microsoft. Google Ads counts sign-ups on this page. Leave it '
    . 'empty to stay on the Learning Hub.';
$string['homefirst'] = 'Google and Microsoft Sign-Ups See Home First';
$string['homefirst_desc'] = 'A new account made with Google or Microsoft goes straight to Home and can look at the courses. '
    . 'Finish Your Account comes up when they press Enroll or open anything else, and then takes them on to it. '
    . 'Off: it comes up right after they sign in.';
$string['details_first'] = 'Please finish your account first.';
$string['details_title'] = 'Finish Your Account';
$string['details_intro'] = 'We added a few questions to sign-up after you made your account. Please answer them to keep going.';
$string['details_intro_new'] = 'Last step! Answer these quick questions and you\'re in.';
$string['details_intro_again'] = 'We changed our list of grades, so please pick yours again.';
$string['details_required'] = 'Every question needs an answer.';
$string['details_required_code'] = 'Every question needs an answer, except the referral code.';
$string['details_media'] = 'Can Ignite share your work?';
$string['details_media_about'] = 'Work, screenshots and recordings (no last names) in newsletters, on our website and on social media.';
$string['details_save'] = 'Save and Continue';
$string['details_parent'] = 'Parent or Guardian';
$string['details_parent_desc'] = 'We need this for every student who is not in college or an adult.';
$string['details_parentname_missing'] = 'Please enter a parent or guardian\'s name.';
$string['details_parentrelationship_missing'] = 'Please choose one.';
$string['details_parentemail_missing'] = 'Please enter a parent or guardian\'s email.';
$string['details_parentemail_invalid'] = 'Please check this email address.';
$string['details_parentemail_same'] = 'That\'s your email. Enter your parent or guardian\'s email.';
$string['details_school_hint'] = 'Homeschool or none is okay';
$string['code_box'] = 'Referral Code (Optional)';
$string['code_hint'] = '6 digits';
$string['code_wrong'] = 'We couldn\'t find this code. Check it, or leave this box empty.';
$string['agreements_missed'] = 'Check this box to continue.';
$string['agreements_title'] = 'Before You Continue';
$string['agreements_all'] = 'I agree to:';
$string['sent_title'] = 'Check Your Email';
$string['sent_link'] = 'We sent a link to <strong>{$a}</strong>. Open it to finish making your account.';
$string['sent_help'] = 'Can\'t find it? Look in your spam folder, or write to <a href="mailto:contact@ignitefindyourfire.org">contact@ignitefindyourfire.org</a>.';
$string['sent_back'] = 'Back to Log In';
$string['login_new'] = 'New here? Create an account first.';
$string['provider_again'] = 'That didn\'t go through. Please choose Google or Microsoft again.';
$string['provider_signup'] = 'Sign Up with {$a}';
$string['provider_sharedemail'] = 'More than one account uses that email address. Please log in with your own username and password.';
$string['sharedemail'] = 'Sign In by Email When Accounts Share an Address';
$string['sharedemail_desc'] = 'Moodle signs someone in by email only when one account has that address. With this on, when a few '
    . 'accounts share an address (brothers and sisters on a parent\'s email), the login page tries the typed password on each '
    . 'and signs in the one account it fits. When it fits none of them, or more than one, the usual "Invalid login" message '
    . 'shows and they sign in with their username. The page never says which of the two happened, because that would tell '
    . 'one child that their password is also their brother\'s or sister\'s. This needs Moodle\'s "Allow log in via email" '
    . 'setting and stands aside while the login page has a CAPTCHA. The Moodle app is not covered.';
$string['launchgate'] = 'Only Staff Can Sign In Before Launch';
$string['launchgate_desc'] = 'Until the launch time on the login page, an account gets in only if it is a site administrator '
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
$string['staffuploads'] = 'Default Staff Uploads to Course Developer';
$string['staffuploads_desc'] = 'For new accounts created by Upload users CSV rows with no role, course, category, or cohort assignment, '
    . 'assign Course Developer after the upload completes. Existing roles and explicit CSV assignments take precedence. '
    . 'Public sign-ups and accounts created outside Upload users are not affected.';
$string['mergesignups'] = 'Connect Repeat Sign-Ups to Unused Accounts';
$string['mergesignups_desc'] = 'When someone signs up with the same first and last name as exactly one staff-made account '
    . 'that has never been signed in to, give that account the new email address and password instead of creating a second '
    . 'account. The match is by name only, so anyone who types that name receives the account. Administrator accounts and '
    . 'accounts that have been used are never connected. Site administrators are notified each time.';
$string['messageprovider:signupmerged'] = 'A sign-up was connected to an existing account';
$string['signupmerged_title'] = 'Your Account Is Ready';
$string['signupmerged_notice'] = 'You already have an Ignite Learning account, so we connected it to {$a} instead of making '
    . 'a second one. Continue to log in with that email address and the password you just chose.';
$string['signupmerged_subject'] = 'Sign-up connected to {$a->name}\'s existing account';
$string['signupmerged_body'] = 'Someone signed up as {$a->name}, which matches an account that had never been signed in to '
    . '(username {$a->username}). No second account was created. The existing account now uses the email address and password '
    . 'from the sign-up.' . "\n\n" . 'Previous email: {$a->old}' . "\n" . 'New email: {$a->new}' . "\n\n"
    . 'If this was not {$a->name}, change the email address back and reset the password from the account\'s profile.';
$string['privacy:metadata'] = 'This plugin stores no personal data of its own. Accounts, role assignments and their records are stored by Moodle core.';
