<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_forum\external;

use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;

defined('MOODLE_INTERNAL') || die();

/** What a post looks like when it travels to the page. Words go as raw text and are only ever shown as text. */
final class shape {
    /** The poll on a post. Without one, the list of choices is empty. */
    public static function poll(): array {
        return [
            'poll' => new external_multiple_structure(new external_single_structure([
                'id' => new external_value(PARAM_INT, 'Choice ID'),
                'words' => new external_value(PARAM_RAW, 'The choice, as plain text'),
                'votes' => new external_value(PARAM_INT, 'Votes for it, or 0 while the signed-in person may not know'),
            ]), 'The choices, in order'),
            'pollvotes' => new external_value(PARAM_INT, 'Votes in all'),
            'picked' => new external_value(PARAM_INT, 'The choice the signed-in person voted for, or 0'),
            'canpick' => new external_value(PARAM_BOOL, 'The signed-in person may vote'),
            'counted' => new external_value(PARAM_BOOL, 'The signed-in person may know how the votes fall'),
        ];
    }

    public static function post(int $required = VALUE_REQUIRED): external_single_structure {
        return new external_single_structure([
            'id' => new external_value(PARAM_INT, 'Post ID'),
            'parent' => new external_value(PARAM_INT, 'The post this replies to, or 0'),
            'state' => new external_value(PARAM_ALPHA, 'held, review, visible, hidden or deleted'),
            'title' => new external_value(PARAM_RAW, 'The title, as plain text'),
            'content' => new external_value(PARAM_RAW, 'The words, as plain text'),
            'topic' => new external_value(PARAM_ALPHA, 'The code of its tag, or empty'),
            'reason' => new external_value(PARAM_RAW, 'Why others cannot see it, as plain text'),
            'author' => new external_value(PARAM_RAW, 'The writer\'s name, as plain text'),
            'picture' => new external_value(PARAM_RAW, 'Address of the writer\'s picture, or empty'),
            'initials' => new external_value(PARAM_RAW, 'The writer\'s initials, for when there is no picture'),
            'tag' => new external_value(PARAM_RAW, 'The writer\'s staff tag, such as Co-Founder, as plain text, or empty'),
            'team' => new external_value(PARAM_ALPHA, 'The code of the writer\'s team, or empty'),
            'pinned' => new external_value(PARAM_BOOL, 'The prompt of the week'),
            'mine' => new external_value(PARAM_BOOL, 'Written by the signed-in person'),
            'time' => new external_value(PARAM_INT, 'When it was written'),
            'date' => new external_value(PARAM_RAW, 'The same moment, written out'),
            'votes' => new external_value(PARAM_INT, 'Upvotes'),
            'voted' => new external_value(PARAM_BOOL, 'Upvoted by the signed-in person'),
            'replies' => new external_value(PARAM_INT, 'How many replies the signed-in person can see'),
            'canvote' => new external_value(PARAM_BOOL, 'The signed-in person may upvote it'),
            'canreply' => new external_value(PARAM_BOOL, 'The signed-in person may reply to it'),
            'canreport' => new external_value(PARAM_BOOL, 'The signed-in person may report it'),
            'candelete' => new external_value(PARAM_BOOL, 'The signed-in person may delete it'),
            'canedit' => new external_value(PARAM_BOOL, 'The signed-in person may change its words'),
            'canpin' => new external_value(PARAM_BOOL, 'The signed-in person may pin it'),
            'edited' => new external_value(PARAM_BOOL, 'Its writer changed the words after posting it'),
        ] + self::poll(), 'A post', $required);
    }
}
