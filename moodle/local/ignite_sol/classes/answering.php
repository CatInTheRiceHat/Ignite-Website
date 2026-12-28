<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * Sol answers the questions students ask in comments under an activity (the Ignite comments plugin), once it has checked
 * them and classmates can see them. A comment that asks nothing gets no reply. What needs a person at Ignite goes to Needs a Person (queue.php), and staff are told, as with
 * handed-in work. Comments by staff and course developers are left alone.
 */
final class answering {
    /** How much of the talk around a comment goes to Sol, in the units its service counts. */
    public const THREAD = 6000;
    /** How each part of that talk is labelled. No names leave Moodle. */
    private const WHO = ['self' => 'This student', 'classmate' => 'A classmate', 'team' => 'Ignite team', 'sol' => 'You'];

    /** Ask Sol to answer a comment that classmates can now see. Never throws: the comment is fine without an answer. */
    public static function queue(int $id, int $userid, int $courseid, int $cmid): void {
        try {
            if (work::enabled('answers', $courseid)) {
                work::queue('answer', $id, $userid, $courseid, $cmid);
            }
        } catch (\Throwable $error) {
            error_log('Ignite Sol: a comment could not be queued for an answer.');
        }
    }

    /** Answer one comment and return the fields of its queue row. */
    public static function check(\stdClass $work): array {
        global $DB;
        $comment = $DB->get_record('local_ignite_comments', ['id' => $work->itemid]);
        $cm = $comment ? get_coursemodule_from_id('', $comment->cmid) : null;
        if (!$comment || !$cm || $comment->state !== 'visible') {
            return ['state' => 'done', 'note' => 'gone'];
        }
        $around = \local_ignite_comments\thread::around($comment);
        // What the team writes needs no answer from Sol, and neither does a comment the team has answered already.
        if ((int)$comment->staff || \local_ignite_comments\thread::developers([(int)$comment->userid])
                || array_filter($around, static fn(array $other): bool => $other['who'] === 'team' && $other['after'])) {
            return ['state' => 'done', 'note' => 'answered'];
        }
        $place = place::describe(\context_module::instance($cm->id));
        $reply = client::ask(['mode' => 'comment', 'work' => text::clip((string)$comment->content, reader::TEXT),
            'thread' => self::talk($around), 'place' => array_intersect_key($place, array_flip(place::SENT))]);
        $now = $DB->get_record('local_ignite_comments', ['id' => $comment->id], 'id, state, content');
        if (!$now || $now->state !== 'visible') {
            // Deleted or changed while Sol was writing. A changed comment is checked first and then comes back here.
            return ['state' => 'done', 'note' => 'gone', 'reply' => $reply];
        }
        if ($now->content !== $comment->content) {
            return ['state' => 'queued', 'reply' => $reply];
        }
        if ($reply['status'] !== 'ok' || !in_array($reply['verdict'], ['answer', 'person', 'skip'], true)) {
            return work::person('refused', ['reply' => $reply]);
        }
        if ($reply['concern'] === 'urgent') {
            return self::urgent($work, $comment, $cm, $place, $reply);
        }
        $result = ['verdict' => $reply['verdict'], 'note' => '', 'feedback' => '', 'checks' => $work->checks + 1, 'reply' => $reply,
            'concern' => $reply['concern']];
        // Staff gather what students dislike about Sol and AI. The comment stays up, and Sol still answers it if it asks something.
        $unhappy = !empty($reply['aboutai']);
        if ($reply['verdict'] === 'skip') {
            return $unhappy ? work::person(work::ABOUT_AI, $result) : $result;
        }
        // A problem or a suggestion that asks nothing comes without words: a person is told, and nothing is posted.
        if ($reply['answer'] !== '') {
            \local_ignite_comments\thread::answer((int)$comment->id, $reply['answer']);
            $result['feedback'] = $reply['answer'];
        }
        return $unhappy ? work::person(work::ABOUT_AI, $result) : ($reply['verdict'] === 'person' ? work::person('help', $result) : $result);
    }

    /** The talk around a comment, the newest part of it when it is long, each comment on lines of its own. */
    private static function talk(array $around): string {
        $lines = [];
        $left = self::THREAD;
        foreach (array_reverse($around) as $other) {
            $line = self::WHO[$other['who']] . ': ' . $other['content'];
            $left -= text::units($line) + 2;
            if ($left < 0) {
                break;
            }
            $lines[] = $line;
        }
        return implode("\n\n", array_reverse($lines));
    }

    /**
     * Sol let the comment through when it checked it, and now reads that its writer may be in danger. It is hidden as it
     * would have been then: only its writer sees it, with Sol's words beside it, and the safeguarding lead is told.
     */
    private static function urgent(\stdClass $work, \stdClass $comment, \stdClass $cm, array $place, array $reply): array {
        global $DB;
        $checked = $DB->get_record('local_ignite_sol_work', ['kind' => 'comment', 'itemid' => $comment->id]);
        if ($checked && (int)$checked->decidedby) {
            // A person has read it and chosen to show it.
            return ['state' => 'done', 'note' => 'answered', 'reply' => $reply];
        }
        $reason = $reply['answer'] !== '' ? $reply['answer'] : get_string('comment_revise_plain', 'local_ignite_sol');
        moderation::keep_comment($comment, $cm, $place, $reason, 'urgent');
        alerts::safeguarding((int)($checked->id ?? $work->id), $place['course'], true, (int)$comment->userid, (string)$comment->content);
        $result = ['verdict' => 'revise', 'feedback' => $reason, 'concern' => 'urgent'];
        if (!$checked) {
            return work::person('concern', $result + ['reply' => $reply]);
        }
        // Staff find it where every hidden comment is, with the buttons to show it or keep it hidden.
        work::settle($checked, work::person('concern', $result));
        return ['state' => 'done', 'note' => 'hidden', 'reply' => $reply];
    }
}