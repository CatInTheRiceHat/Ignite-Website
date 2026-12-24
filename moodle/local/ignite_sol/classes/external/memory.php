<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_value;

defined('MOODLE_INTERNAL') || die();

/** The signed-in student turns Sol's memory on or off for themselves. */
final class memory extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'contextid' => new external_value(PARAM_INT, 'The course or activity the student has open'),
            'on' => new external_value(PARAM_BOOL, 'Whether Sol may use their past chats and progress'),
        ]);
    }

    public static function execute(int $contextid, bool $on): bool {
        global $USER;
        $params = self::validate_parameters(self::execute_parameters(), compact('contextid', 'on'));
        $context = \context::instance_by_id($params['contextid']);
        self::validate_context($context);
        \local_ignite_sol\access::require_use($context);
        \local_ignite_sol\memory::choose($params['on']);
        return \local_ignite_sol\memory::on((int)$USER->id);
    }

    public static function execute_returns(): external_value {
        return new external_value(PARAM_BOOL, 'Whether Sol\'s memory is now on');
    }
}
