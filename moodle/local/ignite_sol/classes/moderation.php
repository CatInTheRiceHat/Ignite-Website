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
            alerts::safeguarding((int)$work->id, $place['course'], true);
            return work::person('concern', $result + ['verdict' => 'revise', 'feedback' => $reason]);
        }
        if ($onepost) {
            return work::person('onepost', $result + ['verdict' => 'revise', 'feedback' => $reason]);
        }
        return $result + ['verdict' => 'revise', 'note' => '', 'feedback' => $reason];
    }
}