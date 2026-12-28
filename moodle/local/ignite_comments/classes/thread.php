<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_comments;

defined('MOODLE_INTERNAL') || die();

/** The comments under one activity: who sees which, and what posting, changing, upvoting and deleting do. */
final class thread {
    /** Characters in one comment, at most. */
    public const MAX = 2000;
    /** Top-level comments loaded at a time. Each comes with all of its replies. */
    public const PAGE = 20;
    /** Comments one student may post or change in an hour. Each one can be a check by Sol. */
    public const HOURLY = 15;
    /** Activity types with no comments until the setting says otherwise: a quiz's answers stay out of sight, and a forum is already a discussion. */
    public const SKIPPED = ['quiz', 'forum'];
    /** Characters in a person's own tag, at most. */
    public const TAG = 30;
    /** The kind of role a course developer holds. Whoever holds one carries the team tag in every course. */
    public const DEVELOPER = 'coursecreator';
    /** The orders a list can come in. */
    public const SORTS = ['top' => 'c.votes DESC, c.timecreated DESC, c.id DESC', 'new' => 'c.timecreated DESC, c.id DESC'];

    public static function enabled(): bool {
        return (bool)get_config('local_ignite_comments', 'enabled');
    }

    /** Activity types that get no comments. */
    public static function skipped(): array {
        $set = get_config('local_ignite_comments', 'skipped');
        return $set === false ? self::SKIPPED : array_values(array_filter(explode(',', (string)$set)));
    }

    /** Whether activities of this type have comments at all. Those on the site's front page are Matches, which have none. */
    public static function offered(string $modname, int $courseid = 0): bool {
        return self::enabled() && $courseid !== (int)SITEID && !in_array($modname, self::skipped(), true);
    }

    /**
     * People whose comments carry their own tag, such as Co-Founder, in place of the team tag. The setting has one line
     * for each: their username, a bar, then the tag. Nobody can change their own username, so nobody can take a tag.
     */
    public static function tags(): array {
        $tags = [];
        foreach (preg_split('/\R/u', (string)get_config('local_ignite_comments', 'tags')) ?: [] as $line) {
            $parts = explode('|', $line, 2);
            if (count($parts) !== 2) {
                continue;
            }
            $username = mb_strtolower(trim($parts[0]), 'UTF-8');
            $tag = trim(mb_substr(self::clean(str_replace("\t", ' ', $parts[1])), 0, self::TAG, 'UTF-8'));
            if ($username !== '' && $tag !== '') {
                $tags[$username] = $tag;
            }
        }
        return $tags;
    }

