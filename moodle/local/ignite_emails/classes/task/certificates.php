<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_emails\task;

defined('MOODLE_INTERNAL') || die();

/** Notes who has finished a course and sends them their certificate. */
final class certificates extends \core\task\scheduled_task {
    public function get_name(): string {
        return get_string('task:certificates', 'local_ignite_emails');
    }

    public function execute(): void {
        mtrace('Certificates sent: ' . \local_ignite_emails\certificates::run((int)$this->get_last_run_time()));
    }
}
