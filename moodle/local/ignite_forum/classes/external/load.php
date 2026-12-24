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

/** A page of posts. */
final class load extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'sort' => new external_value(PARAM_ALPHA, 'new or top'),
            'topic' => new external_value(PARAM_ALPHA, 'A tag, or empty for all posts'),
            'offset' => new external_value(PARAM_INT, 'How many posts the page already has'),
            'room' => new external_value(PARAM_ALPHA, 'Staff only: which room, high or adult', VALUE_DEFAULT, ''),
        ]);
    }

    public static function execute(string $sort, string $topic, int $offset, string $room = ''): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('sort', 'topic', 'offset', 'room'));
        self::validate_context(\context_system::instance());
        board::require_enter();
        return board::load($params['sort'], $params['topic'], $params['offset'], $params['room']);
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'posts' => new external_multiple_structure(shape::post(), 'Posts'),
            'more' => new external_value(PARAM_BOOL, 'There are more to load'),
        ]);
    }
}
