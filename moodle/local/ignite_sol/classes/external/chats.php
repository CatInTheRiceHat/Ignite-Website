<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;

defined('MOODLE_INTERNAL') || die();

/** The signed-in student's own past chats in the course they have open. */
final class chats extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'The course or activity the student has open'),
        ]);
    }

    public static function execute(int $contextid): array {
        global $USER;
        $params = self::validate_parameters(self::execute_parameters(), compact('contextid'));
        $context = \context::instance_by_id($params['contextid']);
        self::validate_context($context);
        \local_ignite_sol\access::require_use($context);
        return \local_ignite_sol\past::chats((int)$context->get_course_context()->instanceid, (int)$USER->id);
    }

    public static function execute_returns(): external_multiple_structure {
        return new external_multiple_structure(new external_single_structure([
            'thread' => new external_value(PARAM_INT, 'The conversation'),
            'mode' => new external_value(PARAM_ALPHA, 'What the student asked for first'),
            'text' => new external_value(PARAM_RAW, 'The first words of the chat, or empty'),
            'where' => new external_value(PARAM_RAW, 'The activity that was open, or empty'),
            'time' => new external_value(PARAM_RAW, 'When the chat last had a message, in the student\'s own time'),
        ]));
    }
}
