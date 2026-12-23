<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_forum\task;

defined('MOODLE_INTERNAL') || die();

/** Reminds adults about a serious post that nobody has looked at yet. */
final class remind extends \core\task\scheduled_task {
    public function get_name(): string {
        return get_string('task_remind', 'local_ignite_forum');
    }

    public function execute(): void {
        \local_ignite_forum\guard::remind(time());
    }
}
