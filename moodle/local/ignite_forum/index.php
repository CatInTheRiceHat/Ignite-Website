<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
require_once(__DIR__ . '/../../config.php');
require_login();
if (!\local_ignite_forum\board::enabled() || isguestuser()) {
    // The forum is switched off: its address leads Home.
    redirect(new moodle_url('/my/'));
}
\local_ignite_forum\page::open('/local/ignite_forum/index.php', get_string('title', 'local_ignite_forum'));
echo $OUTPUT->header();
echo \local_ignite_forum\page::board(optional_param('post', 0, PARAM_INT));
echo $OUTPUT->footer();
