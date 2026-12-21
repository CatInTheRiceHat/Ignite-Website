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

final class ask extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'The course or activity the student has open'),
            'mode' => new external_value(PARAM_ALPHA, 'ask, explain, simpler, example, translate, summary, stuck or draft'),
            'message' => new external_value(PARAM_RAW, 'What the student typed, or empty'),
            'selection' => new external_value(PARAM_RAW, 'Words the student highlighted, or empty'),
            'draft' => new external_value(PARAM_RAW, 'A pasted draft; empty in draft mode means the saved submission'),
            'hintlevel' => new external_value(PARAM_INT, 'Hint ladder step, 1 to 3'),
            'language' => new external_value(PARAM_ALPHA, 'Preferred language, or empty to match the student'),
            'thread' => new external_value(PARAM_INT, 'Conversation to continue, or 0 to start one'),
        ]);
    }

    public static function execute(int $contextid, string $mode, string $message, string $selection, string $draft,
            int $hintlevel, string $language, int $thread): array {
        $params = self::validate_parameters(self::execute_parameters(),
            compact('contextid', 'mode', 'message', 'selection', 'draft', 'hintlevel', 'language', 'thread'));
        $context = \context::instance_by_id($params['contextid']);
        self::validate_context($context);
        return \local_ignite_sol\chat::ask($context, $params);
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'status' => new external_value(PARAM_ALPHA, 'ok, refused, needsack, needslanguage, nodraft, nopage, toolong, limited, paused or unavailable'),
            'answer' => new external_value(PARAM_RAW, 'Sol\'s answer as plain text'),
            'strength' => new external_value(PARAM_RAW, 'Draft feedback: one strength'),
            'improve' => new external_value(PARAM_RAW, 'Draft feedback: one thing to improve'),
            'question' => new external_value(PARAM_RAW, 'Draft feedback: one question'),
            'concern' => new external_value(PARAM_ALPHA, 'none, support or urgent'),
            'thread' => new external_value(PARAM_INT, 'The conversation this exchange belongs to'),
            'remaining' => new external_value(PARAM_INT, 'Messages the student may still send today, or -1 when there is no limit'),
            'help' => new external_multiple_structure(new external_single_structure([
                'name' => new external_value(PARAM_TEXT, 'Service name'),
                'contact' => new external_value(PARAM_TEXT, 'How to reach it'),
                'note' => new external_value(PARAM_TEXT, 'Note'),
            ]), 'Local help, when the student\'s words suggest they need it'),
        ]);
    }
}