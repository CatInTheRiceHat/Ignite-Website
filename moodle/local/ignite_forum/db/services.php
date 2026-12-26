<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$functions = [
    'local_ignite_forum_load' => [
        'classname' => 'local_ignite_forum\external\load',
        'methodname' => 'execute',
        'description' => 'A page of posts in the Campfire forum.',
        'type' => 'read',
        'ajax' => true,
    ],
    'local_ignite_forum_replies' => [
        'classname' => 'local_ignite_forum\external\replies',
        'methodname' => 'execute',
        'description' => 'The replies to one post in the Campfire forum.',
        'type' => 'read',
        'ajax' => true,
    ],
    'local_ignite_forum_post' => [
        'classname' => 'local_ignite_forum\external\post',
        'methodname' => 'execute',
        'description' => 'Write a post or a reply in the Campfire forum.',
        'type' => 'write',
        'ajax' => true,
    ],
    'local_ignite_forum_edit' => [
        'classname' => 'local_ignite_forum\external\edit',
        'methodname' => 'execute',
        'description' => 'Change the words of the signed-in person\'s own post.',
        'type' => 'write',
        'ajax' => true,
    ],
    'local_ignite_forum_vote' => [
        'classname' => 'local_ignite_forum\external\vote',
        'methodname' => 'execute',
        'description' => 'Upvote someone else\'s post, or take the upvote back.',
        'type' => 'write',
        'ajax' => true,
    ],
    'local_ignite_forum_pick' => [
        'classname' => 'local_ignite_forum\external\pick',
        'methodname' => 'execute',
        'description' => 'Vote in the poll on a post, or move the vote to another choice.',
        'type' => 'write',
        'ajax' => true,
    ],
    'local_ignite_forum_remove' => [
        'classname' => 'local_ignite_forum\external\remove',
        'methodname' => 'execute',
        'description' => 'Delete the signed-in person\'s own post, or any post for staff.',
        'type' => 'write',
        'ajax' => true,
    ],
    'local_ignite_forum_report' => [
        'classname' => 'local_ignite_forum\external\report',
        'methodname' => 'execute',
        'description' => 'Report a post to the adults. It is hidden until one of them has looked.',
        'type' => 'write',
        'ajax' => true,
    ],
    'local_ignite_forum_pin' => [
        'classname' => 'local_ignite_forum\external\pin',
        'methodname' => 'execute',
        'description' => 'Pin a post as the prompt of the week, for staff.',
        'type' => 'write',
        'ajax' => true,
    ],
    'local_ignite_forum_states' => [
        'classname' => 'local_ignite_forum\external\states',
        'methodname' => 'execute',
        'description' => 'Whether the signed-in person\'s own new posts have been checked yet.',
        'type' => 'read',
        'ajax' => true,
    ],
];
