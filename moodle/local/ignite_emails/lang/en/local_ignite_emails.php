<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite Emails';
$string['studio'] = 'Email Studio';
$string['studio_desc'] = 'Design Ignite’s emails. Templates and pictures are shared by the team.';
$string['studio_open'] = 'Open Email Studio';
$string['heading_automatic'] = 'Automatic Emails';
$string['ignite_emails:manage'] = 'Design Ignite’s emails in Email Studio';
$string['back'] = 'Site administration';
$string['opening'] = 'Opening Email Studio…';
$string['needsscript'] = 'Email Studio needs JavaScript. Turn it on in your browser, then reload this page.';
$string['missingapp'] = 'Email Studio’s files are missing from this plugin. Build them with “npm run build:moodle-emails” in the Ignite website project, then copy the plugin to the server again.';
$string['badaction'] = 'Email Studio asked for something this version of the plugin does not know. Reload the page and try again.';
$string['badtemplate'] = 'That template could not be read, so it was not saved. Reload the page and try again.';
$string['templatetoolarge'] = 'That template is too large to save. Take out some blocks, or split it into two emails.';
$string['conflict'] = 'Someone else has saved this template since you opened it. To keep your changes, use Duplicate, then reload the page to see theirs.';
$string['badpicture'] = 'That file could not be read as a picture. Use a PNG, JPG or GIF.';
$string['picturetoolarge'] = 'That picture is over 4 MB. Export a smaller copy and try again.';
$string['pictureinuse'] = 'That picture is used in “{$a}”. Replace it there first, then remove it.';
$string['welcome'] = 'Send the Welcome Emails';
$string['welcome_desc'] = 'The first time a student is let in to the Hub, they get the student welcome email, and the parent or '
    . 'guardian on their account gets the parent one. Each is sent once, within a few minutes. Nothing goes out before the '
    . 'launch time on the login page, and staff never get one. While this is off nothing is sent, and a student who signs in '
    . 'meanwhile gets the emails the next time they sign in after it is switched on.';
$string['finish'] = 'Send the Finish Your Account Email';
$string['finish_desc'] = 'Someone who made an account with Google or Microsoft and stopped before the sign-up questions gets one '
    . 'reminder, an hour after they signed up, if they still have not finished. Nobody gets it twice, and staff never get it. While '
    . 'this is off nothing is sent. When it is switched on again, people who signed up meanwhile and are still not finished get theirs.';
$string['task'] = 'Send a new student\'s welcome emails';
$string['task:finish'] = 'Send the Finish Your Account emails';
$string['certificate'] = 'Send the Course Completion Email';
$string['certificate_desc'] = 'A student who finishes every activity in a course, with a final grade of 70% or higher, gets one email with their certificate attached. If work they handed in is still waiting for a grade, the email waits for it. Needs Certificates to be on in the Ignite plugin.';
$string['task:certificates'] = 'Send the course completion emails';
$string['privacy:certificate'] = 'When the certificate for a course was emailed to this person. The course’s id is at the end of the name.';
$string['privacy:finish'] = 'When the reminder to finish signing up was sent.';
$string['privacy:queued'] = 'When the welcome emails were lined up for this person.';
$string['privacy:student'] = 'When the student welcome email was sent.';
$string['privacy:parent'] = 'When the parent or guardian welcome email was sent.';
