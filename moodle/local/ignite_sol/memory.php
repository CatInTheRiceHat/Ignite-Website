<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Where a student turns Sol's memory on or off, from their Preferences.
require(__DIR__ . '/../../config.php');

use local_ignite_sol\{memory, past, progress};

require_login(null, false);
$preferences = new moodle_url('/user/preferences.php');
if (isguestuser() || !memory::offered()) {
    redirect($preferences);
}
$name = static fn(string $key): string => get_string($key, 'local_ignite_sol', local_ignite_sol\task\cleanup::days());
$PAGE->set_url('/local/ignite_sol/memory.php');
$PAGE->set_context(context_user::instance($USER->id));
$PAGE->set_pagelayout('admin');
$PAGE->set_title($name('memory'));
$PAGE->set_heading(fullname($USER));
$PAGE->navbar->includesettingsbase = false;
$PAGE->navbar->ignore_active();
$PAGE->navbar->add(get_string('preferences'), $preferences);
$PAGE->navbar->add($name('memory'));

$form = new local_ignite_sol\form\memory();
$form->set_data(['memory' => (int)memory::on((int)$USER->id)]);
if ($form->is_cancelled()) {
    redirect($preferences);
}
if ($choice = $form->get_data()) {
    memory::choose((bool)$choice->memory);
    redirect($preferences, get_string('changessaved'), null, \core\output\notification::NOTIFY_SUCCESS);
}

echo $OUTPUT->header();
echo $OUTPUT->heading($name('memory'));
$points = array_filter([past::enabled() ? $name('memory_past') : '', progress::enabled() ? $name('memory_progress') : '']);
echo html_writer::tag('p', s($name('memory_on')));
echo html_writer::alist(array_map('s', $points));
echo html_writer::tag('p', s($name('memory_off')));
$form->display();
echo $OUTPUT->footer();
