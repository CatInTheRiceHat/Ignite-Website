<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/** Puts the Ask Sol button on course and activity pages for students who may use it. */
final class panel {
    /** Words the panel shows, kept in the language file under these names with a ui_ prefix. */
    public const TEXT = ['launcher', 'title', 'subtitle', 'close', 'notice_title', 'notice_ai', 'notice_log', 'notice_progress', 'notice_private',
        'notice_help', 'notice_agree', 'notice_error', 'greeting', 'summary', 'stuck', 'stuck_more', 'stuck_example', 'draft', 'draft_label', 'draft_send',
        'draft_saved', 'draft_cancel', 'language', 'language_auto', 'placeholder', 'send', 'you', 'sol', 'thinking', 'explain',
        'simpler', 'example', 'translate', 'toolbar', 'strength', 'improve', 'question', 'revise', 'person', 'helpnow',
        'help_title', 'help_fallback', 'help_directory', 'remaining', 'disclaimer', 'error_limited', 'error_paused',
        'error_unavailable', 'error_refused', 'error_toolong', 'error_needslanguage', 'error_nodraft', 'error_nopage',
        'past', 'past_title', 'past_note', 'past_none', 'past_error', 'past_back', 'past_new', 'past_again',
        'memory', 'memory_hidden', 'memory_error'];

    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $OUTPUT, $PAGE, $USER;
        try {
            $context = $PAGE->context;
        } catch (\Throwable $error) {
            return;
        }
        if (!$context || !in_array($context->contextlevel, [CONTEXT_COURSE, CONTEXT_MODULE], true) ||
                // Sol waits outside while a quiz is being taken, and keeps off the page where staff mark work: the button covered its controls.
                preg_match('/^mod-(quiz-(attempt|summary)|assign-grader$)/', (string)$PAGE->pagetype) ||
                !access::can_use($context)) {
            return;
        }
        $assignment = $context instanceof \context_module && $PAGE->cm && $PAGE->cm->modname === 'assign';
        $text = [];
        foreach (self::TEXT as $key) {
            $text[$key] = get_string('ui_' . $key, 'local_ignite_sol', task\cleanup::days());
        }
        $data = [
            'contextid' => (int)$context->id,
            'sesskey' => sesskey(),
            'service' => (new \moodle_url('/lib/ajax/service.php'))->out(false),
            'acknowledged' => access::acknowledged(),
            'notice' => access::notice(),
            'progress' => progress::enabled(),
            'pastchats' => past::enabled(),
            // The student's own choice. The server keeps to it whatever the page says.
            'memory' => memory::on((int)$USER->id),
            'language' => (string)get_user_preferences('local_ignite_sol_lang', ''),
            'languages' => chat::LANGUAGES,
            'assignment' => $assignment,
            'hassubmission' => $assignment && place::submission((int)$PAGE->cm->instance, (int)$USER->id) !== '',
            'remaining' => limits::remaining((int)$USER->id),
            'limits' => array_intersect_key(client::LIMITS, array_flip(['message', 'selection', 'draft'])),
            'mascot' => $OUTPUT->image_url('face', 'local_ignite_sol')->out(false),
            // Sol moving, for the button. Small enough for phones: the website's own file is forty times the size.
            'idle' => $OUTPUT->image_url('idle', 'local_ignite_sol')->out(false),
            'human' => help::human(),
            'help' => help::current(),
            'directory' => help::DIRECTORY,
            'text' => $text,
        ];
        $version = get_config('local_ignite_sol', 'version');
        $base = (new \moodle_url('/local/ignite_sol/'))->out(false);
        $hook->add_html('<link rel="stylesheet" href="' . $base . 'sol.css?v=' . $version . '">' .
            '<script type="application/json" id="ignite-sol-data">' .
            json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) . '</script>' .
            '<script src="' . $base . 'sol.js?v=' . $version . '" defer></script>');
    }
}