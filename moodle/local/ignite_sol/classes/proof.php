<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * Proof that handed-in work was made with AI, for a person to judge. Sol tells the student nothing and gives no mark: the
 * work waits until a staff member presses Send Back or It's Fine. Only what a person can check for themselves counts: a
 * chatbot's own words left in the work, and weeks that were opened and handed in within the hour. How a text sounds never
 * does, because such guesses are wrong too often about people who write in a second language.
 */
final class proof {
    /** Why the work waits, in the queue. */
    public const NOTE = 'ai';
    /** The note on work a staff member has cleared: the next check gives it a normal result. */
    public const FINE = 'aifine';
    /** This many assignments of one course, each opened and handed in within the hour, are too many to have been worked on. */
    private const FAST = 3;
    /** Moodle keeps no longer preference than this. */
    private const POPUP = 1333;

    /** On unless staff switch it off. */
    public static function enabled(): bool {
        $set = get_config('local_ignite_sol', 'aiproof');
        return $set === false || (bool)$set;
    }

    /**
     * What there is to show a person about one submission, or [] when there is no proof.
     *
     * @param string[] $signs Sentences Sol says a chatbot left in the work.
     * @param string $text The work as Sol read it.
     * @param bool $attached Whether Sol also read pages or pictures, whose words are not in $text.
     * @param string $ours The assignment and its task sheet: our own words are never proof.
     * @return array ['quotes' => [['text' => string, 'seen' => bool]], 'weeks' => [['name' => string, 'opened' => int,
     *     'handed' => int]], 'code' => bool]
     */
    public static function find(array $signs, string $text, bool $attached, string $ours, \stdClass $submission, \cm_info $cm,
            \context_module $context): array {
        if (!self::enabled()) {
            return [];
        }
        $quotes = self::quotes($signs, $text, $attached, $ours);
        $weeks = self::fast($submission, $cm);
        return $quotes || $weeks ? ['quotes' => $quotes, 'weeks' => $weeks, 'code' => self::code($context, $submission)] : [];
    }

    /** The sentences that really are in the work. One from a page or a picture cannot be looked up, so staff are told to. */
    public static function quotes(array $signs, string $text, bool $attached, string $ours): array {
        // Letters and digits only, so that curly quotes, line breaks and spaces make no difference.
        $bare = static fn(string $words): string => trim(preg_replace('~[^\p{L}\p{N}]+~u', ' ', mb_strtolower($words, 'UTF-8')) ?? '');
        [$text, $ours] = [' ' . $bare($text) . ' ', ' ' . $bare($ours) . ' '];
        $found = [];
        foreach ($signs as $sign) {
            $words = $bare($sign);
            if (mb_strlen($words, 'UTF-8') < 8 || str_contains($ours, " $words ")) {
                continue;
            }
            $seen = str_contains($text, " $words ");
            if ($seen || $attached) {
                $found[$words] = ['text' => text::clip($sign, 400), 'seen' => $seen];
            }
        }
        return array_values($found);
    }

