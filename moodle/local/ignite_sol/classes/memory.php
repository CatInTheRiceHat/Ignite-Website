<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * A student's own switch for Sol's memory: their past chats and their progress in a course. It is on until they turn it
 * off, and it only matters while staff have at least one of the two switched on. Chats are saved for the retention period
 * either way, and safety alerts, the chat log and the weekly summary do not look at it.
 */
final class memory {
    public const PREFERENCE = 'local_ignite_sol_memory';

    /** Whether there is anything for a student to turn off. */
    public static function offered(): bool {
        return get_config('local_ignite_sol', 'enabled') && (past::enabled() || progress::enabled());
    }

    public static function on(int $userid): bool {
        return (bool)get_user_preferences(self::PREFERENCE, 1, $userid);
    }

    /** Record the signed-in student's choice. */
    public static function choose(bool $on): void {
        set_user_preference(self::PREFERENCE, (int)$on);
    }
}
