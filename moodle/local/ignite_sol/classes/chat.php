<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/** One exchange with Sol: check the student may ask, gather the lesson, ask the service, keep the record. */
final class chat {
    public const MODES = ['ask', 'explain', 'simpler', 'example', 'translate', 'summary', 'stuck', 'draft'];

    /** Languages a student can ask Sol to use, as Sol is told them and as the student reads them. */
    public const LANGUAGES = ['English' => 'English', 'Urdu' => 'اردو', 'Hindi' => 'हिन्दी', 'Bangla' => 'বাংলা',
        'Arabic' => 'العربية', 'Amharic' => 'አማርኛ', 'Nepali' => 'नेपाली', 'French' => 'Français', 'Swahili' => 'Kiswahili',
        'Hausa' => 'Hausa', 'Persian' => 'فارسی', 'Uzbek' => 'Oʻzbekcha', 'Telugu' => 'తెలుగు'];

    /** Earlier exchanges sent along with a question. */
    private const HISTORY = 4;

    /** The shape every answer to the browser has. */
    public static function result(string $status, array $with = []): array {
        return $with + ['status' => $status, 'answer' => '', 'strength' => '', 'improve' => '', 'question' => '',
            'concern' => 'none', 'thread' => 0, 'remaining' => -1, 'help' => []];
    }

    public static function ask(\context $context, array $params): array {
        global $DB, $USER;
        access::require_use($context);
        $userid = (int)$USER->id;
        if (!access::acknowledged()) {
            return self::result('needsack');
        }
        $mode = (string)$params['mode'];
        if (!in_array($mode, self::MODES, true)) {
            throw new \invalid_parameter_exception('Unknown action');
        }
        $message = trim((string)$params['message']);
        $selection = trim((string)$params['selection']);
        $draft = trim((string)$params['draft']);
        $language = isset(self::LANGUAGES[(string)$params['language']]) ? (string)$params['language'] : '';
        if (($mode === 'ask' && $message === '') ||
                (in_array($mode, ['explain', 'simpler', 'example', 'translate'], true) && $selection === '')) {
            throw new \invalid_parameter_exception('Nothing to ask about');
        }
        $remaining = limits::remaining($userid);
        $state = ['remaining' => $remaining, 'thread' => self::own_thread((int)$params['thread'], $userid,
            (int)$context->get_course_context()->instanceid)];
        foreach (['message' => $message, 'selection' => $selection, 'draft' => $draft] as $key => $value) {
            if (text::units($value) > client::LIMITS[$key]) {
                return self::result('toolong', $state);
            }
        }
        if ($mode === 'translate' && $language === '') {
            return self::result('needslanguage', $state);
        }
        if ($remaining === 0) {
            return self::result('limited', $state);
        }
        if (limits::state(limits::spent(), limits::budget()) === 'over') {
            return self::result('paused', $state);
        }
        if ($language !== (string)get_user_preferences('local_ignite_sol_lang', '')) {
            set_user_preference('local_ignite_sol_lang', $language);
        }
        // Sol, and a lesson's Google file, can take a while. Let the student's other pages load meanwhile.
        \core\session\manager::write_close();
        $place = place::describe($context);
        if ($mode === 'summary' && $place['content'] === '') {
            return self::result('nopage', $state);
        }
        if ($mode === 'draft' && $draft === '') {
            $draft = $place['activityType'] === 'assign' ? place::submission($place['instance'], $userid) : '';
            if ($draft === '') {
                return self::result('nodraft', $state);
            }
            if (text::units($draft) > client::LIMITS['draft']) {
                return self::result('toolong', $state);
            }
        }
        $payload = ['mode' => $mode, 'message' => $message, 'selection' => $selection, 'draft' => $draft,
            'hintLevel' => max(1, min(3, (int)$params['hintlevel'])), 'language' => $language,
            'place' => array_intersect_key($place, array_flip(place::SENT)),
            'history' => self::history($state['thread'], $userid)];
        if (in_array($mode, progress::MODES, true)) {
            $payload['progress'] = progress::describe($place['courseid'], $userid, $place['cmid']);
        }
        $row = (object)['userid' => $userid, 'courseid' => $place['courseid'], 'cmid' => $place['cmid'],
            'thread' => $state['thread'], 'mode' => $mode, 'question' => $mode === 'draft' ? $draft : $message,
            'selection' => $selection === '' ? null : $selection, 'answer' => null, 'concern' => 'none', 'status' => 'error',
            'lang' => $language === '' ? null : $language, 'model' => null, 'inputtokens' => 0, 'outputtokens' => 0,
            'costmicros' => 0, 'timecreated' => time()];

        try {
            $reply = client::ask($payload);
        } catch (\Throwable $error) {
            // Keep the attempt, but never the reason: it may hold the student's words or service detail.
            error_log('Ignite Sol: the mentor service could not answer.');
            self::keep($row);
            return self::result('unavailable', $state);
        }
        $row->status = $reply['status'];
        $row->concern = $reply['concern'];
        $row->model = $reply['model'];
        $row->inputtokens = $reply['inputtokens'];
        $row->outputtokens = $reply['outputtokens'];
        $row->costmicros = $reply['costmicros'];
        $feedback = $reply['feedback'] ?: ['strength' => '', 'improve' => '', 'question' => ''];
        $row->answer = $reply['feedback'] ? implode("\n\n", $feedback) : $reply['answer'];
        $state['thread'] = self::keep($row);
        $state['remaining'] = $remaining < 0 ? -1 : max(0, $remaining - 1);

        if ($reply['concern'] === 'urgent') {
            // What they typed, or the words they highlighted when they typed nothing.
            alerts::safeguarding($state['thread'], $place['course'], false, $userid, $row->question !== '' ? $row->question : $selection);
        }
        alerts::budget(limits::spent(), limits::budget());
        return self::result($reply['status'], $state + $feedback + ['answer' => $reply['feedback'] ? '' : $reply['answer'],
            'concern' => $reply['concern'], 'help' => $reply['concern'] === 'none' ? [] : help::current()]);
    }

