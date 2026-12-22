<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol\task;

defined('MOODLE_INTERNAL') || die();

/** Sends the weekly summary, when staff have switched it on. */
final class weekly_summary extends \core\task\scheduled_task {
    public function get_name(): string {
        return get_string('task_weekly', 'local_ignite_sol');
    }

    public function execute(): void {
        mtrace(\local_ignite_sol\weekly::send() ? 'Weekly summary sent.' : 'No weekly summary to send.');
    }
}
