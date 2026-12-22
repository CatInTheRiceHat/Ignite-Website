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
            'version' => new external_value(PARAM_INT, 'The notice the page showed', VALUE_DEFAULT, 1),
        ]);
    }

    public static function execute(int $contextid, int $version = 1): bool {
        $params = self::validate_parameters(self::execute_parameters(), compact('contextid', 'version'));
        $context = \context::instance_by_id($params['contextid']);
        self::validate_context($context);
        \local_ignite_sol\access::require_use($context);
        if ($params['version'] < \local_ignite_sol\access::notice()) {
            // The page was opened before the notice changed. It has to load again to show the new one.
            return false;
        }
        set_user_preference('local_ignite_sol_notice', \local_ignite_sol\access::notice());
        return true;
    }

    public static function execute_returns(): external_value {
        return new external_value(PARAM_BOOL, 'Whether it was recorded; false when the page showed an old notice');
    }
}
