<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * Sol reads a student's forum post before classmates can. Moodle's forum has no approval step, so a new post is held
 * back with two things the forum already understands: a reply becomes private to its author, and a new discussion gets
 * a start date far in the future. Staff see held posts as usual. Approving puts both back.
 */
final class moderation {
    /** 1 January 2100: the start date of a discussion that is waiting for its check. */
    public const HOLD = 4102444800;

    /** Hold a student's new or changed post and queue its check. Staff posts and announcements are left alone. */
    public static function created(\core\event\base $event): void {
        global $DB, $USER;
        if (!work::enabled('moderation', (int)$event->courseid)) {
            return;
        }
        $postid = $event->objecttable === 'forum_discussions'
            ? (int)$DB->get_field('forum_discussions', 'firstpost', ['id' => $event->objectid]) : (int)$event->objectid;
        $post = $postid ? $DB->get_record('forum_posts', ['id' => $postid]) : null;
        if (!$post || $post->deleted) {
            return;
        }
        $discussion = $DB->get_record('forum_discussions', ['id' => $post->discussion], '*', MUST_EXIST);
        $context = $event->get_context();
        if ($DB->get_field('forum', 'type', ['id' => $discussion->forum]) === 'news'
                || has_capability('mod/forum:editanypost', $context, $post->userid)
                // A teacher who edits a student's post has read it.
                || ((int)$event->userid !== (int)$post->userid && has_capability('mod/forum:editanypost', $context, $event->userid))) {
            return;
        }
        self::hold($post, $discussion);
        work::queue('forum', (int)$post->id, (int)$post->userid, (int)$event->courseid, (int)$context->instanceid);
        if (!(defined('CLI_SCRIPT') && CLI_SCRIPT) && (int)$USER->id === (int)$post->userid) {
            \core\notification::add(get_string('forum_checking', 'local_ignite_sol'), \core\notification::INFO);
        }
    }

    public static function hold(\stdClass $post, \stdClass $discussion): void {
        global $DB;
        if ($post->parent) {
            if (!(int)$post->privatereplyto) {
                $DB->set_field('forum_posts', 'privatereplyto', $post->userid, ['id' => $post->id]);
            }
        } else if (!(int)$discussion->timestart) {
            $DB->set_field('forum_discussions', 'timestart', self::HOLD, ['id' => $discussion->id]);
        }
    }

    /** Let classmates see a post. Only what hold() set is undone, so a teacher's own private reply or dates stay. */
    public static function release(\stdClass $post, \stdClass $discussion): void {
        global $DB;
        if ($post->parent) {
            $DB->set_field('forum_posts', 'privatereplyto', 0, ['id' => $post->id, 'privatereplyto' => $post->userid]);
        } else {
            $DB->set_field('forum_discussions', 'timestart', 0, ['id' => $discussion->id, 'timestart' => self::HOLD]);
        }
    }

    /** Whether a post is being kept from classmates by hold(). */
    public static function held(\stdClass $post, \stdClass $discussion): bool {
        return $post->parent ? (int)$post->privatereplyto === (int)$post->userid : (int)$discussion->timestart === self::HOLD;
    }

