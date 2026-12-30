<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\task;

defined('MOODLE_INTERNAL') || die();

/** Every minute: look for donations a webhook missed, and email the gift codes that are due. */
final class gifts extends \core\task\scheduled_task {
    public function get_name(): string {
        return get_string('gift_task', 'local_ignite');
    }

    public function execute(): void {
        [$seen, $sent] = \local_ignite\gifts::tick(time());
        if ($seen || $sent) {
            mtrace("Donations looked at: $seen, gift codes emailed: $sent");
        }
    }
}
