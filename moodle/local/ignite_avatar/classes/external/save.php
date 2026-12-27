<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_avatar\external;

use core_external\external_api;
use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;
use local_ignite_avatar\avatar;
use local_ignite_avatar\places;

defined('MOODLE_INTERNAL') || die();

/** The account is always the signed-in one, and catalog::check() decides what it may wear. */
final class save extends external_api {
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'headwear' => new external_value(PARAM_ALPHANUMEXT, 'Headwear id, or empty for none', VALUE_DEFAULT, ''),
            'eyewear' => new external_value(PARAM_ALPHANUMEXT, 'Eyewear id, or empty for none', VALUE_DEFAULT, ''),
            'colors' => new external_multiple_structure(new external_single_structure([
                'slot' => new external_value(PARAM_ALPHA, 'headwear or eyewear'),
                'key' => new external_value(PARAM_ALPHANUM, 'Which of the accessory\'s colours'),
                'value' => new external_value(PARAM_TEXT, 'The colour, as #rrggbb'),
            ]), 'Chosen colours', VALUE_DEFAULT, []),
            'skin' => new external_value(PARAM_ALPHA, 'campfire for the colours of the person\'s team, or original', VALUE_DEFAULT, 'campfire'),
        ]);
    }

    public static function execute(string $headwear = '', string $eyewear = '', array $colors = [], string $skin = 'campfire'): array {
        global $USER;
        $params = self::validate_parameters(self::execute_parameters(), compact('headwear', 'eyewear', 'colors', 'skin'));
        self::validate_context(\context_user::instance($USER->id));
        places::require_available();
        $choices = ['headwear' => ['id' => $params['headwear'], 'colors' => []], 'eyewear' => ['id' => $params['eyewear'], 'colors' => []]];
        foreach ($params['colors'] as $color) {
            if (!isset($choices[$color['slot']])) {
                throw new \invalid_parameter_exception('Unknown slot');
            }
            $choices[$color['slot']]['colors'][$color['key']] = $color['value'];
        }
        avatar::save((int)$USER->id, $choices, $params['skin']);
        return places::pictures();
    }

    public static function execute_returns(): external_single_structure {
        return places::pictures_structure();
    }
}