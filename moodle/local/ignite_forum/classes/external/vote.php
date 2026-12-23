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

/** Upvote a post, or take the upvote back. */
final class vote extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_INT, 'The post'),
            'on' => new external_value(PARAM_BOOL, 'Upvote it, or take it back'),
        ]);
    }

    public static function execute(int $id, bool $on): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('id', 'on'));
        self::validate_context(\context_system::instance());
        board::require_enter();
        return board::vote(board::find($params['id']), $params['on']);
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'votes' => new external_value(PARAM_INT, 'Upvotes'),
            'voted' => new external_value(PARAM_BOOL, 'Upvoted by the signed-in person'),
        ]);
    }
}
