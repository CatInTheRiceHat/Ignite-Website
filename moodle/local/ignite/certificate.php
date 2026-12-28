<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.

/** Opens the signed-in person's certificate for a course they have finished. */
require(__DIR__ . '/../../config.php');

$course = get_course(required_param('id', PARAM_INT));
require_login(null, false);
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/certificate.php', ['id' => $course->id]);

$file = isguestuser() ? [] : \local_ignite\certificate::file($course);
if (!$file) {
    redirect(new moodle_url('/my/'), get_string('certificate_notyet', 'local_ignite'), null, \core\output\notification::NOTIFY_INFO);
}
send_file($file['content'], $file['name'], 0, 0, true, false, 'application/pdf');
