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

/** Pin a post as the prompt of the week, or unpin it. */
final class pin extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_INT, 'The post'),
            'on' => new external_value(PARAM_BOOL, 'Pin it, or unpin it'),
        ]);
    }

    public static function execute(int $id, bool $on): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('id', 'on'));
        self::validate_context(\context_system::instance());
        board::require_enter();
        board::pin(board::find($params['id']), $params['on']);
        return ['done' => true];
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'done' => new external_value(PARAM_BOOL, 'It is done'),
        ]);
    }
}