    /** Check one post and return the fields of its queue row. */
    public static function check(\stdClass $work): array {
        global $DB;
        $post = $DB->get_record('forum_posts', ['id' => $work->itemid]);
        if (!$post || $post->deleted) {
            return ['state' => 'done', 'note' => 'gone'];
        }
        $discussion = $DB->get_record('forum_discussions', ['id' => $post->discussion], '*', MUST_EXIST);
        $cm = get_coursemodule_from_instance('forum', $discussion->forum, $discussion->course, false, MUST_EXIST);
        $context = \context_module::instance($cm->id);
        // Sol reads words only here. A post with a picture, a recording or a file waits for a person.
        $storage = get_file_storage();
        if (!$storage->is_area_empty($context->id, 'mod_forum', 'attachment', $post->id)
                || !$storage->is_area_empty($context->id, 'mod_forum', 'post', $post->id)
                || preg_match('~<(img|video|audio|iframe|object|embed)\b~i', (string)$post->message)) {
            return work::person('files');
        }
        $place = place::describe($context);
        $parent = $post->parent ? $DB->get_record('forum_posts', ['id' => $post->parent], 'id, message') : null;
        $reply = client::ask(['mode' => 'moderate',
            'work' => text::clip(trim($post->subject . "\n\n" . text::plain((string)$post->message)), reader::TEXT),
            'selection' => $parent ? text::clip(text::plain((string)$parent->message), client::LIMITS['selection']) : '',
            'place' => array_intersect_key($place, array_flip(place::SENT))]);
        if ((int)$DB->get_field('forum_posts', 'modified', ['id' => $post->id]) !== (int)$post->modified) {
            return ['state' => 'queued', 'reply' => $reply];
        }
        if ($reply['status'] !== 'ok' || !in_array($reply['verdict'], ['approve', 'revise'], true)) {
            return work::person('refused', ['reply' => $reply]);
        }
        $result = ['concern' => $reply['concern'], 'checks' => $work->checks + 1, 'reply' => $reply];
        if ($reply['verdict'] === 'approve' && $reply['concern'] !== 'urgent') {
            self::release($post, $discussion);
            return $result + ['verdict' => 'approve', 'note' => '', 'feedback' => ''];
        }
        // Kept from classmates. The student is told why, kindly, and where to find help if they may need it.
        $reason = $reply['answer'] !== '' ? $reply['answer'] : get_string('forum_revise_plain', 'local_ignite_sol');
        // Where each person may start one discussion, the student cannot write a new one while the hidden one is there.
        $onepost = !$post->parent && $DB->get_field('forum', 'type', ['id' => $discussion->forum]) === 'eachuser';
        $body = get_string($onepost ? 'forum_revise_onepost' : 'forum_revise_body', 'local_ignite_sol', (object)['forum' => $place['activity'],
            'reason' => $reason, 'human' => preg_replace('~^mailto:~', '', help::human())]);
        if ($reply['concern'] !== 'none') {
            $body .= "\n\n" . help::words((string)$DB->get_field('user', 'country', ['id' => $post->userid]));
        }
        alerts::student((int)$post->userid, 'moderation', get_string('forum_revise_subject', 'local_ignite_sol'), $body,
            $post->parent ? new \moodle_url('/mod/forum/discuss.php', ['d' => $discussion->id], 'p' . $post->id)
                : new \moodle_url('/mod/forum/view.php', ['id' => $cm->id]));
        if ($reply['concern'] === 'urgent') {
            alerts::safeguarding((int)$work->id, $place['course'], true, (int)$post->userid,
                trim($post->subject . "\n\n" . text::plain((string)$post->message)));
            return work::person('concern', $result + ['verdict' => 'revise', 'feedback' => $reason]);
        }
        if ($onepost) {
            return work::person('onepost', $result + ['verdict' => 'revise', 'feedback' => $reason]);
        }
        return $result + ['verdict' => 'revise', 'note' => '', 'feedback' => $reason];
    }

    /** How much of the lesson goes to Sol with a comment: enough to tell whether the comment belongs under it. */
    public const LESSON = 4000;

