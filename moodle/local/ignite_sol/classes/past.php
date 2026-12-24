<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * A student's own earlier chats in one course, so they can read them again and carry on. They go when the retention
 * period ends, like every chat. A chat that was flagged as a worry is never listed or opened here: a family member who
 * shares the phone could read it. Staff still see it in the chat log.
 */
final class past {
    /** How many chats are listed, and how many exchanges of one chat are shown. */
    public const CHATS = 20;
    public const EXCHANGES = 40;

    public static function enabled(): bool {
        return (bool)get_config('local_ignite_sol', 'pastchats');
    }

    /** The student's latest chats in a course, newest first. */
    public static function chats(int $courseid, int $userid): array {
        global $DB;
        if (!self::enabled() || !memory::on($userid)) {
            return [];
        }
        $threads = $DB->get_records_sql("SELECT thread, MAX(timecreated) AS latest, MIN(CASE WHEN status = 'ok' THEN id END) AS firstid
                FROM {local_ignite_sol_msg} WHERE userid = ? AND courseid = ? AND thread > 0 GROUP BY thread
                HAVING SUM(CASE WHEN concern <> 'none' THEN 1 ELSE 0 END) = 0 AND SUM(CASE WHEN status = 'ok' THEN 1 ELSE 0 END) > 0
                ORDER BY MAX(id) DESC", [$userid, $courseid], 0, self::CHATS);
        $cms = $threads ? get_fast_modinfo(get_course($courseid), $userid)->get_cms() : [];
        $context = \context_course::instance($courseid);
        $list = [];
        foreach ($threads as $thread) {
            $first = $DB->get_record('local_ignite_sol_msg', ['id' => $thread->firstid]);
            if (!$first) {
                continue;
            }
            $cm = $cms[(int)$first->cmid] ?? null;
            $list[] = ['thread' => (int)$thread->thread, 'mode' => $first->mode, 'text' => text::clip(self::words($first), 100),
                'where' => $cm && $cm->uservisible ? place::label($cm->name, $context) : '',
                'time' => userdate($thread->latest, get_string('strftimedatetimeshort', 'langconfig'))];
        }
        return $list;
    }

    /** One of the student's own chats, oldest first, or [] when it is not theirs to open. */
    public static function open(int $thread, int $courseid, int $userid): array {
        global $DB;
        if (!self::enabled() || !memory::on($userid) || $thread < 1) {
            return [];
        }
        $messages = [];
        foreach ($DB->get_records('local_ignite_sol_msg', ['thread' => $thread, 'courseid' => $courseid, 'userid' => $userid], 'id') as $row) {
            if ($row->concern !== 'none') {
                return [];
            }
            if ($row->status === 'ok') {
                $messages[] = ['mode' => $row->mode, 'text' => self::words($row), 'answer' => (string)$row->answer];
            }
        }
        return array_slice($messages, -self::EXCHANGES);
    }

    /** What the student typed or highlighted. A draft is not repeated: it is long, and it is in their assignment. */
    private static function words(\stdClass $row): string {
        if (in_array($row->mode, ['draft', 'summary'], true)) {
            return '';
        }
        return trim((string)$row->question) !== '' ? trim((string)$row->question) : trim((string)$row->selection);
    }
}
