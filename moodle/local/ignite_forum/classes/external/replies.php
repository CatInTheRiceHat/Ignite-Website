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

/** The replies to one post. */
final class replies extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_INT, 'The post'),
        ]);
    }

    public static function execute(int $id): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('id'));
        self::validate_context(\context_system::instance());
        board::require_enter();
        return ['posts' => board::replies($params['id'])];
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'posts' => new external_multiple_structure(shape::post(), 'Replies, oldest first'),
        ]);
    }
}
