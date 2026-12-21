<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/** Cost caps: a monthly budget for everyone together and, only when staff set one, a number of messages for each student in any 24 hours. */
final class limits {
    /** Zero means students are not limited to a number of messages. */
    public const DEFAULT_DAILY = 0;
    public const DEFAULT_BUDGET = 50;

    public static function daily(): int {
        $set = get_config('local_ignite_sol', 'dailylimit');
        return max(0, (int)($set === false ? self::DEFAULT_DAILY : $set));
    }

    /**
     * Messages the student may still send, or -1 when there is no limit. Only answered ones count, so a failed try
     * costs them nothing.
     */
    public static function remaining(int $userid, ?int $now = null): int {
        global $DB;
        if (!self::daily()) {
            return -1;
        }
        $used = $DB->count_records_select('local_ignite_sol_msg',
            "userid = ? AND timecreated > ? AND status IN ('ok', 'refused')", [$userid, ($now ?? time()) - DAYSECS]);
        return max(0, self::daily() - $used);
    }

    /** The first second of the month, in UTC, that a moment falls in. */
    public static function month_start(int $now): int {
        return gmmktime(0, 0, 0, (int)gmdate('n', $now), 1, (int)gmdate('Y', $now));
    }

    /** This month's estimated spend, in millionths of a dollar. */
    public static function spent(?int $now = null): int {
        global $DB;
        $since = self::month_start($now ?? time());
        // Chats, and the work and forum posts Sol has checked.
        return (int)$DB->get_field_sql('SELECT COALESCE(SUM(costmicros), 0) FROM {local_ignite_sol_msg} WHERE timecreated >= ?', [$since])
            + (int)$DB->get_field_sql('SELECT COALESCE(SUM(costmicros), 0) FROM {local_ignite_sol_work} WHERE timemodified >= ?', [$since]);
    }

    /** The monthly budget in millionths of a dollar. Zero means no budget is set. */
    public static function budget(): int {
        $dollars = get_config('local_ignite_sol', 'monthlybudget');
        return max(0, (int)($dollars === false ? self::DEFAULT_BUDGET : $dollars)) * 1000000;
    }

    /** 'ok', 'warn' from four fifths of the budget, or 'over' once it is spent, when Sol pauses until next month. */
    public static function state(int $spent, int $budget): string {
        if ($budget <= 0) {
            return 'ok';
        }
        if ($spent >= $budget) {
            return 'over';
        }
        return $spent * 5 >= $budget * 4 ? 'warn' : 'ok';
    }
}