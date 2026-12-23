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

/** Write a post or a reply. */
final class post extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'parent' => new external_value(PARAM_INT, 'The post being answered, or 0'),
            'title' => new external_value(PARAM_RAW, 'The title, as plain text'),
            'content' => new external_value(PARAM_RAW, 'The words, as plain text'),
            'pin' => new external_value(PARAM_BOOL, 'Staff only: pin it as the prompt of the week'),
            'topic' => new external_value(PARAM_ALPHA, 'Its tag; a reply has none', VALUE_DEFAULT, ''),
        ]);
    }

    public static function execute(int $parent, string $title, string $content, bool $pin, string $topic = ''): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('parent', 'title', 'content', 'pin', 'topic'));
        self::validate_context(\context_system::instance());
        board::require_enter();
        return board::post($params['parent'], $params['title'], $params['content'], $params['pin'], $params['topic']);
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'status' => new external_value(PARAM_ALPHA, 'ok, notitle, notopic, empty, toolong, limited, gone, locked, paused or team'),
            'post' => shape::post(VALUE_OPTIONAL),
        ]);
    }
}
