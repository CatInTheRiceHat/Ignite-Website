<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_avatar\task;

defined('MOODLE_INTERNAL') || die();

final class redraw extends \core\task\scheduled_task {
    public function get_name(): string {
        return get_string('task_redraw', 'local_ignite_avatar');
    }

    public function execute(): void {
        if (\local_ignite_avatar\avatar::enabled()) {
            mtrace('Pictures drawn again: ' . \local_ignite_avatar\avatar::redraw_all());
            mtrace('Pictures given: ' . \local_ignite_avatar\avatar::give());
        }
    }
}