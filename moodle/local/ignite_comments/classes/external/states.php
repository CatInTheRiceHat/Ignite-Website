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

final class states extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'The activity'),
            'ids' => new external_multiple_structure(new external_value(PARAM_INT, 'Comment ID'), 'The person\'s own comments that are waiting for a check or an answer'),
        ]);
    }

    public static function execute(int $contextid, array $ids): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('contextid', 'ids'));
        $context = shape::context($params['contextid']);
        self::validate_context($context);
        thread::require_view($context);
        return thread::states($params['ids'], $context);
    }

    public static function execute_returns(): external_multiple_structure {
        return new external_multiple_structure(new external_single_structure([
            'id' => new external_value(PARAM_INT, 'Comment ID'),
            'state' => new external_value(PARAM_ALPHA, 'visible, held or hidden'),
            'reason' => new external_value(PARAM_RAW, 'Why it is kept from classmates, as plain text'),
            'answer' => shape::comment(false, VALUE_OPTIONAL),
        ]), 'The ones that still exist');
    }
}
