<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

/** Someone who changed their Campfire team gets their Sol in the new team's colours, before the page is drawn. */
function local_ignite_avatar_after_require_login($courseorid, $autologinguest, $cm, $setwantsurltome, $preventredirect): void {
    \local_ignite_avatar\avatar::keep_current();
}

/** The Sol card on a person's own profile. */
function local_ignite_avatar_myprofile_navigation(\core_user\output\myprofile\tree $tree, $user, $iscurrentuser, $course): void {
    \local_ignite_avatar\places::profile($tree, (bool)$iscurrentuser, $course ?: null);
}

/** The photo a person had before Sol, for the person themselves. */
function local_ignite_avatar_pluginfile($course, $cm, $context, $filearea, $args, $forcedownload, array $options = []): bool {
    global $USER;
    require_login();
    if ($context->contextlevel !== CONTEXT_USER || $filearea !== 'photo' || (int)$context->instanceid !== (int)$USER->id) {
        return false;
    }
    $file = get_file_storage()->get_file($context->id, 'local_ignite_avatar', 'photo', 0, '/', (string)end($args));
    if (!$file || $file->is_directory()) {
        return false;
    }
    send_stored_file($file, 0, 0, $forcedownload, $options);
}
