<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\task;

use local_ignite\shop;

defined('MOODLE_INTERNAL') || die();

/** Once a day: cancel Shop packages that waited too long, so that no mailing address is kept past its time. */
final class shop_orders extends \core\task\scheduled_task {
    public function get_name(): string {
        return get_string('shop_task', 'local_ignite');
    }

    public function execute(): void {
        $cancelled = shop::tidy(time());
        if ($cancelled) {
            mtrace($cancelled . ' Shop package(s) waited more than ' . shop::KEEP_DAYS . ' days and were cancelled');
        }
    }
}
