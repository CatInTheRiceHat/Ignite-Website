<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\task;

defined('MOODLE_INTERNAL') || die();

/** Every minute: gift cards that are due, private links that have run out, and parents to ask if staff switched that on. */
final class family extends \core\task\scheduled_task {
    public function get_name(): string {
        return get_string('family_task', 'local_ignite');
    }

    public function execute(): void {
        if (!\local_ignite\family::installed()) {
            return;
        }
        if ($sent = \local_ignite\family_rewards::tick(time())) {
            mtrace("Gift cards sent: $sent");
        }
        if ($asked = \local_ignite\family::invite()) {
            mtrace("Parents asked: $asked");
        }
        \local_ignite\family_links::clean(time());
    }
}
