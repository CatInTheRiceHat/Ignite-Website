<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * The queue of things Sol does without a student waiting: checking handed-in work, forum posts and comments, and
 * answering comments. Moodle's task runner does
 * each check, so a slow or absent Sol service never holds up a student's page.
 */
final class work {
    /** Tries at one check before a person is asked to look instead. */
    public const TRIES = 4;
    /** Why Sol gave a 0: it could not read the work, or the link was not shared. */
    public const UNREAD = ['unreadable', 'closed'];
    /** The student wants a person to grade the work, so Sol leaves it alone. */
    public const ASKED = 'asked';
    /** A comment that is unhappy with Sol or with AI. These have a list of their own, which keeps them once they are dealt with. */
    public const ABOUT_AI = 'aboutai';
    /** Work held with proof of AI, as a condition on {local_ignite_sol_work} w. It has a list of its own. */
    private const AI = "(w.kind = 'assign' AND w.state = 'review' AND w.note = 'ai')";
    /**
     * A comment classmates can see, which Sol only flagged as a worry, while its answer to the same comment waits for a person too:
     * one card is enough, and the answer's has the most on it. An answer in the list about AI does not count, because nobody has
     * to act on that list.
     */
    private const TWICE = "(w.kind = 'comment' AND w.state = 'done' AND w.verdict = 'approve' AND EXISTS (SELECT 1 FROM {local_ignite_sol_work} answer"
        . " WHERE answer.kind = 'answer' AND answer.itemid = w.itemid AND answer.note <> 'aboutai'"
        . " AND (answer.state = 'review' OR (answer.state = 'done' AND answer.decidedby = 0 AND answer.concern <> 'none'))))";
    /** A comment that passed Sol's check, when Sol has also settled whether to answer it: that row says all there is to say. One with a
     * worry counts once a person has dealt with it, if the row of the answer shows the same worry. */
    private const PASSED = "(w.kind = 'comment' AND w.state = 'done' AND w.verdict = 'approve' AND EXISTS (SELECT 1"
        . " FROM {local_ignite_sol_work} reply WHERE reply.kind = 'answer' AND reply.itemid = w.itemid AND reply.verdict <> ''"
        . " AND (w.concern = 'none' OR (w.decidedby <> 0 AND reply.decidedby <> 0 AND reply.concern = w.concern))))";
    /** Seconds to wait before each further try. */
    private const WAITS = [60, 300, 900];

    /**
     * What waits for a person, as a condition on {local_ignite_sol_work} w: what Sol could not settle, the posts it kept
     * hidden and anything it flagged as a worry, until a staff member has dealt with them.
     *
     * @param string $which 'ai' (work held with proof of AI), 'assignments' (the other work), 'aboutai' (comments unhappy with Sol or
     *     AI), 'comments' (everything else written for others to read) or '' for all of it
     */
    public static function attention(string $which = ''): string {
        return "(w.state = 'review' OR (w.state = 'done' AND w.decidedby = 0 AND w.kind <> 'spark'"
            . " AND ((w.kind IN ('forum', 'comment') AND w.verdict = 'revise') OR w.concern <> 'none')))"
            . ' AND NOT ' . self::TWICE
            . (['ai' => ' AND ' . self::AI, 'assignments' => " AND w.kind = 'assign' AND NOT " . self::AI,
                'aboutai' => " AND w.note = 'aboutai'", 'comments' => " AND w.kind <> 'assign' AND w.note <> 'aboutai'"][$which] ?? '');
    }

    /** Everything Sol has checked, as a condition on {local_ignite_sol_work} w, with each comment in it once. */
    public static function everything(): string {
        return 'NOT ' . self::TWICE . ' AND NOT ' . self::PASSED;
    }

    /** The worry Sol flagged when it checked a comment, which waits on the card of its answer to that comment (see TWICE), or null. */
    public static function shared(\stdClass $work): ?\stdClass {
        global $DB;
        if ($work->kind !== 'answer' || $work->note === self::ABOUT_AI
                || !($work->state === 'review' || ($work->state === 'done' && !(int)$work->decidedby && $work->concern !== 'none'))) {
            return null;
        }
        $check = $DB->get_record('local_ignite_sol_work', ['kind' => 'comment', 'itemid' => $work->itemid, 'state' => 'done',
            'verdict' => 'approve', 'decidedby' => 0]);
        return $check && $check->concern !== 'none' ? $check : null;
    }

