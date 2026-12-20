<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite Email Studio';
$string['studio'] = 'Email Studio';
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
$string['privacy:metadata'] = 'Email Studio keeps email templates and pictures for emails. It does not record who made or changed them, and it sends nothing.';
