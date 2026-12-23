<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_forum\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;
use local_ignite_forum\board;

defined('MOODLE_INTERNAL') || die();

/** Whether your own new posts have been checked yet. */
final class states extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'ids' => new external_multiple_structure(new external_value(PARAM_INT, 'A post'), 'The posts the page is waiting for'),
        ]);
    }

    public static function execute(array $ids): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('ids'));
        self::validate_context(\context_system::instance());
        board::require_enter();
        return board::states($params['ids']);
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'posts' => new external_multiple_structure(shape::post(), 'The posts as they now stand'),
            'standing' => new external_value(PARAM_ALPHA, 'Why the person cannot write, or empty'),
        ]);
    }
}