    /**
     * Check one comment written under an activity (the Ignite comments plugin) and return the fields of its queue row.
     * A student's comment is saved in the state 'held', which only its writer and staff can see, and Sol's approval makes
     * it 'visible'. One Sol does not approve becomes 'hidden' and keeps the reason the writer is shown beside it.
     */
    public static function comment(\stdClass $work): array {
        global $DB;
        $comment = $DB->get_record('local_ignite_comments', ['id' => $work->itemid]);
        $cm = $comment ? get_coursemodule_from_id('', $comment->cmid) : null;
        // 'hidden' is here for a comment that a staff member sends back to Sol.
        if (!$comment || !$cm || !in_array($comment->state, ['held', 'hidden'], true)) {
            return ['state' => 'done', 'note' => 'gone'];
        }
        $context = \context_module::instance($cm->id);
        $place = place::describe($context, self::LESSON);
        $parent = $comment->parent ? $DB->get_record('local_ignite_comments', ['id' => $comment->parent], 'id, content') : null;
        $reply = client::ask(['mode' => 'moderate',
            'work' => text::clip((string)$comment->content, reader::TEXT),
            'selection' => $parent ? text::clip((string)$parent->content, client::LIMITS['selection']) : '',
            'place' => array_intersect_key($place, array_flip(place::SENT))]);
        // Deleted, or settled by a person, while Sol was reading.
        if ($DB->get_field('local_ignite_comments', 'state', ['id' => $comment->id]) !== $comment->state) {
            return ['state' => 'done', 'note' => 'gone', 'reply' => $reply];
        }
        if ($reply['status'] !== 'ok' || !in_array($reply['verdict'], ['approve', 'revise'], true)) {
            return work::person('refused', ['reply' => $reply]);
        }
        $result = ['concern' => $reply['concern'], 'checks' => $work->checks + 1, 'reply' => $reply];
        if ($reply['verdict'] === 'approve' && $reply['concern'] !== 'urgent') {
            $DB->update_record('local_ignite_comments', (object)['id' => $comment->id, 'state' => 'visible', 'reason' => null,
                'timemodified' => time()]);
            answering::queue((int)$comment->id, (int)$comment->userid, (int)$work->courseid, (int)$work->cmid);
            return $result + ['verdict' => 'approve', 'note' => '', 'feedback' => ''];
        }
        // Kept from classmates. The student reads why beside the comment and in a notice, and where to find help if they may need it.
        $reason = $reply['answer'] !== '' ? $reply['answer'] : get_string('comment_revise_plain', 'local_ignite_sol');
        self::keep_comment($comment, $cm, $place, $reason, $reply['concern']);
        if ($reply['concern'] === 'urgent') {
            alerts::safeguarding((int)$work->id, $place['course'], true, (int)$comment->userid, (string)$comment->content);
            return work::person('concern', $result + ['verdict' => 'revise', 'feedback' => $reason]);
        }
        return $result + ['verdict' => 'revise', 'note' => '', 'feedback' => $reason];
    }

    /** Hide a comment from classmates and tell its writer why, with where to find help when they may need it. */
    public static function keep_comment(\stdClass $comment, \stdClass $cm, array $place, string $reason, string $concern): void {
        global $DB;
        $DB->update_record('local_ignite_comments', (object)['id' => $comment->id, 'state' => 'hidden', 'reason' => $reason,
            'timemodified' => time()]);
        $body = get_string('comment_revise_body', 'local_ignite_sol', (object)['activity' => $place['activity'],
            'reason' => $reason, 'human' => preg_replace('~^mailto:~', '', help::human())]);
        if ($concern !== 'none') {
            $body .= "\n\n" . help::words((string)$DB->get_field('user', 'country', ['id' => $comment->userid]));
        }
        alerts::student((int)$comment->userid, 'moderation', get_string('comment_revise_subject', 'local_ignite_sol'), $body,
            new \moodle_url('/mod/' . $cm->modname . '/view.php', ['id' => $cm->id], 'ignite-comments'));
    }

    /** A staff member shows a comment to the class, or keeps it from them. */
    public static function decide_comment(int $id, bool $show): void {
        global $DB;
        $comment = $DB->get_record('local_ignite_comments', ['id' => $id]);
        $state = $comment->state ?? '';
        if (!in_array($state, ['held', 'hidden'], true)) {
            return;
        }
        if ($show) {
            $DB->update_record('local_ignite_comments', (object)['id' => $id, 'state' => 'visible', 'reason' => null,
                'timemodified' => time()]);
            answering::queue($id, (int)$comment->userid, (int)$comment->courseid, (int)$comment->cmid);
        } else if ($state === 'held') {
            // Sol could not check it and a person kept it back, so its writer is no longer told that Sol is reading it.
            $DB->update_record('local_ignite_comments', (object)['id' => $id, 'state' => 'hidden',
                'reason' => get_string('comment_kept', 'local_ignite_sol'), 'timemodified' => time()]);
        }
    }
}