<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_comments\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;
use local_ignite_comments\thread;

defined('MOODLE_INTERNAL') || die();

final class load extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'The activity'),
            'sort' => new external_value(PARAM_ALPHA, 'top or new'),
            'offset' => new external_value(PARAM_INT, 'How many top-level comments the page already has'),
        ]);
    }

    public static function execute(int $contextid, string $sort, int $offset): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('contextid', 'sort', 'offset'));
        $context = shape::context($params['contextid']);
        self::validate_context($context);
        thread::require_view($context);
        return thread::load($context, $params['sort'], $params['offset']);
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'threads' => new external_multiple_structure(shape::comment(true), 'Top-level comments with their replies'),
            'more' => new external_value(PARAM_BOOL, 'There are more to load'),
        ]);
    }
}
