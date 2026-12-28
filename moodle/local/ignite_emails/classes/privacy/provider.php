<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_emails\privacy;

defined('MOODLE_INTERNAL') || die();

use core_privacy\local\metadata\collection;
use core_privacy\local\request\transform;
use core_privacy\local\request\writer;
use local_ignite_emails\certificates;
use local_ignite_emails\mail;
use local_ignite_emails\reminder;

final class provider implements \core_privacy\local\metadata\provider, \core_privacy\local\request\user_preference_provider {
    private const NAMES = [mail::QUEUED => 'privacy:queued', mail::SENT['student'] => 'privacy:student',
        mail::SENT['parent'] => 'privacy:parent',
        reminder::SENT => 'privacy:finish'];

    public static function get_metadata(collection $collection): collection {
        foreach (self::NAMES as $name => $about) {
            $collection->add_user_preference($name, $about);
        }
        $collection->add_user_preference(certificates::SENT, 'privacy:certificate');
        return $collection;
    }

    public static function export_user_preferences(int $userid): void {
        foreach (self::NAMES as $name => $about) {
            $value = get_user_preferences($name, null, $userid);
            if ($value !== null) {
                writer::export_user_preference('local_ignite_emails', $name, transform::datetime((int)$value),
                    get_string($about, 'local_ignite_emails'));
            }
        }
        foreach (get_user_preferences(null, null, $userid) as $name => $value) {
            if (str_starts_with($name, certificates::SENT)) {
                writer::export_user_preference('local_ignite_emails', $name, transform::datetime((int)$value),
                    get_string('privacy:certificate', 'local_ignite_emails'));
            }
        }
    }
}