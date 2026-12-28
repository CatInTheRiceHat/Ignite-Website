<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_comments;

defined('MOODLE_INTERNAL') || die();

/** Puts the comments at the foot of an activity's page. */
final class panel {
    /** Words the page script shows, kept in the language file under these names with a ui_ prefix. */
    public const TEXT = ['title', 'label', 'placeholder', 'post', 'checked', 'reply', 'reply_label', 'reply_post', 'cancel', 'upvote',
        'sort', 'sort_top', 'sort_new', 'more', 'empty', 'empty_post', 'delete', 'delete_ask', 'delete_yes', 'delete_no', 'deleted',
        'staff', 'held', 'held_staff', 'hidden', 'hidden_staff', 'queue', 'approved', 'left', 'error_empty', 'error_toolong',
        'error_limited', 'error_gone', 'error_failed', 'edit', 'edit_label', 'save', 'edited', 'saved', 'ai', 'answers', 'answered'];

    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $OUTPUT, $PAGE, $USER;
        try {
            $context = thread::on_page($PAGE);
            if (!$context) {
                return;
            }
            $text = [];
            foreach (self::TEXT as $key) {
                $text[$key] = get_string('ui_' . $key, 'local_ignite_comments', thread::MAX);
            }
            $manage = thread::can_manage($context);
            // Sol reads this person's comments first. Staff are not checked.
            $checked = !$manage && thread::checked((int)$PAGE->cm->course);
            $sol = thread::checked((int)$PAGE->cm->course);
            $data = [
                'contextid' => (int)$context->id,
                'sesskey' => sesskey(),
                'service' => (new \moodle_url('/lib/ajax/service.php'))->out(false),
                'canpost' => thread::can_post($context),
                'manage' => $manage,
                'checked' => $checked,
                // And then answers them, a minute or two later.
                'answers' => $checked && thread::answered((int)$PAGE->cm->course),
                'max' => thread::MAX,
                'now' => time(),
                'me' => ['picture' => (int)$USER->picture > 0 ? thread::picture($USER) : '', 'initials' => \core_user::get_initials($USER)],
                'sol' => $sol ? $OUTPUT->image_url('face', 'local_ignite_sol')->out(false) : '',
                // Where staff settle what Sol kept back or could not check.
                'queue' => $manage && $sol && has_capability('local/ignite_sol:viewlogs', \context_system::instance())
                    ? (new \moodle_url('/local/ignite_sol/queue.php'))->out(false) : '',
                'first' => thread::load($context),
                'text' => $text,
            ];
            // The files' own time goes in their address, so a changed script or stylesheet reaches browsers at once.
            $rev = max((int)@filemtime(dirname(__DIR__) . '/comments.js'), (int)@filemtime(dirname(__DIR__) . '/comments.css'));
            $base = (new \moodle_url('/local/ignite_comments/'))->out(false);
            $hook->add_html('<link rel="stylesheet" href="' . $base . 'comments.css?v=' . $rev . '">' .
                '<section id="ignite-comments" class="ignite-comments" aria-labelledby="ignite-comments-title">' .
                '<h2 id="ignite-comments-title">' . s($text['title']) . '</h2></section>' .
                '<script type="application/json" id="ignite-comments-data">' .
                json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) . '</script>' .
                '<script src="' . $base . 'comments.js?v=' . $rev . '" defer></script>');
        } catch (\Throwable $error) {
            // A lesson must open even when its comments cannot. The kind of failure only: a message could carry someone's words.
            error_log('Ignite comments: the comments could not be drawn (' . get_class($error) . ').');
        }
    }
}