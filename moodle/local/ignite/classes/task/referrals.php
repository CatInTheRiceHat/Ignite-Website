<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\task;

defined('MOODLE_INTERNAL') || die();

/** Every five minutes: look again at invited friends whose grade came late or whose last step was missed. */
final class referrals extends \core\task\scheduled_task {
    public function get_name(): string {
        return get_string('referral_task', 'local_ignite');
    }

    public function execute(): void {
        if ($done = \local_ignite\referrals::tick(time())) {
            mtrace("Invited friends who qualified: $done");
        }
    }
}
