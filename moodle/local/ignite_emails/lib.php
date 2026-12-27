<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

/**
 * Serve a picture uploaded in Email Studio. There is no sign-in check on purpose: these pictures are
 * shown inside emails, and an inbox cannot sign in to Moodle. Only staff with the Email Studio
 * permission can add one, and only real PNG, JPG and GIF files are ever stored.
 */
function local_ignite_emails_pluginfile($course, $cm, $context, $filearea, $args, $forcedownload, array $options = []) {
    if ($context->contextlevel != CONTEXT_SYSTEM || $filearea !== \local_ignite_emails\library::FILEAREA || count($args) !== 2) {
        return false;
    }
    $file = get_file_storage()->get_file($context->id, \local_ignite_emails\library::COMPONENT, $filearea,
        (int)$args[0], '/', (string)$args[1]);
    if (!$file || $file->is_directory()) {
        return false;
    }
    // These are open to anyone, so a browser is told to treat the file as the picture it is and nothing else.
    if (!headers_sent()) {
        header('X-Content-Type-Options: nosniff');
    }
    // A month in caches: a picture's address changes whenever its file does.
    send_stored_file($file, 2592000, 0, false, $options);
}

/** Moodle calls this on every page that needs a sign-in, once the person is let in. A student's first visit lines up the welcome emails. */
function local_ignite_emails_after_require_login($courseorid, $autologinguest, $cm, $setwantsurltome, $preventredirect): void {
    if (class_exists(\local_ignite_emails\mail::class)) {
        \local_ignite_emails\mail::arrived();
    }
}
