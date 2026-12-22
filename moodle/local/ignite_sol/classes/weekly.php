<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * One short email a week to the person who handles safety notices: how much Sol was used, what students asked most, where
 * they got stuck and one thing to fix. It names no student and quotes nobody. A chat flagged as a worry is only counted.
 */
final class weekly {
    /** How many lessons and topics are listed, and how few questions are too few to look for topics in. */
    public const LISTED = 3;
    public const FEWEST = 5;
    /** What goes to Sol: characters of one question, questions from one student, and characters in all. */
    private const EACH = 300;
    private const PERSON = 15;
    private const TOTAL = 40000;
    /** The words the Quiz Me button sends. Pressing a button is not a question about a lesson. */
    private const QUIZME = 'Quiz me! Ask me 3 new practice questions';

    public static function enabled(): bool {
        return (bool)get_config('local_ignite_sol', 'weekly');
    }

    /** Send the summary of the seven days before now. Returns false when there is nothing to send or nobody to send it to. */
    public static function send(?int $now = null): bool {
        $now ??= time();
        $lead = access::lead();
        if (!self::enabled() || !$lead) {
            return false;
        }
        $week = self::collect($now - WEEKSECS, $now);
        if (!$week['questions'] && !$week['worries']) {
            return false;
        }
        alerts::weekly($lead, self::body($week, self::topics($week['asked'])));
        return true;
    }

    /** Count the week. Site administrators are left out: they are trying Sol, not learning with it. */
    public static function collect(int $from, int $to): array {
        global $DB;
        $admins = array_map(static fn($admin): int => (int)$admin->id, get_admins());
        $worries = $DB->get_records_sql_menu("SELECT DISTINCT thread, 1 AS flagged FROM {local_ignite_sol_msg} WHERE concern <> 'none'");
        $week = ['students' => [], 'questions' => 0, 'worries' => [], 'stuck' => [], 'asked' => []];
        $each = [];
        $rows = $DB->get_recordset_select('local_ignite_sol_msg', "timecreated >= ? AND timecreated < ? AND status <> 'error'",
            [$from, $to], 'id DESC', 'id, userid, courseid, cmid, thread, mode, question, selection');
        foreach ($rows as $row) {
            $userid = (int)$row->userid;
            if (in_array($userid, $admins, true)) {
                continue;
            }
            if (isset($worries[$row->thread])) {
                $week['worries'][$row->thread] = true;
                continue;
            }
            $week['students'][$userid] = true;
            $week['questions']++;
            if ($row->mode === 'stuck' && $row->cmid) {
                $week['stuck'][$row->courseid . ':' . $row->cmid][$userid] = true;
            }
            $words = self::words($row);
            if ($words !== '' && ($each[$userid] = ($each[$userid] ?? 0) + 1) <= self::PERSON) {
                $week['asked'][] = [(int)$row->courseid, (int)$row->cmid, $words];
            }
        }
        $rows->close();
        $week['students'] = count($week['students']);
        $week['worries'] = count($week['worries']);
        $stuck = array_map('count', $week['stuck']);
        arsort($stuck);
        $week['stuck'] = [];
        foreach ($stuck as $key => $students) {
            [$courseid, $cmid] = array_map('intval', explode(':', $key));
            $where = self::where($courseid, $cmid);
            if ($where !== '' && count($week['stuck']) < self::LISTED) {
                $week['stuck'][$where] = $students;
            }
        }
        return $week;
    }

    /** What students asked most, and one thing to fix, in Sol's words. Null when Sol could not say; the email still goes. */
    public static function topics(array $asked): ?array {
        if (count($asked) < self::FEWEST) {
            return ['topics' => [], 'fix' => ''];
        }
        if (limits::state(limits::spent(), limits::budget()) === 'over') {
            return null;
        }
        $lines = '';
        foreach ($asked as [$courseid, $cmid, $words]) {
            $line = '[' . (self::where($courseid, $cmid) ?: '?') . '] ' . $words . "\n";
            if (text::units($lines . $line) > self::TOTAL) {
                break;
            }
            $lines .= $line;
        }
        try {
            $reply = client::ask(['mode' => 'weekly', 'work' => $lines]);
        } catch (\Throwable $error) {
            // Never the reason: it may hold students' words or service detail.
            error_log('Ignite Sol: the weekly summary went out without topics.');
            return null;
        }
        // The service answers with the topics on lines of their own, an empty line, then the thing to fix, if any. A lone dash means no topic.
        [$topics, $fix] = array_pad(explode("\n\n", $reply['answer'], 2), 2, '');
        return $reply['status'] !== 'ok' ? null
            : ['topics' => array_slice(array_values(array_filter(array_map('trim', explode("\n", $topics)), static fn($topic) => $topic !== '' && $topic !== '-')), 0, self::LISTED), 'fix' => trim($fix)];
    }

    /** The email. */
    public static function body(array $week, ?array $said): string {
        $say = static fn(string $key, $with = null): string => get_string('weekly_' . $key, 'local_ignite_sol', $with);
        $list = static fn(string $title, array $items): string => $title . "\n" . implode("\n", array_map(static fn($item) => '- ' . $item, $items));
        $parts = [$say('count', (object)['students' => $week['students'], 'questions' => $week['questions']])];
        if ($said === null) {
            $parts[] = $say('notopics');
        } else if ($said['topics']) {
            $parts[] = $list($say('asked'), $said['topics']);
        }
        if ($week['stuck']) {
            $parts[] = $list($say('stuck'), array_map(static fn($where, $students) => $say('stuck_line', (object)['where' => $where, 'students' => $students]),
                array_keys($week['stuck']), $week['stuck']));
        }
        if ($said && $said['fix'] !== '') {
            $parts[] = $say('fix') . "\n" . $said['fix'];
        }
        if ($week['worries']) {
            $parts[] = $say('worries', (object)['count' => $week['worries'],
                'url' => (new \moodle_url('/local/ignite_sol/logs.php'))->out(false)]);
        }
        return implode("\n\n", $parts);
    }

    /** What a student typed or highlighted, on one line. Their own work is left out, and so are buttons with no words. */
    private static function words(\stdClass $row): string {
        if (in_array($row->mode, ['draft', 'summary', 'translate'], true)) {
            return '';
        }
        $words = trim((string)$row->question) !== '' ? (string)$row->question : (string)$row->selection;
        $words = trim(preg_replace('/\s+/u', ' ', $words) ?? '');
        return str_starts_with($words, self::QUIZME) ? '' : text::clip($words, self::EACH);
    }

    /** The course and activity as staff know them, or '' when it has been deleted. */
    private static function where(int $courseid, int $cmid): string {
        global $DB;
        static $names = [];
        $key = $courseid . ':' . $cmid;
        if (!isset($names[$key])) {
            $names[$key] = '';
            $course = $DB->get_record('course', ['id' => $courseid]);
            $cm = $course && $cmid ? (get_fast_modinfo($course)->get_cms()[$cmid] ?? null) : null;
            if ($course && ($cm || !$cmid)) {
                $context = \context_course::instance($courseid);
                $names[$key] = place::label($course->fullname, $context) . ($cm ? ': ' . place::label($cm->name, $context) : '');
            }
        }
        return $names[$key];
    }
}
