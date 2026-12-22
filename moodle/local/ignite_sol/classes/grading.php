<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * Sol checks handed-in work the way Ignite's assignments describe it: Complete, or Revise with one chance to fix it.
 * Complete work gets the assignment's full marks. Anything Sol cannot judge fairly goes to a person.
 */
final class grading {
    /** The account Sol's marks are recorded under, when one is named and may mark in this activity. */
    public static function account(int $cmid): ?\stdClass {
        $name = trim((string)get_config('local_ignite_sol', 'graderaccount'));
        if ($name === '') {
            return null;
        }
        $user = \core_user::get_user_by_username($name);
        $context = \context_module::instance($cmid, IGNORE_MISSING);
        return $user && !$user->deleted && !$user->suspended && $context
            && has_capability('mod/assign:grade', $context, $user) ? $user : null;
    }

    /** Check one submission and return the fields of its queue row. */
    public static function check(\stdClass $work): array {
        global $CFG, $DB;
        require_once($CFG->dirroot . '/mod/assign/locallib.php');
        if (function_exists('raise_memory_limit')) {
            // Phone photos are large once opened.
            raise_memory_limit(MEMORY_EXTRA);
        }
        $submission = $DB->get_record('assign_submission', ['id' => $work->itemid]);
        if (!$submission || $submission->status !== 'submitted' || !$submission->latest) {
            return ['state' => 'done', 'note' => 'gone'];
        }
        [$course, $cm] = get_course_and_cm_from_instance($submission->assignment, 'assign');
        $context = \context_module::instance($cm->id);
        $assign = new \assign($context, $cm, $course);
        $instance = $assign->get_instance();
        if ($instance->teamsubmission || $instance->blindmarking || $instance->markingworkflow) {
            return work::person('setup');
        }
        // A mark that is already there always stands, whoever gave it.
        $grade = $assign->get_user_grade($submission->userid, false, $submission->attemptnumber);
        if ($grade && $grade->grade !== null && (float)$grade->grade >= 0) {
            return ['state' => 'done', 'note' => 'marked'];
        }
        if ($assign->grading_disabled($submission->userid)) {
            return work::person('locked');
        }

        $material = self::material($context, $submission);
        // A few typed words with nothing else to open are still an answer: Sol tells the student what is missing.
        $short = trim($material['text']) !== '' && !$material['unread'] && !preg_match('~https?://~i', $material['text']);
        if (!$material['substance'] && !$short) {
            if (!$material['closed']) {
                return work::person('unreadable');
            }
            // The student pasted a link that is not shared. Telling them how to share it needs no AI.
            $feedback = ['strength' => '', 'improve' => get_string('grade_closed', 'local_ignite_sol'), 'question' => ''];
            self::publish($assign, $submission, 'revise', $feedback, false);
            self::tell((int)$submission->userid, $cm);
            return ['state' => 'done', 'verdict' => 'revise', 'note' => 'closed', 'feedback' => $feedback['improve']];
        }

        $place = place::describe($context, client::LIMITS['workcontent']);
        $text = $material['text'];
        $hidden = $material['unread'] + $material['closed'];
        if ($hidden) {
            $text = trim($text . "\n\n[$hidden more file(s) or link(s) could not be opened and are not shown here.]");
        }
        $reply = client::ask(['mode' => 'grade', 'work' => $text, 'files' => $material['files'],
            'place' => array_intersect_key($place, array_flip(place::SENT))]);
        if ((int)$DB->get_field('assign_submission', 'timemodified', ['id' => $submission->id]) !== (int)$submission->timemodified) {
            return ['state' => 'queued', 'reply' => $reply];
        }
        if ($reply['status'] !== 'ok') {
            return work::person('refused', ['reply' => $reply]);
        }
        if ($reply['concern'] === 'urgent') {
            // The safeguarding lead reads it before the student hears anything from Sol.
            alerts::safeguarding((int)$work->id, $place['course'], true, (int)$submission->userid, $text);
            return work::person('concern', ['reply' => $reply, 'concern' => 'urgent']);
        }
        if (!in_array($reply['verdict'], ['complete', 'revise'], true) || !$reply['feedback']) {
            return work::person('unsure', ['reply' => $reply, 'concern' => $reply['concern']]);
        }
        // Ignite gives one chance to fix work. If it is still not complete, a person decides what happens next.
        $second = $reply['verdict'] === 'revise' && $work->checks >= 1;
        self::publish($assign, $submission, $reply['verdict'], $reply['feedback'], $second);
        if ($reply['verdict'] === 'revise') {
            self::tell((int)$submission->userid, $cm);
        }
        return ['state' => $second ? 'review' : 'done', 'note' => $second ? 'second' : '', 'verdict' => $reply['verdict'],
            'feedback' => implode("\n\n", $reply['feedback']), 'concern' => $reply['concern'], 'checks' => $work->checks + 1,
            'reply' => $reply];
    }