    /** Which of these people are course developers: they hold a role of that kind somewhere on the site. Keyed by user ID. */
    public static function developers(array $userids): array {
        global $DB;
        if (!$userids) {
            return [];
        }
        [$in, $params] = $DB->get_in_or_equal(array_values($userids), SQL_PARAMS_NAMED, 'u');
        return $DB->get_records_sql("SELECT DISTINCT ra.userid
                  FROM {role_assignments} ra
                  JOIN {role} r ON r.id = ra.roleid
                 WHERE r.archetype = :kind AND ra.userid $in", $params + ['kind' => self::DEVELOPER]);
    }

    public static function can_view(\context $context): bool {
        return isloggedin() && !isguestuser() && has_capability('local/ignite_comments:view', $context);
    }

    public static function can_post(\context $context): bool {
        return self::can_view($context) && has_capability('local/ignite_comments:post', $context);
    }

    /** Staff: they see comments that are waiting or hidden, may delete any, and are not checked themselves. */
    public static function can_manage(\context $context): bool {
        return self::can_view($context) && has_capability('local/ignite_comments:manage', $context);
    }

    public static function require_view(\context $context): void {
        $cm = $context instanceof \context_module ? get_coursemodule_from_id('', $context->instanceid, 0, false, MUST_EXIST) : null;
        if (!$cm || !self::can_view($context) || !self::offered((string)$cm->modname, (int)$cm->course)) {
            throw new \moodle_exception('notavailable', 'local_ignite_comments');
        }
    }

    /**
     * The activity whose comments belong on the page being drawn, or null. Comments sit under an activity's own main
     * page only: not in a pop-up, not on a marking or editing screen, and not on any other kind of page.
     */
    public static function on_page(\moodle_page $page): ?\context_module {
        try {
            $context = $page->context;
            $cm = $page->cm;
        } catch (\Throwable $error) {
            return null;
        }
        if (!$context instanceof \context_module || !$cm || !self::offered((string)$cm->modname, (int)$cm->course)
                || $page->pagetype !== 'mod-' . $cm->modname . '-view' || $page->pagelayout !== 'incourse'
                // An assignment uses one address for reading the task, writing the work and marking it.
                || !in_array(optional_param('action', '', PARAM_ALPHA), ['', 'view'], true)
                || !self::can_view($context)) {
            return null;
        }
        return $context;
    }

    /** Whether Sol reads a student's comment before classmates see it, as it reads a forum post in the same course. */
    public static function checked(int $courseid): bool {
        return class_exists(\local_ignite_sol\work::class) && \local_ignite_sol\work::enabled('moderation', $courseid);
    }

    /** Whether Sol answers the comments it has checked in a course. */
    public static function answered(int $courseid): bool {
        return class_exists(\local_ignite_sol\answering::class) && \local_ignite_sol\work::enabled('answers', $courseid);
    }

    /**
     * The condition for "this person may see the comment". Classmates see what is visible. The writer also sees their
     * own while it waits or after it was kept back. Staff see everything.
     */
    private static function seen(string $alias, bool $manage, array &$params): string {
        global $USER;
        if ($manage) {
            return '1 = 1';
        }
        $name = 'me' . count($params);
        $params[$name] = (int)$USER->id;
        return "($alias.state IN ('visible', 'deleted') OR $alias.userid = :$name)";
    }

    /** One page of top-level comments with their replies, as the page script wants them. */
    public static function load(\context_module $context, string $sort = 'top', int $offset = 0): array {
        global $DB;
        $manage = self::can_manage($context);
        $params = ['cmid' => (int)$context->instanceid];
        $seen = self::seen('c', $manage, $params);
        $replyseen = self::seen('r', $manage, $params);
        // A deleted comment keeps its place only while it has a reply this person can see.
        $rows = $DB->get_records_sql("SELECT c.*
                  FROM {local_ignite_comments} c
                 WHERE c.cmid = :cmid AND c.parent = 0 AND $seen
                       AND (c.state <> 'deleted' OR EXISTS (SELECT 1 FROM {local_ignite_comments} r WHERE r.parent = c.id AND $replyseen))
              ORDER BY " . (self::SORTS[$sort] ?? self::SORTS['top']), $params, max(0, $offset), self::PAGE + 1);
        $more = count($rows) > self::PAGE;
        $rows = array_slice($rows, 0, self::PAGE, true);
        $replies = [];
        if ($rows) {
            [$in, $inparams] = $DB->get_in_or_equal(array_keys($rows), SQL_PARAMS_NAMED, 'p');
            $seen = self::seen('c', $manage, $inparams);
            $replies = $DB->get_records_sql("SELECT c.* FROM {local_ignite_comments} c WHERE c.parent $in AND $seen
                ORDER BY c.timecreated, c.id", $inparams);
        }
        $dressed = self::dress($rows + $replies, $context);
        $threads = [];
        foreach ($rows as $id => $row) {
            $threads[$id] = $dressed[$id] + ['replies' => []];
        }
        foreach ($replies as $id => $row) {
            $threads[$row->parent]['replies'][] = $dressed[$id];
        }
        return ['threads' => array_values($threads), 'more' => $more];
    }

    /** Comments as the page script shows them: with the writer's name and picture, and what this person may do. */
    private static function dress(array $rows, \context_module $context): array {
        global $DB, $OUTPUT, $USER;
        if (!$rows) {
            return [];
        }
        $manage = self::can_manage($context);
        $canpost = self::can_post($context);
        $userids = array_unique(array_filter(array_map(static fn(\stdClass $row): int => (int)$row->userid, $rows)));
        $authors = $userids ? $DB->get_records_list('user', 'id', $userids, '',
            implode(', ', array_merge(\core_user\fields::get_picture_fields(), ['username']))) : [];
        $tags = self::tags();
        $developers = self::developers($userids);
        [$in, $params] = $DB->get_in_or_equal(array_keys($rows), SQL_PARAMS_NAMED, 'c');
        $voted = $DB->get_records_select_menu('local_ignite_comments_vote', "userid = :me AND commentid $in",
            $params + ['me' => (int)$USER->id], '', 'commentid, id');
        $dressed = [];
        foreach ($rows as $id => $row) {
            $gone = $row->state === 'deleted';
            // Sol has no account, so what it wrote carries its own name and picture.
            $sol = (int)($row->solto ?? 0) > 0;
            $author = $authors[$row->userid] ?? null;
            $mine = !$gone && (int)$row->userid === (int)$USER->id;
            $dressed[$id] = [
                'id' => (int)$row->id,
                'parent' => (int)$row->parent,
                'state' => (string)$row->state,
                'content' => $gone ? '' : (string)$row->content,
                // Only the writer and staff are ever given a hidden comment, so only they read why.
                'reason' => $row->state === 'hidden' ? (string)$row->reason : '',
                'author' => $gone ? '' : ($sol ? get_string('sol', 'local_ignite_comments') : ($author ? fullname($author) : get_string('someone', 'local_ignite_comments'))),
                // Someone with no picture of their own gets their initials, as in the rest of the site.
                'picture' => $sol ? $OUTPUT->image_url('face', 'local_ignite_sol')->out(false)
                    : (!$gone && $author && (int)$author->picture > 0 ? self::picture($author) : ''),
                'initials' => !$gone && $author ? \core_user::get_initials($author) : '',
                // The team tag: for staff of this activity when they wrote it, and for course developers wherever they write.
                'staff' => !$gone && ((bool)$row->staff || isset($developers[(int)$row->userid])),
                // Their own tag when the setting gives them one. Without one, staff show the team tag.
                'tag' => !$gone && $author ? ($tags[mb_strtolower((string)$author->username, 'UTF-8')] ?? '') : '',
                'solto' => (int)($row->solto ?? 0),
                'mine' => $mine,
                'time' => (int)$row->timecreated,
                'date' => userdate($row->timecreated, get_string('strftimedatetimeshort', 'langconfig')),
                'votes' => (int)$row->votes,
                'voted' => isset($voted[$row->id]),
                'canvote' => $canpost && !$mine && $row->state === 'visible',
                'canreply' => $canpost && !$row->parent && $row->state === 'visible',
                'candelete' => !$gone && ($mine || $manage),
                'edited' => !$gone && (int)($row->timeedited ?? 0) > 0,
                // Not while Sol is reading it: the words Sol approves must be the words classmates get.
                'canedit' => $mine && $canpost && in_array($row->state, ['visible', 'hidden'], true),
            ];
        }
        return $dressed;
    }

    public static function picture(\stdClass $user): string {
        global $PAGE;
        $picture = new \user_picture($user);
        $picture->size = 100;
        return $picture->get_url($PAGE)->out(false);
    }

    /** A comment as plain text: Unix line ends, no control characters, no run of empty lines. */
    public static function clean(string $text): string {
        $text = str_replace(["\r\n", "\r"], "\n", $text);
        $text = preg_replace('/[^\P{Cc}\n\t]+/u', '', $text) ?? '';
        $text = preg_replace('/\n{3,}/', "\n\n", $text) ?? $text;
        return trim($text);
    }

    public static function find(int $id): \stdClass {
        global $DB;
        $comment = $DB->get_record('local_ignite_comments', ['id' => $id]);
        if (!$comment) {
            throw new \moodle_exception('gone', 'local_ignite_comments');
        }
        return $comment;
    }

    /**
     * Write a comment, or a reply when $parentid names a comment. The answer carries a status the page has words for:
     * ok (with the new comment), empty, toolong, limited, or gone when the comment being answered is no longer there.
     */
    public static function post(\context_module $context, int $parentid, string $content): array {
        global $DB, $USER;
        $cm = get_coursemodule_from_id('', $context->instanceid, 0, false, MUST_EXIST);
        if (!self::offered((string)$cm->modname, (int)$cm->course) || !self::can_post($context)) {
            throw new \moodle_exception('notavailable', 'local_ignite_comments');
        }
        $content = self::clean($content);
        if ($content === '') {
            return ['status' => 'empty'];
        }
        if (mb_strlen($content, 'UTF-8') > self::MAX) {
            return ['status' => 'toolong'];
        }
        if ($parentid) {
            // Replies go one level deep, under a comment classmates can see.
            $parent = $DB->get_record('local_ignite_comments', ['id' => $parentid, 'cmid' => $cm->id, 'parent' => 0, 'state' => 'visible']);
            if (!$parent) {
                return ['status' => 'gone'];
            }
        }
        $now = time();
        $staff = self::can_manage($context);
        if (!$staff && self::written((int)$USER->id, $now) >= self::HOURLY) {
            return ['status' => 'limited'];
        }
        $checked = !$staff && self::checked((int)$cm->course);
        // An older Sol would read the comment as a forum post. Better to take no comment than to show one unread.
        if ($checked && !method_exists(\local_ignite_sol\moderation::class, 'comment')) {
            throw new \moodle_exception('notavailable', 'local_ignite_comments');
        }
        // Saved and queued together, so a comment never waits for a check that nobody asked for.
        $transaction = $DB->start_delegated_transaction();
        $id = (int)$DB->insert_record('local_ignite_comments', (object)['cmid' => (int)$cm->id, 'courseid' => (int)$cm->course,
            'userid' => (int)$USER->id, 'parent' => $parentid, 'content' => $content, 'state' => $checked ? 'held' : 'visible',
            'reason' => null, 'staff' => (int)$staff, 'votes' => 0, 'timecreated' => $now, 'timemodified' => $now,
            'timeedited' => 0, 'edits' => 0, 'solto' => 0]);
        if ($checked) {
            \local_ignite_sol\work::queue('comment', $id, (int)$USER->id, (int)$cm->course, (int)$cm->id);
        }
        $transaction->allow_commit();
        return ['status' => 'ok', 'comment' => self::dress([$id => self::find($id)], $context)[$id]];
    }

    /** How much one person wrote in the last hour: each new comment, and each change to one. */
    private static function written(int $userid, int $now): int {
        global $DB;
        $params = ['userid' => $userid, 'since' => $now - HOURSECS];
        return $DB->count_records_select('local_ignite_comments', 'userid = :userid AND timecreated > :since', $params)
            + (int)array_sum($DB->get_fieldset_select('local_ignite_comments', 'edits', 'userid = :userid AND timeedited > :since', $params));
    }

    /**
     * Change the words of your own comment. The answer carries a status as a new comment's does: ok (with the comment
     * as it now stands), empty, toolong or limited. Sol reads a student's new words before classmates see them, so the
     * comment waits again, and from then on it says that it was edited. Upvotes and replies stay.
     */
    public static function edit(\stdClass $comment, \context_module $context, string $content): array {
        global $DB, $USER;
        $cm = get_coursemodule_from_id('', $context->instanceid, 0, false, MUST_EXIST);
        // A comment Sol is still reading is left alone until Sol is done, so that no words go to classmates unread.
        if (!self::offered((string)$cm->modname, (int)$cm->course) || !self::can_post($context) || (int)$comment->userid !== (int)$USER->id
                || (int)$comment->cmid !== (int)$cm->id || !in_array($comment->state, ['visible', 'hidden'], true)) {
            throw new \moodle_exception('notavailable', 'local_ignite_comments');
        }
        $content = self::clean($content);
        if ($content === '') {
            return ['status' => 'empty'];
        }
        if (mb_strlen($content, 'UTF-8') > self::MAX) {
            return ['status' => 'toolong'];
        }
        $id = (int)$comment->id;
        // Saved with the same words: nothing changed, so nothing is checked again and nothing says "Edited".
        if ($content === (string)$comment->content) {
            return ['status' => 'ok', 'comment' => self::dress([$id => $comment], $context)[$id]];
        }
        $now = time();
        $staff = self::can_manage($context);
        if (!$staff && self::written((int)$USER->id, $now) >= self::HOURLY) {
            return ['status' => 'limited'];
        }
        $checked = !$staff && self::checked((int)$cm->course);
        if ($checked && !method_exists(\local_ignite_sol\moderation::class, 'comment')) {
            throw new \moodle_exception('notavailable', 'local_ignite_comments');
        }
        // Changes are counted in runs: an hour without one starts the count again.
        $run = (int)($comment->timeedited ?? 0) > $now - HOURSECS ? (int)$comment->edits : 0;
        $transaction = $DB->start_delegated_transaction();
        $DB->update_record('local_ignite_comments', (object)['id' => $id, 'content' => $content, 'state' => $checked ? 'held' : 'visible',
            'reason' => null, 'staff' => (int)$staff, 'timemodified' => $now, 'timeedited' => $now, 'edits' => $run + 1]);
        // Sol's answer was to the words as they were. It answers the new ones once it has checked them.
        self::unanswer($comment);
        if ($checked) {
            \local_ignite_sol\work::queue('comment', $id, (int)$USER->id, (int)$cm->course, (int)$cm->id);
        }
        $transaction->allow_commit();
        return ['status' => 'ok', 'comment' => self::dress([$id => self::find($id)], $context)[$id]];
    }

    /** Upvote someone else's comment, or take the upvote back. */
    public static function vote(\stdClass $comment, \context_module $context, bool $on): array {
        global $DB, $USER;
        if (!self::can_post($context) || $comment->state !== 'visible' || (int)$comment->userid === (int)$USER->id) {
            throw new \moodle_exception('notavailable', 'local_ignite_comments');
        }
        $mine = ['commentid' => (int)$comment->id, 'userid' => (int)$USER->id];
        if (!$on) {
            $DB->delete_records('local_ignite_comments_vote', $mine);
        } else if (!$DB->record_exists('local_ignite_comments_vote', $mine)) {
            try {
                $DB->insert_record('local_ignite_comments_vote', (object)($mine + ['timecreated' => time()]));
            } catch (\dml_exception $error) {
                // Pressed twice at once: the first press already counted.
                $on = true;
            }
        }
        return ['votes' => self::recount((int)$comment->id), 'voted' => $on];
    }

    private static function recount(int $id): int {
        global $DB;
        $votes = $DB->count_records('local_ignite_comments_vote', ['commentid' => $id]);
        $DB->set_field('local_ignite_comments', 'votes', $votes, ['id' => $id]);
        return $votes;
    }

    /** Delete your own comment, or anyone's for staff. 'kept' says an empty place stays because others replied. */
    public static function remove(\stdClass $comment, \context_module $context): array {
        global $USER;
        $mine = (int)$comment->userid === (int)$USER->id && self::can_view($context);
        if ($comment->state === 'deleted' || !($mine || self::can_manage($context))) {
            throw new \moodle_exception('notavailable', 'local_ignite_comments');
        }
        return ['kept' => self::erase($comment)];
    }

    /**
     * Take a comment away for good. One that has replies leaves an empty place with no name and no words, so that the
     * replies keep their thread. Returns whether such a place was left.
     */
    public static function erase(\stdClass $comment): bool {
        global $DB;
        // What Sol answered goes with the comment it answered.
        self::unanswer($comment);
        $DB->delete_records('local_ignite_comments_vote', ['commentid' => $comment->id]);
        if (!(int)$comment->parent && $DB->record_exists('local_ignite_comments', ['parent' => $comment->id])) {
            $DB->update_record('local_ignite_comments', (object)['id' => $comment->id, 'userid' => 0, 'content' => null,
                'reason' => null, 'state' => 'deleted', 'staff' => 0, 'votes' => 0, 'timemodified' => time(), 'timeedited' => 0, 'edits' => 0]);
            return true;
        }
        $DB->delete_records('local_ignite_comments', ['id' => $comment->id]);
        // The last reply under an empty place takes the place with it.
        if ((int)$comment->parent && !$DB->record_exists('local_ignite_comments', ['parent' => $comment->parent])) {
            $DB->delete_records('local_ignite_comments', ['id' => $comment->parent, 'state' => 'deleted']);
        }
        return false;
    }

    /**
     * Put Sol's answer in a comment's thread, in place of any earlier answer to the same comment. Returns false when the
     * comment is no longer there for classmates to see, and then nothing is posted.
     */
    public static function answer(int $id, string $words): bool {
        global $DB;
        $comment = $DB->get_record('local_ignite_comments', ['id' => $id, 'state' => 'visible']);
        $words = trim(mb_substr(self::clean($words), 0, self::MAX, 'UTF-8'));
        if (!$comment || (int)$comment->solto || $words === '') {
            return false;
        }
        $now = time();
        $transaction = $DB->start_delegated_transaction();
        self::unanswer($comment);
        $DB->insert_record('local_ignite_comments', (object)['cmid' => (int)$comment->cmid, 'courseid' => (int)$comment->courseid,
            'userid' => 0, 'parent' => (int)$comment->parent ?: (int)$comment->id, 'content' => $words, 'state' => 'visible',
            'reason' => null, 'staff' => 0, 'votes' => 0, 'timecreated' => $now, 'timemodified' => $now, 'timeedited' => 0,
            'edits' => 0, 'solto' => (int)$comment->id]);
        $transaction->allow_commit();
        return true;
    }

    /** Take away Sol's answer to a comment, with its upvotes. */
    public static function unanswer(\stdClass $comment): void {
        global $DB;
        foreach ($DB->get_records('local_ignite_comments', ['parent' => (int)$comment->parent ?: (int)$comment->id,
                'solto' => (int)$comment->id], '', 'id') as $answer) {
            $DB->delete_records('local_ignite_comments_vote', ['commentid' => $answer->id]);
            $DB->delete_records('local_ignite_comments', ['id' => $answer->id]);
        }
    }

    /**
     * The rest of a comment's thread, as classmates see it, oldest first: what was written and whether by the comment's
     * own writer ('self'), a classmate, the team or Sol. 'after' says it came later than the comment. No names.
     */
    public static function around(\stdClass $comment): array {
        global $DB;
        $top = (int)$comment->parent ?: (int)$comment->id;
        $rows = $DB->get_records_select('local_ignite_comments', "(id = :top OR parent = :under) AND state = 'visible' AND id <> :self",
            ['top' => $top, 'under' => $top, 'self' => (int)$comment->id], 'timecreated, id');
        $developers = self::developers(array_unique(array_filter(array_map(static fn(\stdClass $row): int => (int)$row->userid, $rows))));
        $around = [];
        foreach ($rows as $row) {
            // An answer Sol is about to replace is not part of the talk.
            if ((int)$row->solto === (int)$comment->id) {
                continue;
            }
            $who = (int)$row->solto ? 'sol' : ((int)$row->staff || isset($developers[(int)$row->userid]) ? 'team'
                : ((int)$row->userid === (int)$comment->userid ? 'self' : 'classmate'));
            $around[] = ['who' => $who, 'content' => (string)$row->content, 'after' => (int)$row->id > (int)$comment->id];
        }
        return $around;
    }

    /** Where the signed-in person's own comments stand, for the page that is waiting to hear about a check or an answer. */
    public static function states(array $ids, ?\context_module $context = null): array {
        global $DB, $USER;
        $ids = array_slice(array_unique(array_filter(array_map('intval', $ids))), 0, 50);
        if (!$ids) {
            return [];
        }
        [$in, $params] = $DB->get_in_or_equal($ids, SQL_PARAMS_NAMED, 'c');
        $rows = $DB->get_records_select('local_ignite_comments', "id $in AND userid = :me", $params + ['me' => (int)$USER->id],
            'id', 'id, state, reason');
        $answers = [];
        if ($context && $rows) {
            [$in, $params] = $DB->get_in_or_equal(array_keys($rows), SQL_PARAMS_NAMED, 'a');
            foreach (self::dress($DB->get_records_select('local_ignite_comments', "solto $in AND state = 'visible' AND cmid = :cmid",
                    $params + ['cmid' => (int)$context->instanceid], 'id'), $context) as $answer) {
                $answers[$answer['solto']] = $answer;
            }
        }
        $states = [];
        foreach ($rows as $row) {
            $states[] = ['id' => (int)$row->id, 'state' => (string)$row->state,
                'reason' => $row->state === 'hidden' ? (string)$row->reason : '']
                + (isset($answers[(int)$row->id]) ? ['answer' => $answers[(int)$row->id]] : []);
        }
        return $states;
    }

    /** Everything one person wrote and upvoted, everywhere or under one activity. */
    public static function erase_user(int $userid, ?int $cmid = null): void {
        global $DB;
        $params = ['userid' => $userid] + ($cmid ? ['cmid' => $cmid] : []);
        $where = 'userid = :userid' . ($cmid ? ' AND commentid IN (SELECT id FROM {local_ignite_comments} WHERE cmid = :cmid)' : '');
        $upvoted = $DB->get_fieldset_select('local_ignite_comments_vote', 'commentid', $where, $params);
        $DB->delete_records_select('local_ignite_comments_vote', $where, $params);
        foreach ($upvoted as $id) {
            self::recount((int)$id);
        }
        // Replies first, so that a comment answered only by its own writer goes entirely.
        foreach ($DB->get_records('local_ignite_comments', $params, 'parent DESC, id DESC') as $comment) {
            self::erase($comment);
        }
    }

    /** Every comment under one activity ('cmid') or in one course ('courseid'), with its upvotes. */
    public static function purge(string $field, int $id): void {
        global $DB;
        if (!in_array($field, ['cmid', 'courseid'], true)) {
            throw new \coding_exception('Comments are purged by cmid or courseid.');
        }
        $DB->delete_records_select('local_ignite_comments_vote',
            "commentid IN (SELECT id FROM {local_ignite_comments} WHERE $field = :id)", ['id' => $id]);
        $DB->delete_records('local_ignite_comments', [$field => $id]);
    }

    public static function user_deleted(\core\event\user_deleted $event): void {
        self::erase_user((int)$event->objectid);
    }

    public static function module_deleted(\core\event\course_module_deleted $event): void {
        self::purge('cmid', (int)$event->objectid);
    }

    public static function course_deleted(\core\event\course_deleted $event): void {
        self::purge('courseid', (int)$event->objectid);
    }
}