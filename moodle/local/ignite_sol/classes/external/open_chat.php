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

/** The words of one of the signed-in student's own past chats. */
final class open_chat extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'The course or activity the student has open'),
            'thread' => new external_value(PARAM_INT, 'The conversation to open'),
        ]);
    }

    public static function execute(int $contextid, int $thread): array {
        global $USER;
        $params = self::validate_parameters(self::execute_parameters(), compact('contextid', 'thread'));
        $context = \context::instance_by_id($params['contextid']);
        self::validate_context($context);
        \local_ignite_sol\access::require_use($context);
        return \local_ignite_sol\past::open($params['thread'], (int)$context->get_course_context()->instanceid, (int)$USER->id);
    }

    public static function execute_returns(): external_multiple_structure {
        return new external_multiple_structure(new external_single_structure([
            'mode' => new external_value(PARAM_ALPHA, 'What the student asked for'),
            'text' => new external_value(PARAM_RAW, 'What the student typed or highlighted, or empty'),
            'answer' => new external_value(PARAM_RAW, 'Sol\'s answer as plain text'),
        ]));
    }
}
