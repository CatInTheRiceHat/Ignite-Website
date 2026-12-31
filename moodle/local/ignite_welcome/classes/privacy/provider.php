<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_welcome\privacy;

defined('MOODLE_INTERNAL') || die();

use core_privacy\local\metadata\collection;
use core_privacy\local\request\writer;
use local_ignite_welcome\welcome;

final class provider implements \core_privacy\local\metadata\provider, \core_privacy\local\request\user_preference_provider {
    private const NAMES = [welcome::DONE => 'privacy:done', welcome::NUMBER => 'privacy:number', welcome::STOP => 'privacy:stop',
        welcome::NOTE => 'privacy:stop', welcome::NEWS => 'privacy:news'];

    public static function get_metadata(collection $collection): collection {
        foreach (self::NAMES as $name => $about) {
            $collection->add_user_preference($name, $about);
        }
        return $collection;
    }

    public static function export_user_preferences(int $userid): void {
        foreach (self::NAMES as $name => $about) {
            $value = get_user_preferences($name, null, $userid);
            if ($value !== null) {
                writer::export_user_preference('local_ignite_welcome', $name, $value, get_string($about, 'local_ignite_welcome'));
            }
        }
    }
}
