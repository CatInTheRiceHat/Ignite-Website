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

final class post extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'The activity'),
            'parent' => new external_value(PARAM_INT, 'The comment being answered, or 0'),
            'content' => new external_value(PARAM_RAW, 'The words, as plain text'),
        ]);
    }

    public static function execute(int $contextid, int $parent, string $content): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('contextid', 'parent', 'content'));
        $context = shape::context($params['contextid']);
        self::validate_context($context);
        thread::require_view($context);
        return thread::post($context, $params['parent'], $params['content']);
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'status' => new external_value(PARAM_ALPHA, 'ok, empty, toolong, limited or gone'),
            'comment' => shape::comment(false, VALUE_OPTIONAL),
        ]);
    }
}
