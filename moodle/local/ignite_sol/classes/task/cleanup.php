<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol\task;

defined('MOODLE_INTERNAL') || die();

/** Deletes chats older than the retention period Ignite has published. */
final class cleanup extends \core\task\scheduled_task {
    public const DEFAULT_DAYS = 90;

    public function get_name(): string {
        return get_string('task_cleanup', 'local_ignite_sol');
    }

    public static function days(): int {
        return max(1, (int)(get_config('local_ignite_sol', 'retentiondays') ?: self::DEFAULT_DAYS));
    }

    public function execute(): void {
        global $DB;
        $DB->delete_records_select('local_ignite_sol_msg', 'timecreated < ?', [time() - self::days() * DAYSECS]);
    }
}
