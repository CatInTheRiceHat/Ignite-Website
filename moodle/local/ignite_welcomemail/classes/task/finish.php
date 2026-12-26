<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_welcomemail\task;

defined('MOODLE_INTERNAL') || die();

/** Reminds people who made an account a day ago and never finished signing up. */
final class finish extends \core\task\scheduled_task {
    public function get_name(): string {
        return get_string('task:finish', 'local_ignite_welcomemail');
    }

    public function execute(): void {
        mtrace('Reminders sent: ' . \local_ignite_welcomemail\reminder::run());
    }
}
