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

/** Change your own post. */
final class edit extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'id' => new external_value(PARAM_INT, 'The post'),
            'title' => new external_value(PARAM_RAW, 'The title, as plain text'),
            'content' => new external_value(PARAM_RAW, 'The words, as plain text'),
            'topic' => new external_value(PARAM_ALPHA, 'Its tag, or empty to keep the one it has', VALUE_DEFAULT, ''),
            'options' => new external_multiple_structure(new external_value(PARAM_RAW, 'A choice, as plain text'), 'The choices of its poll from now on; none for no poll', VALUE_DEFAULT, []),
        ]);
    }

    public static function execute(int $id, string $title, string $content, string $topic = '', array $options = []): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('id', 'title', 'content', 'topic', 'options'));
        self::validate_context(\context_system::instance());
        board::require_enter();
        return board::edit(board::find($params['id']), $params['title'], $params['content'], $params['topic'], $params['options']);
    }

    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'status' => new external_value(PARAM_ALPHA, 'ok, notitle, empty, toolong, pollfew, pollsame, limited, gone, locked, paused or team'),
            'post' => shape::post(VALUE_OPTIONAL),
        ]);
    }
}
