<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_comments\external;

use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;

defined('MOODLE_INTERNAL') || die();

/** What a comment looks like when it travels to the page. Words go as raw text and are only ever shown as text. */
final class shape {
    public static function comment(bool $thread, int $required = VALUE_REQUIRED): external_single_structure {
        $fields = [
            'id' => new external_value(PARAM_INT, 'Comment ID'),
            'parent' => new external_value(PARAM_INT, 'The comment this replies to, or 0'),
            'state' => new external_value(PARAM_ALPHA, 'visible, held, hidden or deleted'),
            'content' => new external_value(PARAM_RAW, 'The words, as plain text'),
            'reason' => new external_value(PARAM_RAW, 'Why it is kept from classmates, as plain text'),
            'author' => new external_value(PARAM_RAW, 'The writer\'s name, as plain text'),
            'picture' => new external_value(PARAM_RAW, 'Address of the writer\'s picture, or empty'),
            'initials' => new external_value(PARAM_RAW, 'The writer\'s initials, for when there is no picture'),
            'staff' => new external_value(PARAM_BOOL, 'Written by staff'),
            'tag' => new external_value(PARAM_RAW, 'The writer\'s own tag, such as Co-Founder, as plain text, or empty', VALUE_OPTIONAL),
            'solto' => new external_value(PARAM_INT, 'For a reply by Sol, the AI helper: the comment it answers. 0 for a person\'s', VALUE_OPTIONAL),
            'mine' => new external_value(PARAM_BOOL, 'Written by the signed-in person'),
            'time' => new external_value(PARAM_INT, 'When it was written'),
            'date' => new external_value(PARAM_RAW, 'The same moment, written out'),
            'votes' => new external_value(PARAM_INT, 'Upvotes'),
            'voted' => new external_value(PARAM_BOOL, 'Upvoted by the signed-in person'),
            'canvote' => new external_value(PARAM_BOOL, 'The signed-in person may upvote it'),
            'canreply' => new external_value(PARAM_BOOL, 'The signed-in person may reply to it'),
            'candelete' => new external_value(PARAM_BOOL, 'The signed-in person may delete it'),
            'edited' => new external_value(PARAM_BOOL, 'Its writer changed the words after posting it'),
            'canedit' => new external_value(PARAM_BOOL, 'The signed-in person may change its words'),
        ];
        if ($thread) {
            $fields['replies'] = new external_multiple_structure(self::comment(false), 'Its replies, oldest first', VALUE_DEFAULT, []);
        }
        return new external_single_structure($fields, 'A comment', $required);
    }

    /** The activity a request is about, once Moodle has checked the person may be there and comments are on for it. */
    public static function context(int $contextid): \context_module {
        $context = \context::instance_by_id($contextid);
        if (!$context instanceof \context_module) {
            throw new \moodle_exception('notavailable', 'local_ignite_comments');
        }
        return $context;
    }
}