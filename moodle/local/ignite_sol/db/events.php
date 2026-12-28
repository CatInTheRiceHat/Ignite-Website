<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$observers = [
    ['eventname' => '\core\event\user_deleted', 'callback' => '\local_ignite_sol\privacy\provider::user_deleted'],
    // Handed-in work goes to Sol for checking.
    ['eventname' => '\mod_assign\event\assessable_submitted', 'callback' => '\local_ignite_sol\work::submitted'],
    // Work Sol left to a person leaves the list once a person has graded it.
    ['eventname' => '\mod_assign\event\submission_graded', 'callback' => '\local_ignite_sol\work::graded'],
    // A student's forum post is held back until Sol has checked it.
    ['eventname' => '\mod_forum\event\discussion_created', 'callback' => '\local_ignite_sol\work::posted'],
    ['eventname' => '\mod_forum\event\post_created', 'callback' => '\local_ignite_sol\work::posted'],
    ['eventname' => '\mod_forum\event\post_updated', 'callback' => '\local_ignite_sol\work::posted'],
];