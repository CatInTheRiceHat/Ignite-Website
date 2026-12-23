<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_forum;

defined('MOODLE_INTERNAL') || die();

/** Sol reads each post before anyone but its writer can. This asks, and does what the answer says. */
final class check {
    /** What Sol can name that pauses the writer on the first try. */
    public const SERIOUS = ['contact', 'photos', 'sexual'];

    /** Whether Sol can read posts at the moment. */
    public static function ready(): bool {
        return class_exists(\local_ignite_sol\work::class) && \local_ignite_sol\work::enabled('community', (int)SITEID);
    }

    /** Put a post in Sol's queue. When Sol cannot read it, it waits for an adult instead: nothing is ever shown unread. */
    public static function queue(\stdClass $post): void {
        if (self::ready()) {
            \local_ignite_sol\work::queue('spark', (int)$post->id, (int)$post->userid, (int)SITEID, 0);
        } else {
            guard::stuck((int)$post->id, 'off');
        }
    }

    /** Check one post. Called by Sol's queue, and returns the fields of its queue row. A failure is thrown, and tried again there. */
    public static function run(\stdClass $work): array {
        global $DB;
        $post = $DB->get_record('local_ignite_forum', ['id' => $work->itemid]);
        if (!$post || $post->state !== 'held') {
            return ['state' => 'done', 'note' => 'gone'];
        }
        $parent = $post->parent ? $DB->get_record('local_ignite_forum', ['id' => $post->parent], 'id, title, content') : null;
        $words = static fn(\stdClass $row): string => trim($row->title . "\n\n" . $row->content);
        $reply = \local_ignite_sol\client::ask(['mode' => 'community',
            'work' => \local_ignite_sol\text::clip($words($post), \local_ignite_sol\reader::TEXT),
            'selection' => $parent ? \local_ignite_sol\text::clip($words($parent), \local_ignite_sol\client::LIMITS['selection']) : '',
            'place' => ['course' => 'Ignite Hub', 'section' => '', 'activity' => get_string('title', 'local_ignite_forum'),
                'activityType' => 'forum', 'graded' => false, 'content' => '', 'rubric' => '']]);
        // Deleted, or settled by an adult, while Sol was reading.
        if ($DB->get_field('local_ignite_forum', 'state', ['id' => $post->id]) !== 'held') {
            return ['state' => 'done', 'note' => 'gone', 'reply' => $reply];
        }
        if ($reply['status'] !== 'ok' || !in_array($reply['verdict'], ['approve', 'revise', 'person'], true)) {
            guard::stuck((int)$post->id, 'refused');
            return ['state' => 'done', 'note' => 'refused', 'reply' => $reply];
        }
        $reason = $reply['answer'] !== '' ? $reply['answer'] : get_string('reason_plain', 'local_ignite_forum');
        $result = ['state' => 'done', 'note' => '', 'verdict' => 'revise', 'feedback' => $reason, 'concern' => $reply['concern'],
            'checks' => $work->checks + 1, 'reply' => $reply];
        // Someone in danger comes before everything else, and what is serious comes before the verdict.
        if ($reply['concern'] === 'urgent') {
            $country = (string)$DB->get_field('user', 'country', ['id' => $post->userid]);
            guard::urgent($post, $reason . "\n\n" . \local_ignite_sol\help::words($country));
        } else if (in_array($reply['flag'] ?? '', self::SERIOUS, true)) {
            guard::serious($post, $reason);
        } else if ($reply['verdict'] === 'person') {
            guard::unsure($post, $reply['answer'] !== '' ? $reply['answer'] : get_string('stuck_unsure', 'local_ignite_forum'));
        } else if ($reply['verdict'] === 'revise') {
            guard::blocked($post, $reason);
        } else {
            guard::approve($post, $reply['concern'] !== 'none');
            return ['verdict' => 'approve', 'feedback' => ''] + $result;
        }
        return $result;
    }
}
