<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_welcomemail\task;

defined('MOODLE_INTERNAL') || die();

/** Sends one student's welcome emails from Moodle's background tasks, so signing in never waits for a mail server. */
final class send extends \core\task\adhoc_task {
    public function get_name(): string {
        return get_string('task', 'local_ignite_welcomemail');
    }

    public function execute(): void {
        \local_ignite_welcomemail\mail::send((int)($this->get_custom_data()->userid ?? 0));
    }
}
