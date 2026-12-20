<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_value;

defined('MOODLE_INTERNAL') || die();

final class acknowledge extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'The course or activity the student has open'),
        ]);
    }

    public static function execute(int $contextid): bool {
        $params = self::validate_parameters(self::execute_parameters(), compact('contextid'));
        $context = \context::instance_by_id($params['contextid']);
        self::validate_context($context);
        \local_ignite_sol\access::require_use($context);
        set_user_preference('local_ignite_sol_notice', \local_ignite_sol\access::NOTICE_VERSION);
        return true;
    }

    public static function execute_returns(): external_value {
        return new external_value(PARAM_BOOL, 'Recorded');
    }
}