    /** Save an exchange and return its conversation, which a first exchange starts. */
    private static function keep(\stdClass $row): int {
        global $DB;
        $id = (int)$DB->insert_record('local_ignite_sol_msg', $row);
        if (!$row->thread) {
            $DB->set_field('local_ignite_sol_msg', 'thread', $id, ['id' => $id]);
            return $id;
        }
        return (int)$row->thread;
    }

    /** A conversation continues only for the student who began it, in the course it began in, for as long as any of it is kept. */
    private static function own_thread(int $thread, int $userid, int $courseid): int {
        global $DB;
        return $thread > 0 && $DB->record_exists('local_ignite_sol_msg', ['thread' => $thread, 'userid' => $userid, 'courseid' => $courseid])
            ? $thread : 0;
    }

    /** The last few answered exchanges of a conversation, oldest first, from the log and never from the browser. */
    public static function history(int $thread, int $userid): array {
        global $DB;
        if (!$thread) {
            return [];
        }
        $rows = $DB->get_records_select('local_ignite_sol_msg', "thread = ? AND userid = ? AND status = 'ok'",
            [$thread, $userid], 'id DESC', 'id, mode, question, selection, answer', 0, self::HISTORY);
        $messages = [];
        foreach (array_reverse($rows) as $row) {
            $messages[] = ['role' => 'user', 'content' => self::asked($row)];
            $messages[] = ['role' => 'assistant', 'content' => text::clip((string)$row->answer, 2000)];
        }
        $units = static fn(array $list): int => array_sum(array_map(static fn(array $item): int => text::units($item['content']), $list));
        while ($messages && (count($messages) > client::LIMITS['history'] || $units($messages) > client::LIMITS['historyunits'])) {
            array_splice($messages, 0, 2);
        }
        return $messages;
    }

    /** What the student asked in an earlier exchange, in a line Sol can follow. A shared draft is not sent again. */
    public static function asked(\stdClass $row): string {
        $question = trim((string)$row->question);
        if ($row->mode === 'draft') {
            return 'I shared a draft of my work and asked for feedback.';
        }
        if ($row->mode === 'summary') {
            return 'Summarize this page for me.';
        }
        if ($row->mode === 'stuck') {
            return trim("I'm stuck. " . text::clip($question, 1500));
        }
        if ((string)$row->selection !== '') {
            return trim(ucfirst($row->mode) . ' this: "' . text::clip((string)$row->selection, 600) . '" ' . text::clip($question, 1200));
        }
        return text::clip($question, 2000);
    }
}