<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/**
 * Sol checks handed-in work the way Ignite's assignments describe it: Complete, or Revise with one chance to fix it.
 * Complete work gets the assignment's full marks. Work with nothing in it that Sol can read gets a 0 until it is handed in
 * again. Anything Sol cannot judge fairly goes to a person.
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
        // A mark that is already there always stands, whoever gave it, except a 0 for work that could not be read.
        $grade = $assign->get_user_grade($submission->userid, false, $submission->attemptnumber);
        if ($grade && $grade->grade !== null && (float)$grade->grade >= 0 && !self::placeholder($work, $grade)) {
            return ['state' => 'done', 'note' => 'marked'];
        }
        if ($assign->grading_disabled($submission->userid)) {
            return work::person('locked');
        }

        $material = self::material($context, $submission);
        // A few typed words with nothing else to open are still an answer: Sol tells the student what is missing.
        $short = trim($material['text']) !== '' && !$material['unread'] && !preg_match('~https?://~i', $material['text']);
        $unread = !$material['substance'] && !$short;
        $place = place::describe($context, client::LIMITS['workcontent']);
        if ($unread) {
            // The student did their part when only Sol's limits are in the way, or when the assignment asks for a recording.
            if ($material['ours'] || self::recording($place['content'])) {
                return work::person('unreadable');
            }
            if ($material['closed'] && $work->attempts < 2) {
                // Google may only have been away for a moment. The queue looks again in a minute, before anyone gets a 0.
                throw new \RuntimeException('A linked file could not be opened.');
            }
            // A link with no words beside it needs no AI. Words are read first: they may say that the student is not safe.
            if (trim(preg_replace('~https?://\S+~i', '', $material['text']) ?? '') === '') {
                return self::zero($assign, $submission, $cm, $material);
            }
        }
        // Sheets mark parts for certain grades, so Sol has to know which of them are this student's.
        $place['rubric'] = text::clip(trim(self::level((int)$submission->userid) . "\n\n" . $place['rubric']), client::LIMITS['rubric']);
        $text = $material['text'];
        $hidden = $material['unread'] + $material['closed'];
        if ($hidden) {
            $text = trim($text . "\n\n[$hidden more file(s) or link(s) could not be opened and are not shown here.]");
        }
        $reply = client::ask(['mode' => 'grade', 'work' => $text, 'files' => $material['files'],
            'place' => array_intersect_key($place, array_flip(place::SENT))]);
        if ((int)$DB->get_field('assign_submission', 'timemodified', ['id' => $submission->id]) !== (int)$submission->timemodified) {
            // Work a staff member had cleared is new work now.
            return ['state' => 'queued', 'reply' => $reply] + ($work->note === proof::FINE ? ['note' => ''] : []);
        }
        if ($reply['status'] !== 'ok') {
            return work::person('refused', ['reply' => $reply]);
        }
        if ($reply['concern'] === 'urgent') {
            // The safeguarding lead reads it before the student hears anything from Sol.
            alerts::safeguarding((int)$work->id, $place['course'], true, (int)$submission->userid, $text);
            return work::person('concern', ['reply' => $reply, 'concern' => 'urgent']);
        }
        if ($unread) {
            return self::zero($assign, $submission, $cm, $material) + ['concern' => $reply['concern'], 'reply' => $reply];
        }
        // Proof of AI is for a person to judge. The student hears nothing until that person has decided.
        $proof = $work->note === proof::FINE ? [] : proof::find($reply['signs'], $material['text'], (bool)$material['files'],
            $place['content'] . "\n" . $place['rubric'], $submission, $cm, $context);
        if ($proof) {
            return work::person(proof::NOTE, ['reply' => $reply, 'concern' => $reply['concern'], 'verdict' => '',
                'feedback' => json_encode($proof, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE)]);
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

    /**
     * What Sol is told about who handed the work in: their grade level from their profile, and which parts of the sheet
     * that makes theirs. Only the level leaves Moodle, never the school's name. '' when the profile does not say.
     * For grade 5 and under Sol hears only which parts are not theirs, not the grade: some older students pick a low grade
     * by mistake, and Sol then takes their work for copied and leaves it to a person.
     */
    public static function level(int $userid): string {
        global $DB;
        $profile = static function (string $name) use ($DB, $userid): string {
            $field = $DB->get_field('user_info_field', 'id', ['shortname' => $name]);
            return $field ? trim((string)$DB->get_field('user_info_data', 'data', ['fieldid' => $field, 'userid' => $userid])) : '';
        };
        $grade = $profile('grade');
        $number = 13;
        if ($grade === 'Kindergarten') {
            $number = 0;
        } else if (preg_match('/^(\d{1,2})(?:st|nd|rd|th) Grade$/D', $grade, $match)) {
            [$who, $number] = ['in grade ' . (int)$match[1], (int)$match[1]];
        } else if (str_starts_with($grade, 'College')) {
            $who = 'a college student';
        } else if (str_starts_with($grade, 'Master')) {
            $who = 'a master\'s student at a university';
        } else if (str_starts_with($grade, 'PhD')) {
            $who = 'a PhD student at a university';
        } else if (str_starts_with($grade, 'Trade')) {
            $who = 'a trade or vocational school student';
        } else if (str_starts_with($grade, 'Adult')) {
            $who = 'an adult who is not in school';
        } else if (preg_match('/universit|جامع/iu', $profile('school'))) {
            // Many university students picked "Other" while it was on the list. "College" alone is not enough: in South Asia it can mean grades 11 and 12.
            $who = 'a university student';
        } else {
            return '';
        }
        if ($number < 6) {
            return 'Parts marked for older grades, such as "Challenge (grades 6–8)", are not expected from this student, '
                . 'and the easier choices marked for grades 4–5 are fine.';
        }
        return "Who handed this in: this student is $who. Judge the work at that level. "
            . ($number > 8 ? 'They are past grade 8, so parts marked for the oldest grades on the sheet are theirs too. ' : '')
            . 'Any part marked for grades 6–8, such as "Challenge (grades 6–8)", is a main part of the task for this student, even when '
            . 'the self-check does not list it: if it is blank, the result is revise, and the feedback names that part. The easier choices '
            . 'marked for grades 4–5 are not for them. A part the assignment itself calls optional stays optional.';
    }

    /**
     * What the student reads in the assignment's feedback. Every word of Sol's is escaped. $ask is the page where they can
     * have a person grade the work instead: work to revise gets a button to it, until a person is looking anyway.
     */
    public static function html(string $verdict, array $feedback, string $human, bool $second, string $ask = ''): string {
        $name = static fn(string $key): string => s(get_string($key, 'local_ignite_sol'));
        $part = static fn(string $title, string $body): string => trim($body) === '' ? ''
            : '<p dir="auto"><strong>' . $title . '</strong><br>' . nl2br(s(trim($body))) . '</p>';
        return '<p><strong>' . $name('grade_by') . '</strong></p>'
            . '<p>' . $name($verdict === 'complete' ? 'grade_complete' : 'grade_revise') . '</p>'
            . $part($name('grade_works'), $feedback['strength'])
            . $part($name($verdict === 'complete' ? 'grade_stronger' : 'grade_fix'), $feedback['improve'])
            . $part($name('ui_question'), $feedback['question'])
            . ($second ? '<p>' . $name('grade_second') . '</p>' : '')
            . ($verdict === 'revise' && !$second && $ask !== ''
                ? '<p>' . $name('grade_ai') . '</p><p><a class="btn btn-primary mb-2" href="' . s($ask) . '">' . $name('ask') . '</a><br>' . $name('ask_expect') . '</p>'
                : '<p>' . $name('grade_note') . ' <a href="' . s($human) . '">' . $name('ui_person') . '</a></p>');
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
                'read' => static fn(): string => (string)$file->get_content(),
                'pdf' => static fn(): string => self::pages($file)];
        }
        return reader::gather($typed, $files);
    }

    /** A file as a PDF, made by Moodle's own document converter. '' when the site has none for this kind of file, or it fails. */
    private static function pages(\stored_file $file): string {
        try {
            $converter = new \core_files\converter();
            if (!$converter->can_convert_storedfile_to($file, 'pdf')) {
                return '';
            }
            $conversion = $converter->start_conversion($file, 'pdf');
            $made = (int)$conversion->get('status') === \core_files\conversion::STATUS_COMPLETE ? $conversion->get_destfile() : false;
            return $made ? (string)$made->get_content() : '';
        } catch (\Throwable $error) {
            return '';
        }
    }

    /** Whether an assignment asks for a video or an audio recording. Sol cannot watch or listen, so a person marks those. */
    public static function recording(string $task): bool {
        return (bool)preg_match('~\b(?:upload|submit|record|short)\b[^.\n]{0,40}\b(?:video|audio)\b(?! games?\b)|\b(?:video|audio) recording\b~i', $task);
    }

    /** Nothing in what was handed in can be read: a 0 for now, and how to hand it in again. */
    private static function zero(\assign $assign, \stdClass $submission, \cm_info $cm, array $material): array {
        $note = $material['closed'] ? 'closed' : 'unreadable';
        $improve = get_string('grade_' . $note, 'local_ignite_sol');
        if ((float)$assign->get_instance()->grade > 0) {
            $improve = get_string('grade_zero', 'local_ignite_sol') . "\n" . $improve;
        }
        self::publish($assign, $submission, 'revise', ['strength' => '', 'improve' => $improve, 'question' => ''], false, true);
        self::tell((int)$submission->userid, $cm);
        return ['state' => 'done', 'verdict' => 'revise', 'note' => $note, 'feedback' => $improve];
    }

    /** Whether a mark is the 0 for work that could not be read. It makes way when the student hands in something new. */
    private static function placeholder(\stdClass $work, \stdClass $grade): bool {
        global $DB;
        return (float)$grade->grade === 0.0 && (in_array($work->note, work::UNREAD, true)
            || str_contains((string)$DB->get_field('assignfeedback_comments', 'commenttext', ['grade' => $grade->id]),
                s(get_string('grade_zero', 'local_ignite_sol'))));
    }

    /** Write Sol's result into the assignment the way a teacher's would be: feedback comment, mark and gradebook. */
    private static function publish(\assign $assign, \stdClass $submission, string $verdict, array $feedback, bool $second,
            bool $unread = false): void {
        // Complete work gets full marks, and work that cannot be read a 0. Work to revise gets feedback and no mark, so
        // nothing counts against the student, and an earlier 0 goes.
        $grade = self::save($assign, $submission, $verdict === 'complete' ? (float)$assign->get_instance()->grade : ($unread ? 0 : -1),
            self::html($verdict, $feedback, help::human(), $second,
                (new \moodle_url('/local/ignite_sol/person.php', ['id' => $assign->get_course_module()->id]))->out(false)),
            $verdict === 'revise' && !$second);
        // Moodle then sends its own "feedback is ready" notice. Work to revise gets Sol's notice instead, which says what to do next.
        if ($verdict === 'complete') {
            $assign->notify_grade_modified($grade, true);
        }
    }

    /**
     * Send work back with a note a staff member has agreed to, and no mark. False when it is no longer the student's latest
     * work, or somebody has marked it by now.
     */
    public static function send_back(\stdClass $work, string $html): bool {
        global $CFG, $DB;
        require_once($CFG->dirroot . '/mod/assign/locallib.php');
        $submission = $DB->get_record('assign_submission', ['id' => $work->itemid]);
        if (!$submission || $submission->status !== 'submitted' || !$submission->latest) {
            return false;
        }
        [$course, $cm] = get_course_and_cm_from_instance($submission->assignment, 'assign');
        $assign = new \assign(\context_module::instance($cm->id), $cm, $course);
        $grade = $assign->get_user_grade($submission->userid, false, $submission->attemptnumber);
        if ($grade && $grade->grade !== null && (float)$grade->grade >= 0 && !self::placeholder($work, $grade)) {
            return false;
        }
        self::save($assign, $submission, -1, $html, true);
        return true;
    }

    /** Save a mark (-1 for none) and what the student reads with it. $again opens work that Moodle locked, so it can be fixed. */
    private static function save(\assign $assign, \stdClass $submission, float $mark, string $html, bool $again): \stdClass {
        global $USER;
        require_capability('mod/assign:grade', $assign->get_context());
        $comments = $assign->get_feedback_plugin_by_type('comments');
        if (!$comments || !$comments->is_enabled()) {
            throw new \RuntimeException('Feedback comments are switched off for this assignment.');
        }
        $grade = $assign->get_user_grade($submission->userid, true, $submission->attemptnumber);
        if ((float)$assign->get_instance()->grade > 0) {
            $grade->grade = $mark;
        }
        $grade->grader = $USER->id;
        $data = (object)['assignfeedbackcomments_editor' =>
            ['text' => $html, 'format' => FORMAT_HTML]];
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
        if ($again && !empty($assign->get_instance()->submissiondrafts)) {
            $assign->revert_to_draft((int)$submission->userid);
        }
        return $grade;
    }

    /** Tell a student their work needs one more step, and where to read what to fix. */
    private static function tell(int $userid, \cm_info $cm): void {
        alerts::student($userid, 'feedback', get_string('grade_tell_subject', 'local_ignite_sol'),
            get_string('grade_tell_body', 'local_ignite_sol', format_string($cm->name)),
            new \moodle_url('/mod/assign/view.php', ['id' => $cm->id]));
    }
}
