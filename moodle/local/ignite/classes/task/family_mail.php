<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\task;

defined('MOODLE_INTERNAL') || die();

/** One email of Ignite Family Referrals, a minute after something asked for it. */
final class family_mail extends \core\task\adhoc_task {
    public function get_name(): string {
        return get_string('family_mail_task', 'local_ignite');
    }

    public function execute(): void {
        \local_ignite\family_mail::run($this->get_custom_data());
    }
}
