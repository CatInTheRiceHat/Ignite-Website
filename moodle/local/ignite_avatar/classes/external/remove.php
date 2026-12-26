<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_avatar\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_single_structure;
use local_ignite_avatar\avatar;
use local_ignite_avatar\places;

defined('MOODLE_INTERNAL') || die();

final class remove extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([]);
    }

    public static function execute(): array {
        global $USER;
        self::validate_context(\context_user::instance($USER->id));
        places::require_available();
        avatar::remove((int)$USER->id);
        return places::pictures();
    }

    public static function execute_returns(): external_single_structure {
        return places::pictures_structure();
    }
}
