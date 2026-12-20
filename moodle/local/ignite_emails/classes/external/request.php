<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_emails\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_value;
use local_ignite_emails\library;

defined('MOODLE_INTERNAL') || die();

/**
 * The one door Email Studio's page uses to read and save the shared library. Details go in and come
 * back as JSON text, so a template is stored exactly as the editor wrote it.
 */
final class request extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'action' => new external_value(PARAM_ALPHA, 'What to do, such as list, save or addpicture'),
            'payload' => new external_value(PARAM_RAW, 'The details, as a JSON object', VALUE_DEFAULT, '{}'),
        ]);
    }

    public static function execute(string $action, string $payload = '{}'): string {
        $params = self::validate_parameters(self::execute_parameters(), compact('action', 'payload'));
        $context = \context_system::instance();
        self::validate_context($context);
        require_capability(library::CAPABILITY, $context);
        $details = json_decode($params['payload'], true);
        if (!is_array($details)) {
            throw new \moodle_exception('badaction', 'local_ignite_emails');
        }
        return json_encode(library::handle($params['action'], $details),
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    }

    public static function execute_returns(): external_value {
        return new external_value(PARAM_RAW, 'The answer, as JSON');
    }
}
