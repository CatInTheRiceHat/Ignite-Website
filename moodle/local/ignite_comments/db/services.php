<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$functions = [
    'local_ignite_comments_load' => [
        'classname' => 'local_ignite_comments\external\load',
        'methodname' => 'execute',
        'description' => 'The comments under an activity that the signed-in person may see, a page at a time.',
        'type' => 'read',
        'ajax' => true,
        'capabilities' => 'local/ignite_comments:view',
    ],
    'local_ignite_comments_post' => [
        'classname' => 'local_ignite_comments\external\post',
        'methodname' => 'execute',
        'description' => 'Write a comment under an activity, or a reply to one.',
        'type' => 'write',
        'ajax' => true,
        'capabilities' => 'local/ignite_comments:post',
    ],
    'local_ignite_comments_edit' => [
        'classname' => 'local_ignite_comments\external\edit',
        'methodname' => 'execute',
        'description' => 'Change the words of the signed-in person\'s own comment.',
        'type' => 'write',
        'ajax' => true,
        'capabilities' => 'local/ignite_comments:post',
    ],
    'local_ignite_comments_vote' => [
        'classname' => 'local_ignite_comments\external\vote',
        'methodname' => 'execute',
        'description' => 'Upvote someone else\'s comment, or take the upvote back.',
        'type' => 'write',
        'ajax' => true,
        'capabilities' => 'local/ignite_comments:post',
    ],
    'local_ignite_comments_remove' => [
        'classname' => 'local_ignite_comments\external\remove',
        'methodname' => 'execute',
        'description' => 'Delete the signed-in person\'s own comment, or any comment for staff.',
        'type' => 'write',
        'ajax' => true,
        'capabilities' => 'local/ignite_comments:view',
    ],
    'local_ignite_comments_states' => [
        'classname' => 'local_ignite_comments\external\states',
        'methodname' => 'execute',
        'description' => 'Whether the signed-in person\'s own new comments have been checked yet.',
        'type' => 'read',
        'ajax' => true,
        'capabilities' => 'local/ignite_comments:view',
    ],
];