    /** How many assignments, how many with proof of AI, how many comments unhappy with AI, and how many other comments and posts wait for a person. */
    public static function waiting(): array {
        global $DB;
        static $found = null;
        if ($found === null) {
            $what = 'CASE WHEN ' . self::AI . " THEN 'ai' WHEN w.kind = 'assign' THEN 'assignments' WHEN w.note = 'aboutai' THEN 'aboutai' ELSE 'comments' END";
            $rows = $DB->get_records_sql_menu("SELECT $what AS what, COUNT(1)
                  FROM {local_ignite_sol_work} w WHERE " . self::attention() . " GROUP BY $what");
            $found = ['comments' => (int)($rows['comments'] ?? 0), 'assignments' => (int)($rows['assignments'] ?? 0),
                'ai' => (int)($rows['ai'] ?? 0), 'aboutai' => (int)($rows['aboutai'] ?? 0)];
        }
        return $found;
    }

    /** Whether Sol does this job ('grading', 'moderation' or 'answers') in a course, or reads the high school forum ('community'), which belongs to no course. */
    public static function enabled(string $job, int $courseid): bool {
        if ($job === 'community') {
            return get_config('local_ignite_sol', 'enabled') && class_exists(\local_ignite_forum\board::class)
                && \local_ignite_forum\board::enabled() && !access::missing(false);
        }
        // Sol answers only comments it has checked, so that nobody unsafe gets a public reply from it.
        if ($job === 'answers' && (!self::enabled('moderation', $courseid) || !method_exists(\local_ignite_comments\thread::class, 'answer')
                || !\local_ignite_comments\thread::enabled())) {
            return false;
        }
        return get_config('local_ignite_sol', 'enabled') && get_config('local_ignite_sol', $job)
            && in_array($courseid, access::courses(), true) && !access::missing(false);
    }

    /** A student handed in work. */
    public static function submitted(\mod_assign\event\assessable_submitted $event): void {
        global $DB;
        try {
            if (!self::enabled('grading', (int)$event->courseid)) {
                return;
            }
            $submission = $DB->get_record('assign_submission', ['id' => $event->objectid], 'id, userid, status');
            if ($submission && $submission->userid && $submission->status === 'submitted') {
                self::queue('assign', (int)$submission->id, (int)$submission->userid, (int)$event->courseid, (int)$event->contextinstanceid);
            }
        } catch (\Throwable $error) {
            // Handing in must never fail because of Sol. The work still shows in Moodle's own marking list.
            error_log('Ignite Sol: handed-in work could not be queued for checking.');
        }
    }

    /** A teacher graded work, in Moodle's own grading page. What Sol had left to a person is then settled, and leaves the list. */
    public static function graded(\mod_assign\event\submission_graded $event): void {
        global $DB;
        try {
            $work = $DB->get_record_sql("SELECT w.* FROM {local_ignite_sol_work} w
                     JOIN {assign_submission} s ON s.id = w.itemid
                     JOIN {assign_grades} g ON g.assignment = s.assignment AND g.userid = s.userid AND g.attemptnumber = s.attemptnumber
                    WHERE g.id = :grade AND w.kind = 'assign' AND w.state = 'review' AND w.concern = 'none'
                      AND w.note NOT IN ('" . proof::NOTE . "', 'concern')", ['grade' => $event->objectid]);
            if ($work) {
                self::decide($work, false);
            }
        } catch (\Throwable $error) {
            // Saving a grade must never fail because of Sol. The work can still be marked as done in the list.
            error_log('Ignite Sol: graded work could not be taken off the list.');
        }
    }

    /** A student wrote or changed a forum post. */
    public static function posted(\core\event\base $event): void {
        try {
            moderation::created($event);
        } catch (\Throwable $error) {
            error_log('Ignite Sol: a forum post could not be held for checking.');
        }
    }

    /** Put an item in the queue, or back in it when the student has changed it. */
    public static function queue(string $kind, int $itemid, int $userid, int $courseid, int $cmid): void {
        global $DB;
        $now = time();
        $work = $DB->get_record('local_ignite_sol_work', ['kind' => $kind, 'itemid' => $itemid]);
        if ($work) {
            if ($kind === 'assign' && $work->note === self::ASKED) {
                // The student asked for a person, so what they hand in next goes to one too.
                self::settle($work, self::person(self::ASKED, ['decidedby' => 0]));
                return;
            }
            // A check that is still waiting reads the newest version. Work Sol has marked complete is not marked again.
            if ($work->state === 'queued' || ($kind === 'assign' && $work->verdict === 'complete')) {
                return;
            }
            $DB->update_record('local_ignite_sol_work', (object)['id' => $work->id, 'state' => 'queued', 'attempts' => 0,
                'note' => self::kept($work), 'decidedby' => 0, 'timemodified' => $now]);
            $id = (int)$work->id;
        } else {
            $id = (int)$DB->insert_record('local_ignite_sol_work', (object)['kind' => $kind, 'itemid' => $itemid, 'userid' => $userid,
                'courseid' => $courseid, 'cmid' => $cmid, 'state' => 'queued', 'verdict' => '', 'note' => '', 'feedback' => null,
                'concern' => 'none', 'attempts' => 0, 'checks' => 0, 'decidedby' => 0, 'model' => null, 'inputtokens' => 0,
                'outputtokens' => 0, 'costmicros' => 0, 'timecreated' => $now, 'timemodified' => $now]);
        }
        self::schedule($id, $kind, $cmid);
    }

    public static function schedule(int $id, string $kind, int $cmid, int $when = 0): void {
        $task = new task\check_work();
        $task->set_component('local_ignite_sol');
        $task->set_custom_data(['workid' => $id]);
        if ($when) {
            $task->set_next_run_time($when);
        }
        // Marks are recorded under Sol's own account when it has one that may mark in this course.
        if ($kind === 'assign' && ($account = grading::account($cmid))) {
            $task->set_userid($account->id);
        }
        \core\task\manager::queue_adhoc_task($task);
    }

    /** Do one check. Called by the task runner; never throws, so that one bad item cannot block the rest. */
    public static function run(int $id): void {
        global $DB;
        $work = $DB->get_record('local_ignite_sol_work', ['id' => $id]);
        if (!$work || $work->state !== 'queued') {
            return;
        }
        // Counted before the check runs, so that an item which stops the task half-way is not tried for ever.
        $work->attempts++;
        $DB->set_field('local_ignite_sol_work', 'attempts', $work->attempts, ['id' => $work->id]);
        if ($work->attempts > self::TRIES) {
            self::settle($work, self::person('service'));
            return;
        }
        if (!self::enabled(['assign' => 'grading', 'spark' => 'community', 'answer' => 'answers'][$work->kind] ?? 'moderation', (int)$work->courseid)) {
            // A comment nobody answers holds nobody up, so switching answers off leaves staff no list to clear.
            self::settle($work, $work->kind === 'answer' ? ['state' => 'done', 'note' => 'off'] : self::person('off'));
            return;
        }
        // The monthly budget is a hard stop. What is waiting goes to people until it is raised or the month ends.
        if (limits::state(limits::spent(), limits::budget()) === 'over') {
            self::settle($work, self::person('budget'));
            return;
        }
        try {
            $result = match ($work->kind) {
                'assign' => grading::check($work),
                'comment' => moderation::comment($work),
                'answer' => answering::check($work),
                'spark' => \local_ignite_forum\check::run($work),
                default => moderation::check($work),
            };
        } catch (\Throwable $error) {
            // The kind of failure only: a message could carry a student's words.
            mtrace('Ignite Sol: check ' . $work->id . ' failed on try ' . $work->attempts . ' (' . get_class($error) . ').');
            if ($work->attempts >= self::TRIES) {
                self::settle($work, self::person('service'));
            } else {
                self::schedule((int)$work->id, $work->kind, (int)$work->cmid, time() + self::WAITS[$work->attempts - 1]);
            }
            return;
        }
        self::settle($work, $result);
        alerts::budget(limits::spent(), limits::budget());
    }

    /** The result for an item that a person must look at, with the reason. */
    public static function person(string $note, array $with = []): array {
        return ['state' => 'review', 'note' => $note] + $with;
    }

    /** Whether a student can ask for a person: Sol has asked them for changes, and nobody else has looked at the work yet. */
    public static function askable(?\stdClass $work): bool {
        return $work && $work->kind === 'assign' && $work->state === 'done' && $work->verdict === 'revise' && !(int)$work->decidedby;
    }

    /** A student wants a person to grade their work instead of Sol. It waits with staff, who are told. */
    public static function ask(\stdClass $work): bool {
        if (!self::askable($work)) {
            return false;
        }
        self::settle($work, self::person(self::ASKED));
        return true;
    }

    /** Record a check's result, and tell staff when a person is needed. */
    public static function settle(\stdClass $work, array $result): void {
        global $DB;
        $result += ['state' => 'done'];
        if ($work->kind === 'spark' && $result['state'] === 'review' && class_exists(\local_ignite_forum\guard::class)) {
            // The high school forum has a page of its own for what needs an adult, and tells them itself.
            \local_ignite_forum\guard::stuck((int)$work->itemid, (string)($result['note'] ?? ''));
            $result['state'] = 'done';
        }
        $row = ['id' => $work->id, 'timemodified' => time()] +
            array_intersect_key($result, array_flip(['state', 'verdict', 'note', 'feedback', 'concern', 'checks', 'decidedby']));
        if (!empty($result['reply'])) {
            $row['model'] = $result['reply']['model'];
            foreach (['inputtokens', 'outputtokens', 'costmicros'] as $field) {
                $row[$field] = (int)$work->$field + (int)$result['reply'][$field];
            }
        }
        if ($result['state'] === 'queued') {
            // The student changed it while Sol was reading: check the new version.
            $row['attempts'] = 0;
        }
        $DB->update_record('local_ignite_sol_work', (object)$row);
        if ($result['state'] === 'queued') {
            self::schedule((int)$work->id, $work->kind, (int)$work->cmid);
        } else if ($result['state'] === 'review' && (($result['note'] ?? '') !== self::ABOUT_AI || ($result['verdict'] ?? '') === 'person')) {
            // A comment that is only unhappy with AI waits in its list without a notice: nobody has to act on it.
            alerts::review((int)$work->id, $work->kind, (int)$work->courseid, (string)($result['note'] ?? ''));
        }
    }

    /** The next check has to know that a 0 was for work nobody could read, so that it does not take it for a mark that stands. */
    private static function kept(\stdClass $work): string {
        return $work->kind === 'assign' && in_array($work->note, self::UNREAD, true) ? $work->note : '';
    }

    /** A staff member sends an item back to Sol. */
    public static function again(\stdClass $work): void {
        global $DB;
        $DB->update_record('local_ignite_sol_work', (object)['id' => $work->id, 'state' => 'queued', 'attempts' => 0, 'note' => self::kept($work),
            'verdict' => $work->kind === 'assign' && $work->verdict === 'complete' ? 'complete' : '', 'decidedby' => 0, 'timemodified' => time()]);
        self::schedule((int)$work->id, $work->kind, (int)$work->cmid);
    }

    /** A staff member settles an item themselves. For a forum post or a comment, $show lets classmates see it. */
    public static function decide(\stdClass $work, bool $show): void {
        global $DB, $USER;
        $row = ['id' => $work->id, 'state' => 'done', 'decidedby' => (int)$USER->id, 'timemodified' => time()];
        if ($check = self::shared($work)) {
            // One card stood for both, so both are dealt with.
            $DB->update_record('local_ignite_sol_work', (object)(['id' => $check->id] + $row));
        }
        if ($work->kind === 'forum' && $show) {
            $post = $DB->get_record('forum_posts', ['id' => $work->itemid]);
            if ($post) {
                moderation::release($post, $DB->get_record('forum_discussions', ['id' => $post->discussion], '*', MUST_EXIST));
            }
            $row['verdict'] = 'approve';
        } else if ($work->kind === 'comment') {
            moderation::decide_comment((int)$work->itemid, $show);
            if ($show) {
                $row['verdict'] = 'approve';
            }
        }
        $DB->update_record('local_ignite_sol_work', (object)$row);
    }
}