    /**
     * The assignments this student opened and handed in within the hour before this one, when they are too many. A week
     * counts as opened when the student first looked at anything in its section, so work done earlier is never counted, and
     * neither is a link Sol could not read.
     */
    private static function fast(\stdClass $submission, \cm_info $cm): array {
        global $DB;
        try {
            $rows = $DB->get_records_sql("SELECT s.id, cm.id AS cmid, s.timemodified AS handed, (SELECT MIN(l.timecreated)
                      FROM {logstore_standard_log} l JOIN {course_modules} seen ON seen.id = l.contextinstanceid
                     WHERE l.contextlevel = 70 AND l.userid = s.userid AND l.courseid = a.course AND l.action = 'viewed'
                           AND l.realuserid IS NULL AND seen.section = cm.section) AS opened
                  FROM {assign_submission} s
                  JOIN {assign} a ON a.id = s.assignment
                  JOIN {course_modules} cm ON cm.instance = a.id AND cm.course = a.course
                  JOIN {modules} m ON m.id = cm.module AND m.name = 'assign'
             LEFT JOIN {local_ignite_sol_work} w ON w.kind = 'assign' AND w.itemid = s.id
                 WHERE a.course = ? AND s.userid = ? AND s.latest = 1 AND s.status = 'submitted'
                       AND s.timemodified >= ? AND s.timemodified <= ?
                       AND (w.note IS NULL OR w.note NOT IN ('unreadable', 'closed'))
              ORDER BY s.timemodified, s.id",
                [(int)$cm->course, (int)$submission->userid, (int)$submission->timemodified - HOURSECS, (int)$submission->timemodified]);
        } catch (\Throwable $error) {
            // The site keeps no log of visits, so there is nothing to tell the time from.
            return [];
        }
        $rows = array_filter($rows, static fn($row): bool => $row->opened && $row->handed - $row->opened <= HOURSECS);
        if (count($rows) < self::FAST || !isset($rows[$submission->id])) {
            return [];
        }
        $modinfo = get_fast_modinfo((int)$cm->course);
        return array_values(array_map(static fn($row): array => ['name' => self::name($modinfo->get_cm((int)$row->cmid)),
            'opened' => (int)$row->opened, 'handed' => (int)$row->handed], $rows));
    }

    /** Whether a Word file was made by a program and not in a word processor. Chatbots make files this way, but so may others: only ever a clue. */
    private static function code(\context_module $context, \stdClass $submission): bool {
        foreach (get_file_storage()->get_area_files($context->id, 'assignsubmission_file', 'submission_files', $submission->id,
                'timemodified, id', false) as $file) {
            if (strtolower(pathinfo($file->get_filename(), PATHINFO_EXTENSION)) !== 'docx' || $file->get_filesize() > 25 * 1024 * 1024) {
                continue;
            }
            $path = tempnam(sys_get_temp_dir(), 'sol');
            try {
                file_put_contents($path, $file->get_content());
                $zip = new \ZipArchive();
                if ($zip->open($path) === true) {
                    $about = (string)$zip->getFromName('docProps/core.xml', 20000);
                    $zip->close();
                    if (stripos($about, 'python-docx') !== false) {
                        return true;
                    }
                }
            } catch (\Throwable $error) {
                continue;
            } finally {
                @unlink($path);
            }
        }
        return false;
    }

    /** An assignment's name the way a sentence can use it: "Submit Case Study 1" is about Case Study 1. */
    public static function name(\cm_info $cm): string {
        $name = place::label($cm->name, \context_module::instance((int)$cm->id));
        return preg_replace('~^submit\s+(?=\S)~i', '', $name) ?? $name;
    }

    /** The minutes from opening the first of these assignments to handing in the last. */
    private static function minutes(array $weeks): int {
        return $weeks ? max(1, (int)round((max(array_column($weeks, 'handed')) - min(array_column($weeks, 'opened'))) / 60)) : 0;
    }

    /** Read back what was kept in the queue. */
    public static function kept(?string $feedback): array {
        $proof = json_decode((string)$feedback, true);
        return (is_array($proof) ? $proof : []) + ['quotes' => [], 'weeks' => [], 'code' => false];
    }

    /** The proof as staff see it. The student's words are escaped. */
    public static function html(array $proof): string {
        $say = static fn(string $key, $a = null): string => get_string($key, 'local_ignite_sol', $a);
        $html = '';
        if ($proof['quotes']) {
            $html .= '<p class="mb-1"><strong>' . s($say('ai_quotes')) . '</strong></p>';
            foreach ($proof['quotes'] as $quote) {
                $html .= '<blockquote class="border-start ps-2 mb-1" dir="auto">' . s($quote['text']) . '</blockquote>'
                    . ($quote['seen'] ? '' : '<p class="small mb-1">' . s($say('ai_unseen')) . '</p>');
            }
        }
        if ($proof['weeks']) {
            $clock = static fn(int $time): string => userdate($time, get_string('strftimedatetimeshort', 'langconfig'));
            $html .= '<p class="mb-1"><strong>' . s($say('ai_fast', self::counts($proof['weeks']))) . '</strong></p><ul class="mb-1 ps-3">';
            foreach ($proof['weeks'] as $week) {
                $html .= '<li>' . s($say('ai_week', (object)['name' => $week['name'], 'opened' => $clock($week['opened']),
                    'handed' => $clock($week['handed'])])) . '</li>';
            }
            $html .= '</ul>';
        }
        return $html . ($proof['code'] ? '<p class="small mb-1">' . s($say('ai_code')) . '</p>' : '');
    }

    private static function counts(array $weeks): \stdClass {
        return (object)['count' => count($weeks), 'minutes' => self::minutes($weeks)];
    }

    /** What the student reads in the assignment once a staff member has sent it back. */
    public static function note(array $proof, string $name, string $human): string {
        $say = static fn(string $key, $a = null): string => s(get_string($key, 'local_ignite_sol', $a));
        $why = $proof['quotes']
            ? '<p>' . $say('back_quote') . '</p><blockquote dir="auto">' . s($proof['quotes'][0]['text']) . '</blockquote><p>' . $say('back_talking') . '</p>'
            : '<p>' . $say('back_fast', self::counts($proof['weeks'])) . '</p>';
        return '<p><strong>' . $say('back_title', $name) . '</strong></p>' . $why . '<p>' . $say('back_simple') . '</p>'
            . '<p><strong>' . $say('back_do') . '</strong></p><ol><li>' . $say('back_read') . '</li><li>' . $say('back_answer') . '</li><li>'
            . $say('back_edit') . '</li></ol><p>' . $say('back_mark') . ' <a href="' . s($human) . '">' . $say('ui_person') . '</a></p>';
    }

    /**
     * A staff member agrees: the work goes back with a note, no mark and no email, and the disappointed Sol waits on the
     * student's Home. False when the work has changed or has a mark by now, and then nothing is done.
     */
    public static function send_back(\stdClass $work): bool {
        global $DB, $USER;
        if ($work->kind !== 'assign' || $work->state !== 'review' || $work->note !== self::NOTE) {
            return false;
        }
        $proof = self::kept($work->feedback);
        $cm = get_fast_modinfo((int)$work->courseid)->get_cm((int)$work->cmid);
        $name = self::name($cm);
        $html = self::note($proof, $name, help::human());
        $transaction = $DB->start_delegated_transaction();
        if (!grading::send_back($work, $html)) {
            $transaction->allow_commit();
            return false;
        }
        $DB->update_record('local_ignite_sol_work', (object)['id' => $work->id, 'state' => 'done', 'verdict' => 'revise', 'note' => '',
            'feedback' => text::plain($html), 'decidedby' => (int)$USER->id, 'timemodified' => time()]);
        self::popup((int)$work->userid, $proof, $name);
        $transaction->allow_commit();
        return true;
    }

    /** Leave the note that pops up on the student's Home with the disappointed Sol. One they have not closed yet is added to. */
    private static function popup(int $userid, array $proof, string $name): void {
        if (!class_exists(\local_ignite_welcome\welcome::class) || !($user = \core_user::get_user($userid))) {
            return;
        }
        $say = static fn(string $key, $a = null): string => get_string($key, 'local_ignite_sol', $a);
        $waiting = trim((string)get_user_preferences(\local_ignite_welcome\welcome::STOP, '', $userid));
        $words = $waiting !== '' ? $waiting . "\n\n" . $say('popup_too', $name)
            : $say($proof['quotes'] ? 'popup_quote' : 'popup_fast', (object)(['first' => trim((string)$user->firstname), 'name' => $name]
                + (array)self::counts($proof['weeks']))) . "\n\n" . $say('popup_open', $name);
        if (mb_strlen($words, 'UTF-8') <= self::POPUP && !str_contains($waiting, $say('popup_too', $name))) {
            set_user_preference(\local_ignite_welcome\welcome::STOP, $words, $userid);
        }
    }

    /** A staff member sees nothing wrong: Sol checks the work again and gives it a normal result. */
    public static function fine(\stdClass $work): bool {
        global $DB;
        if ($work->kind !== 'assign' || $work->state !== 'review' || $work->note !== self::NOTE) {
            return false;
        }
        $DB->update_record('local_ignite_sol_work', (object)['id' => $work->id, 'state' => 'queued', 'attempts' => 0, 'note' => self::FINE,
            'verdict' => '', 'feedback' => null, 'decidedby' => 0, 'timemodified' => time()]);
        work::schedule((int)$work->id, $work->kind, (int)$work->cmid);
        return true;
    }
}
