<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol\task;

defined('MOODLE_INTERNAL') || die();

/** One check by Sol of a piece of handed-in work or a forum post. It tries again by itself when the Sol service is away. */
final class check_work extends \core\task\adhoc_task {
    public function get_name(): string {
        return get_string('task_check', 'local_ignite_sol');
    }

    public function execute(): void {
        \local_ignite_sol\work::run((int)($this->get_custom_data()->workid ?? 0));
    }
}