    /** What the student reads in the assignment's feedback. Every word of Sol's is escaped. */
    public static function html(string $verdict, array $feedback, string $human, bool $second): string {
        $name = static fn(string $key): string => s(get_string($key, 'local_ignite_sol'));
        $part = static fn(string $title, string $body): string => trim($body) === '' ? ''
            : '<p dir="auto"><strong>' . $title . '</strong><br>' . nl2br(s(trim($body))) . '</p>';
        return '<p><strong>' . $name('grade_by') . '</strong></p>'
            . '<p>' . $name($verdict === 'complete' ? 'grade_complete' : 'grade_revise') . '</p>'
            . $part($name('ui_strength'), $feedback['strength'])
            . $part($name($verdict === 'complete' ? 'ui_improve' : 'grade_fix'), $feedback['improve'])
            . $part($name('ui_question'), $feedback['question'])
            . ($second ? '<p>' . $name('grade_second') . '</p>' : '')
            . '<p>' . $name('grade_note') . ' <a href="' . s($human) . '">' . $name('ui_person') . '</a></p>';
    }

    /** Everything the student handed in: typed text, comments on their own submission, and files. */
    private static function material(\context_module $context, \stdClass $submission): array {
        global $DB;
        $typed = [];
        try {
            $online = $DB->get_field('assignsubmission_onlinetext', 'onlinetext', ['submission' => $submission->id]);
            if ($online !== false) {
                $typed[] = text::plain((string)$online);
            }
        } catch (\Throwable $error) {
            // Online text is not installed on this site.
            $typed = [];
        }
        // Some students paste their link as a comment on their submission.
        foreach ($DB->get_records('comments', ['contextid' => $context->id, 'component' => 'assignsubmission_comments',
                'commentarea' => 'submission_comments', 'itemid' => $submission->id, 'userid' => $submission->userid],
                'id', 'id, content') as $comment) {
            $typed[] = text::plain((string)$comment->content);
        }
        $files = [];
        foreach (get_file_storage()->get_area_files($context->id, 'assignsubmission_file', 'submission_files', $submission->id,
                'timemodified, id', false) as $file) {
            $files[] = ['name' => $file->get_filename(), 'size' => $file->get_filesize(),
                'read' => static fn(): string => (string)$file->get_content()];
        }
        return reader::gather($typed, $files);
    }

    /** Write Sol's result into the assignment the way a teacher's would be: feedback comment, mark and gradebook. */
    private static function publish(\assign $assign, \stdClass $submission, string $verdict, array $feedback, bool $second): void {
        global $USER;
        require_capability('mod/assign:grade', $assign->get_context());
        $comments = $assign->get_feedback_plugin_by_type('comments');
        if (!$comments || !$comments->is_enabled()) {
            throw new \RuntimeException('Feedback comments are switched off for this assignment.');
        }
        $grade = $assign->get_user_grade($submission->userid, true, $submission->attemptnumber);
        $max = (float)$assign->get_instance()->grade;
        // Complete work gets full marks. Work to revise gets feedback and no mark, so nothing counts against the student.
        if ($verdict === 'complete' && $max > 0) {
            $grade->grade = $max;
        }
        $grade->grader = $USER->id;
        $data = (object)['assignfeedbackcomments_editor' =>
            ['text' => self::html($verdict, $feedback, help::human(), $second), 'format' => FORMAT_HTML]];
        if (!$comments->save($grade, $data)) {
            throw new \RuntimeException('The feedback could not be saved.');
        }
        $grade->feedbacktext = $comments->text_for_gradebook($grade);
        $grade->feedbackformat = $comments->format_for_gradebook($grade);
        if (!$assign->update_grade($grade)) {
            throw new \RuntimeException('The mark could not be saved.');
        }
        // Where students press "Submit" to hand in, Moodle then locks their work. Work to revise is opened again so that
        // it can be fixed. After a second try it stays locked for the person who looks at it.
        if ($verdict === 'revise' && !$second && !empty($assign->get_instance()->submissiondrafts)) {
            $assign->revert_to_draft((int)$submission->userid);
        }
        // Moodle then sends its own "feedback is ready" notice. Work to revise gets Sol's notice instead, which says what to do next.
        if ($verdict === 'complete') {
            $assign->notify_grade_modified($grade, true);
        }
    }

    /** Tell a student their work needs one more step, and where to read what to fix. */
    private static function tell(int $userid, \cm_info $cm): void {
        alerts::student($userid, 'feedback', get_string('grade_tell_subject', 'local_ignite_sol'),
            get_string('grade_tell_body', 'local_ignite_sol', format_string($cm->name)),
            new \moodle_url('/mod/assign/view.php', ['id' => $cm->id]));
    }
}