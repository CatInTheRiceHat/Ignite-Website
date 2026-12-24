<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

/** Adds Sol's Memory to a student's own Preferences, under User account. */
function local_ignite_sol_extend_navigation_user_settings(navigation_node $navigation, stdClass $user, context_user $usercontext,
        stdClass $course, context_course $coursecontext): void {
    global $USER;
    if ((int)$user->id !== (int)$USER->id || isguestuser() || !\local_ignite_sol\memory::offered()) {
        return;
    }
    $account = $navigation->find('useraccount', navigation_node::TYPE_CONTAINER) ?: $navigation;
    $account->add(get_string('memory', 'local_ignite_sol'), new moodle_url('/local/ignite_sol/memory.php'),
        navigation_node::TYPE_SETTING, null, 'ignitesolmemory');
}
