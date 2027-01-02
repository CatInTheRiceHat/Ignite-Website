<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The Try It questions inside the lessons: short real-life questions to tap, after the part they belong to. They can be
 * skipped, give no XP and are kept nowhere. Each course has its own file, questions/<course id>.json, with its activities by
 * id. A book and a Moodle lesson have questions for each chapter or page, by its id. questions.js puts them on the page.
 */
final class questions {
    /** The kinds of activity a lesson can be. A label is a lesson whose text stands on the course page itself. */
    private const ACTIVITIES = ['book', 'lesson', 'page', 'resource', 'url'];

    /** The questions of an activity, for the chapter or page that is open, or null when it has none there. */
    public static function activity(array $lessons, int $id, int $part): ?array {
        $lesson = $lessons[$id] ?? null;
        if (!isset($lesson['pages'])) {
            return $lesson;
        }
        return isset($lesson['pages'][$part]) ? ['sets' => $lesson['pages'][$part]] : null;
    }

    /** The questions of the lessons that stand on the course page, out of the ids of those this person can see there. */
    public static function course(array $lessons, array $ids): ?array {
        $blocks = [];
        foreach ($ids as $id) {
            if (!empty($lessons[$id]['sets'])) {
                $blocks[$id] = $lessons[$id]['sets'];
            }
        }
        return $blocks ? ['blocks' => $blocks] : null;
    }

    /** Which chapter of a book or page of a Moodle lesson is open, or 0. */
    private static function part(\moodle_page $page): int {
        global $DB;
        if ($page->cm->modname === 'book') {
            return (int)$page->url->get_param('chapterid');
        }
        if ($page->cm->modname === 'lesson') {
            // Opened without a page, a lesson starts on its first one.
            return (int)($page->url->get_param('pageid')
                ?? $DB->get_field('lesson_pages', 'id', ['lessonid' => $page->cm->instance, 'prevpageid' => 0]));
        }
        return 0;
    }

    private static function current(\moodle_page $page): ?array {
        $file = dirname(__DIR__) . '/questions/' . (int)$page->course->id . '.json';
        if (!access::enabled('questions') || !isloggedin() || isguestuser() || $page->user_is_editing()
                || in_array($page->pagelayout, ['popup', 'embedded', 'secure', 'print'], true)) {
            return null;
        }
        $cm = $page->cm;
        if ($cm ? !in_array($cm->modname, self::ACTIVITIES, true) || $page->pagetype !== 'mod-' . $cm->modname . '-view'
                : !str_starts_with($page->pagetype, 'course-view')) {
            return null;
        }
        if (!is_readable($file)) {
            return null;
        }
        $lessons = json_decode(file_get_contents($file), true, 512, JSON_THROW_ON_ERROR);
        if ($cm) {
            return self::activity($lessons, (int)$cm->id, self::part($page));
        }
        $texts = array_filter(get_fast_modinfo($page->course)->get_instances_of('label'), fn(\cm_info $text): bool => $text->uservisible);
        return self::course($lessons, array_map(fn(\cm_info $text): int => (int)$text->id, array_values($texts)));
    }

    /** Runs after the other parts of a lesson page, which first put the slideshow in its place. */
    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $PAGE;
        try {
            if (!$data = self::current($PAGE)) {
                return;
            }
            $words = ['title', 'right', 'wrong', 'check', 'more', 'all', 'order', 'back', 'next', 'slide', 'full', 'on', 'skip', 'part'];
            $data += ['links' => new \stdClass(), 'text' => array_combine($words,
                array_map(fn(string $word): string => get_string('try_' . $word, 'local_ignite'), $words))];
            $folder = dirname(__DIR__);
            $hook->add_html('<style>' . file_get_contents($folder . '/questions.css') . '</style>' .
                '<script type="application/json" id="ignite-questions">' .
                json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) . '</script>' .
                '<script>' . file_get_contents($folder . '/questions.js') . '</script>');
        } catch (\Throwable $problem) {
            // The lesson must still open.
            debugging('Ignite questions: ' . $problem->getMessage(), DEBUG_DEVELOPER);
        }
    }
}
