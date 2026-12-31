<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\event;

defined('MOODLE_INTERNAL') || die();

/** A family's gift card moved on: unlocked, claimed, approved, sent and so on. Moodle's log keeps who did it and when. */
final class gift_card_updated extends \core\event\base {
    protected function init(): void {
        $this->data['objecttable'] = 'local_ignite_refreward';
        $this->data['crud'] = 'u';
        $this->data['edulevel'] = self::LEVEL_OTHER;
    }

    public static function get_name(): string {
        return get_string('giftcard_event', 'local_ignite');
    }

    public function get_description(): string {
        return "The gift card with id '{$this->objectid}' went from '{$this->other['from']}' to '{$this->other['to']}'.";
    }

    public static function get_objectid_mapping(): int {
        return self::NOT_MAPPED;
    }

    public static function get_other_mapping(): bool {
        return false;
    }
}
