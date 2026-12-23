<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_comments\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;
use local_ignite_comments\thread;

defined('MOODLE_INTERNAL') || die();

final class edit extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_INT, 'The comment'),
            'content' => new external_value(PARAM_RAW, 'The new words, as plain text'),
        ]);
    }

    public static function execute(int $id, string $content): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('id', 'content'));
        $comment = thread::find($params['id']);
        $context = \context_module::instance($comment->cmid);
        self::validate_context($context);
        thread::require_view($context);
        return thread::edit($comment, $context, $params['content']);
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'status' => new external_value(PARAM_ALPHA, 'ok, empty, toolong or limited'),
            'comment' => shape::comment(false, VALUE_OPTIONAL),
        ]);
    }
}
