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
use local_ignite_forum\guard;

defined('MOODLE_INTERNAL') || die();

/** Report a post. Sol reads it again, and an adult does when Sol does not clear it. */
final class report extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_INT, 'The post'),
            'why' => new external_value(PARAM_ALPHA, 'unkind, private, unsafe or photo'),
        ]);
    }

    public static function execute(int $id, string $why): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('id', 'why'));
        self::validate_context(\context_system::instance());
        board::require_enter();
        guard::report(board::find($params['id']), $params['why']);
        return ['done' => true];
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'done' => new external_value(PARAM_BOOL, 'It is reported'),
        ]);
    }
}
