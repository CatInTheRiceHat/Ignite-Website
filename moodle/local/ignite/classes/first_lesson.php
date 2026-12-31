<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * A learner who has not opened a lesson in a course yet goes straight to its first lesson when they open the course,
 * so that joining a course starts it. From then on the course page opens as usual.
 */
final class first_lesson {
    /**
     * The first lesson out of the course's activities, in order, or null when there is none or the learner has opened a
     * lesson already. Each activity gives its id, url and section number. What sits above the first section, such as
     * Announcements or a glossary, is not a lesson.
     */
    public static function pick(array $activities, array $opened): ?array {
        $lessons = array_values(array_filter($activities, fn(array $one): bool => $one['number'] > 0 && $one['url'] !== ''));
        return array_intersect(array_column($lessons, 'id'), $opened) ? null : ($lessons[0] ?? null);
    }

    /** The address that shows a Google slideshow inside a page, or '' for any other address. */
    public static function slides(string $address): string {
        return preg_match('~^https://docs\.google\.com/presentation/d/([\w-]{20,})(?:/|$)~', $address, $match)
            ? 'https://docs.google.com/presentation/d/' . $match[1] . '/embed' : '';
    }

    private static function current(\moodle_page $page): ?array {
        global $DB, $USER;
        $course = $page->course;
        $context = \context_course::instance($course->id);
        if ((int)$course->id === (int)SITEID || $page->user_is_editing() || has_capability('moodle/course:manageactivities', $context)
                || !is_enrolled($context, $USER, '', true)) {
            return null;
        }
        $activities = [];
        foreach (get_fast_modinfo($course)->get_listed_section_info_all() as $section) {
            foreach ($section->uservisible ? $section->get_sequence_cm_infos() : [] as $cm) {
                if ($cm->url && $cm->uservisible && $cm->is_visible_on_course_page() && !$cm->deletioninprogress) {
                    $url = new \moodle_url($cm->url);
                    // Otherwise a link leaves the Hub at once and a file starts to download.
                    if (in_array($cm->modname, ['url', 'resource'], true)) {
                        $url->param('forceview', 1);
                    }
                    $activities[] = ['id' => (int)$cm->id, 'url' => $url->out(false), 'number' => (int)$section->sectionnum];
                }
            }
        }
        // Moodle's own list of what each person has opened, the one behind Recently accessed items.
        $opened = $DB->get_fieldset_select('block_recentlyaccesseditems', 'cmid', 'userid = ? AND courseid = ?',
            [$USER->id, $course->id]);
        return self::pick($activities, array_map('intval', $opened));
    }

    /** Before the course page is shown: on to the first lesson instead, once. */
    public static function open(\core\hook\output\before_http_headers $hook): void {
        global $PAGE, $SCRIPT, $SESSION;
        // A link to one week of the course, and anything that is not the plain course page, is left alone.
        if ($SCRIPT !== '/course/view.php' || ($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET' || array_diff(array_keys($_GET), ['id'])
                || !isloggedin() || isguestuser()) {
            return;
        }
        $id = (int)$PAGE->course->id;
        // Never twice in one visit, so nobody can be kept away from the course page.
        if (!empty($SESSION->ignite_first_lesson[$id])) {
            return;
        }
        try {
            $lesson = self::current($PAGE);
        } catch (\Throwable $problem) {
            // The course must still open.
            debugging('Ignite first lesson: ' . $problem->getMessage(), DEBUG_DEVELOPER);
            return;
        }
        $SESSION->ignite_first_lesson = [$id => 1] + ($SESSION->ignite_first_lesson ?? []);
        if ($lesson) {
            redirect($lesson['url']);
        }
    }

    /** On a lesson that is a slideshow, the slides themselves take the place of the link to them. A file gets a button. */
    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $DB, $PAGE;
        if (!in_array($PAGE->pagetype, ['mod-url-view', 'mod-resource-view'], true) || !$PAGE->cm) {
            return;
        }
        $address = $PAGE->cm->modname === 'url' ? (string)$DB->get_field('url', 'externalurl', ['id' => $PAGE->cm->instance]) : '';
        // A worksheet to copy and fill in keeps its button, which opens the version in the learner's language.
        $versions = documents::versions($address);
        $data = json_encode(['slides' => $versions ? '' : self::slides($address), 'versions' => $versions, 'name' => dashboard::plain($PAGE->cm->name),
            'open' => get_string('lesson_open', 'local_ignite')], JSON_HEX_TAG | JSON_HEX_AMP);
        $hook->add_html('<style>.ignite-slides{display:block;width:100%;aspect-ratio:16/10.4;border:0;border-radius:1rem;background:#1a1a2e}' .
            '.ignite-open{display:inline-flex;align-items:center;justify-content:center;min-height:3.25rem;padding:.5rem 2rem;border-radius:99px;' .
            'background:#f07b2a;color:#fff!important;font-weight:800;font-size:1.15rem;text-decoration:none!important}' .
            '.ignite-open:focus-visible{outline:3px solid #1a1a2e;outline-offset:3px}' .
            '@media(hover:hover){.ignite-open:hover{background:#d46a20}}@media(max-width:36rem){.ignite-open{display:flex}}</style>' .
            '<script>(function(data){var place=document.querySelector(".urlworkaround,.resourceworkaround");if(!place)return;' .
            'if(data.slides){var frame=document.createElement("iframe");frame.className="ignite-slides";frame.title=data.name;' .
            'frame.allowFullscreen=true;frame.src=data.slides;place.replaceChildren(frame);return;}' .
            'var link=place.querySelector("a");if(link){link.className="ignite-open";link.textContent=data.open;place.replaceChildren(link);' .
            // translate.js keeps the page's language here, also when the learner picks another one.
            // The script "ignite-translated-links" in the site's footer has copies of these files too. It notes the address it started
            // from and the language it is done with on the link: with this address there, it leaves the link alone.
            'if(data.versions.en){var page=document.documentElement,mark=link.dataset,set=function(){var own=data.versions[page.lang];' .
            'if(!own&&mark.itlLang===page.lang)return;link.href=own||data.versions.en;if(mark.itlHref){mark.itlHref=link.href;' .
            'delete mark.itlLang;document.querySelectorAll(".itl-box").forEach(function(box){box.remove();});}};' .
            'set();new MutationObserver(set).observe(page,{attributes:true,attributeFilter:["lang"]});}}})(' .
            $data . ');</script>');
    }
}
