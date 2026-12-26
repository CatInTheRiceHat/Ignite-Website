<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_forum\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;
use local_ignite_forum\board;

defined('MOODLE_INTERNAL') || die();

/** Vote in the poll on a post, or move the vote to another choice. */
final class pick extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_INT, 'The post'),
            'option' => new external_value(PARAM_INT, 'The choice'),
        ]);
    }

    public static function execute(int $id, int $option): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('id', 'option'));
        self::validate_context(\context_system::instance());
        // Not require_enter(): the poll of the week is also for people who are too young for the forum.
        return board::pick(board::find($params['id']), $params['option']);
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure(shape::poll());
    }
}
