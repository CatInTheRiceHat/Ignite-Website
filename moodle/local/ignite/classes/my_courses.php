<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * Home's "Your courses": a card for each of the learner's courses, with the next few stops of the course's trail
 * of weeks along the bottom. A learner with no courses gets one card that points to the course list, at the top of
 * Home. The cards take the place of Moodle's Course overview on Home.
 */
final class my_courses {
    /** The panels the Ignite block has handed on, to be shown on Home under Moodle's own blocks. */
    public static array $handed = [];

    /** How many stops of a course's trail a card shows. */
    private const SHOWN = 3;

    /**
     * A section's name as a short label and the rest of it: "Week 1: What Makes a Leader?" gives "Week 1" and
     * "What Makes a Leader?". The number may be a word, as in "Week One – Self-Direction". A name with no numbered lead-in is
     * the label, whole.
     */
    public static function label(string $name): array {
        $name = trim(preg_replace('/\s+/u', ' ', $name));
        $number = '\D{1,12}?#?\d{1,3}|Week (?:One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Eleven|Twelve)';
        if (preg_match('/^(' . $number . ')\s*(?:[:|·]|\s[-–—])\s*(\S.*)$/u', $name, $match)) {
            return [trim($match[1]), $match[2]];
        }
        return [$name, ''];
    }

    /**
     * The stops of one course's trail, in order. Each section gives its name, url, whether it is locked, how many
     * activities it holds, and how many of those are tracked and done. $here is the stop the learner is at, if known.
     * With $proof the course tracks completion: stops say how much is done and the trail is lit as far as the
     * learner has got. Without it Moodle only knows where they last were, so nothing is lit.
     */
    public static function trail(array $sections, ?int $here, bool $proof, bool $complete): array {
        $reach = -1;
        if ($proof && $complete) {
            $reach = count($sections) - 1;
        } else if ($proof && $here !== null) {
            $reach = $here;
        } else if ($proof) {
            foreach ($sections as $index => $section) {
                if ($section['done'] > 0) {
                    $reach = $index;
                }
            }
        }
        $stops = [];
        foreach ($sections as $index => $section) {
            [$label, $title] = self::label($section['name']);
            $tracked = $proof ? $section['tracked'] : 0;
            if (!$section['activities']) {
                [$state, $note] = ['empty', get_string('courses_stop_empty', 'local_ignite')];
            } else if ($section['locked']) {
                [$state, $note] = ['locked', get_string('courses_stop_locked', 'local_ignite')];
            } else if ($tracked && $section['done'] >= $tracked) {
                [$state, $note] = ['done', get_string('courses_stop_done', 'local_ignite')];
            } else if ($tracked && $section['done']) {
                [$state, $note] = ['partial', get_string('courses_stop_progress', 'local_ignite',
                    (object)['done' => $section['done'], 'total' => $tracked])];
            } else if ($tracked) {
                [$state, $note] = ['ahead', get_string('courses_stop_todo', 'local_ignite', $tracked)];
            } else {
                [$state, $note] = ['open', $section['activities'] === 1 ? get_string('courses_stop_activity', 'local_ignite')
                    : get_string('courses_stop_activities', 'local_ignite', $section['activities'])];
            }
            // There is nothing to open in an empty or locked section, so its stop is not a link.
            $linked = !in_array($state, ['empty', 'locked'], true);
            $stops[] = ['label' => $label, 'title' => $title, 'hastitle' => $title !== '',
                'url' => $linked ? $section['url'] : '', 'haslink' => $linked, 'state' => $state, 'note' => $note,
                'here' => $index === $here,
                'heretext' => $index === $here ? get_string($proof ? 'courses_here' : 'courses_washere', 'local_ignite') : '',
                'litin' => $index > 0 && $index <= $reach, 'litout' => $index < $reach];
        }
        return $stops;
    }

    /**
     * The few stops a card shows, out of a whole trail: the one the learner is at and the ones after it. Near the
     * end of a course, and in a finished one, they are its last few. Also says whether the trail goes on before
     * and after them.
     */
    public static function shown(array $stops, bool $complete): array {
        $from = $complete ? count($stops) : 0;
        foreach ($complete ? [] : $stops as $index => $stop) {
            if ($stop['here']) {
                $from = $index;
                break;
            }
            // With nowhere marked, the furthest stop the trail is lit to.
            if ($stop['litin']) {
                $from = $index;
            }
        }
        $from = max(0, min($from, count($stops) - self::SHOWN));
        return [array_slice($stops, $from, self::SHOWN), $from > 0, $from + self::SHOWN < count($stops)];
    }

    /**
     * One course's panel. $course is dashboard::course()'s reading of the course, $facts its catalog card, and
     * $sections its sections in order, each with its counts and the ids of the activities in it. $visited is the
     * activity the learner last opened in the course, where Moodle has a record of one: its cmid, name and url.
     * $certificate is the address of the learner's certificate, or '' while there is none to get.
     */
    public static function panel(array $course, array $facts, string $image, array $sections, ?array $visited, string $certificate = ''): array {
        $proof = !empty($course['known']);
        $complete = !empty($course['complete']);
        $next = $proof && !$complete && !empty($course['next']['cmid']) ? $course['next'] : null;
        // Without completion tracking, where the learner last was is all there is to go on.
        $marker = $next ?? ($proof ? null : $visited);
        $here = null;
        foreach ($sections as $index => $section) {
            if ($marker && in_array((int)$marker['cmid'], $section['cmids'], true)) {
                $here = $index;
            }
        }
        $step = false;
        if ($complete) {
            $action = ['label' => get_string('courses_review', 'local_ignite'), 'url' => $course['url'], 'quiet' => true];
        } else if ($next) {
            $step = ['label' => get_string('dash_upnext', 'local_ignite'), 'name' => $next['name']];
            $action = ['label' => get_string(empty($course['done']) ? 'courses_start' : 'catalog_continue', 'local_ignite'),
                'url' => $next['url'], 'quiet' => false];
        } else if (!$proof && $visited) {
            $step = ['label' => get_string('courses_lastopened', 'local_ignite'), 'name' => $visited['name']];
            $action = ['label' => get_string('courses_jump', 'local_ignite'), 'url' => $visited['url'], 'quiet' => false];
        } else {
            // There is nowhere to send the learner but the course itself. With nothing done on record the button says
            // Start, as on the other cards.
            $action = ['label' => get_string(empty($course['done']) ? 'courses_start' : 'courses_open', 'local_ignite'),
                'url' => $course['url'], 'quiet' => false];
        }
        // The certificate is what a learner comes back for, so its button is the one that stands out.
        $action['quiet'] = $action['quiet'] || $certificate !== '';
        $progress = '';
        if ($complete) {
            $progress = get_string('courses_complete', 'local_ignite');
        } else if ($proof) {
            $progress = get_string('courses_progress', 'local_ignite',
                (object)['done' => $course['done'], 'total' => $course['total']]);
        } else {
            // Nothing on record to count as done: the course has no tracking, or this person teaches it. The card still says
            // how much there is: what a learner's count is out of, or else all that can be opened but the notice board.
            $count = array_sum(array_column($sections, 'tracked'))
                ?: array_sum(array_column($sections, 'activities')) - array_sum(array_column($sections, 'notices'));
            $progress = $count === 1 ? get_string('courses_stop_activity', 'local_ignite')
                : ($count ? get_string('courses_stop_activities', 'local_ignite', $count) : get_string('courses_stop_empty', 'local_ignite'));
        }
        $chips = self::chips($facts);
        $teachers = array_values($facts['teachers'] ?? []);
        [$stops, $before, $after] = self::shown(self::trail($sections, $here, $proof, $complete), $complete);
        return ['id' => $course['id'], 'name' => $course['name'], 'url' => $course['url'], 'image' => $image,
            'teachers' => $teachers, 'hasteachers' => (bool)$teachers, 'chips' => $chips, 'haschips' => (bool)$chips,
            'progress' => $progress, 'complete' => $complete, 'step' => $step, 'action' => $action,
            'certificate' => $certificate === '' ? false : ['label' => get_string('certificate_get', 'local_ignite'), 'url' => $certificate],
            'stops' => $stops, 'hasstops' => (bool)$stops, 'marked' => $here !== null, 'before' => $before, 'after' => $after,
            'trailname' => get_string('courses_trail', 'local_ignite', $course['name'])];
    }

    /** A course's catalog facts as the chips on its card: who it is for, how long it runs and its topic. */
    public static function chips(array $facts): array {
        $chips = [];
        foreach (['audience' => false, 'weeks' => false, 'topic' => true] as $fact => $topic) {
            if (($facts[$fact] ?? '') !== '') {
                $chips[] = ['text' => $fact === 'weeks' ? get_string('catalog_weeks', 'local_ignite', $facts[$fact]) : $facts[$fact],
                    'topic' => $topic];
            }
        }
        return $chips;
    }

    /** What a learner can open in a section, its subsections included, and how much of the tracked work is done. */
    private static function count(\section_info $section, array $evidence): array {
        global $DB;
        $counts = ['activities' => 0, 'notices' => 0, 'tracked' => 0, 'done' => 0, 'cmids' => []];
        foreach ($section->get_sequence_cm_infos() as $cm) {
            if ($cm->deletioninprogress || !$cm->is_visible_on_course_page()) {
                continue;
            }
            // A subsection is a folder of activities: what is inside it is counted in its place.
            if ($inner = $cm->get_delegated_section_info()) {
                if ($inner->uservisible) {
                    $within = self::count($inner, $evidence);
                    $counts = ['activities' => $counts['activities'] + $within['activities'],
                        'notices' => $counts['notices'] + $within['notices'],
                        'tracked' => $counts['tracked'] + $within['tracked'], 'done' => $counts['done'] + $within['done'],
                        'cmids' => array_merge($counts['cmids'], $within['cmids'])];
                }
                continue;
            }
            // Text on the course page, such as a label, is not something to open.
            if (!$cm->url) {
                continue;
            }
            $counts['activities']++;
            $counts['cmids'][] = (int)$cm->id;
            if ($cm->completion) {
                $counts['tracked']++;
                $counts['done'] += (int)milestone_eligibility::state_matches(
                    (int)($evidence[$cm->id]->completionstate ?? 0), 'complete');
            } else if ($cm->modname === 'forum' && $DB->get_field('forum', 'type', ['id' => $cm->instance]) === 'news') {
                // Announcements can be opened, but it is no part of the work, and courses with tracking leave it out.
                $counts['notices']++;
            }
        }
        return $counts;
    }

    /** Course id => the activity the learner opened most recently in it, from Moodle's own Recently accessed items. */
    private static function visited(): array {
        if (!class_exists(\block_recentlyaccesseditems\helper::class)) {
            return [];
        }
        $visited = [];
        // The newest comes first.
        foreach (\block_recentlyaccesseditems\helper::get_recent_items() as $item) {
            $visited[(int)$item->courseid] ??= (int)$item->cmid;
        }
        return $visited;
    }

    /** The signed-in learner's courses as panels, the one opened most recently first. */
    public static function current(): array {
        global $OUTPUT;
        access::learner('courseview');
        $courses = array_filter(learner_read_model::courses(), [learner_read_model::class, 'course_available']);
        $evidence = learner_read_model::evidence(array_keys($courses));
        $cards = $courses ? course_catalog::cards() : [];
        $visited = $courses ? self::visited() : [];
        $panels = [];
        foreach ($courses as $course) {
            $modinfo = get_fast_modinfo($course);
            $format = course_get_format((int)$course->id);
            $sections = [];
            foreach ($modinfo->get_listed_section_info_all() as $section) {
                if (!$section->uservisible) {
                    continue;
                }
                $counts = self::count($section, $evidence);
                // A section with nothing in it and no name of its own is a blank the course has not used.
                if (!$counts['activities'] && trim((string)$section->name) === '') {
                    continue;
                }
                $sections[] = $counts + ['name' => content_to_text($format->get_section_name($section), false),
                    'url' => $format->get_view_url($section)->out(false), 'locked' => !$section->available];
            }
            $last = $modinfo->cms[$visited[$course->id] ?? 0] ?? null;
            $reading = dashboard::course($course, $evidence);
            // Most courses give Moodle no rule for when they are finished: they are when everything in them is done.
            $reading['complete'] = $reading['complete'] || ($reading['known'] && $reading['done'] === $reading['total']);
            $panels[] = self::panel($reading,
                $cards[$course->id] ?? [],
                \core_course\external\course_summary_exporter::get_course_image($course)
                    ?: $OUTPUT->get_generated_image_for_id($course->id),
                $sections,
                $last && $last->uservisible && $last->url ? ['cmid' => (int)$last->id,
                    'name' => dashboard::plain($last->name), 'url' => $last->url->out(false)] : null,
                certificate::url($course, $reading['complete']));
        }
        $catalog = (new \moodle_url('/course/index.php'))->out(false);
        return ['title' => get_string('yourcourses', 'local_ignite'), 'catalogurl' => $catalog,
            'cataloglabel' => get_string('explorecourses', 'local_ignite'), 'courses' => $panels,
            'first' => $panels ? false
                : self::first($OUTPUT->image_url('first-course', 'local_ignite')->out(false), $catalog, self::staff())];
    }

    /**
     * The card a learner with no courses gets where the course panels would be. It points to the course list. $staff
     * is the course buttons Moodle's own Course overview would give this account, each a label and a url.
     */
    public static function first(string $image, string $catalogurl, array $staff = []): array {
        return ['eyebrow' => get_string('courses_first_eyebrow', 'local_ignite'),
            'name' => get_string('courses_first_title', 'local_ignite'),
            'text' => get_string('courses_first_text', 'local_ignite'), 'image' => $image,
            'action' => ['label' => get_string('explorecourses', 'local_ignite'), 'url' => $catalogurl],
            'staff' => array_values($staff)];
    }

    /**
     * The course buttons Moodle's Course overview gives an account with no courses, by the same permissions: Request a
     * course, or else Manage courses and Create course. A learner has none of them.
     */
    private static function staff(): array {
        global $DB;
        $top = \core_course_category::user_top();
        if (!$top) {
            return [];
        }
        $request = \core_course_category::get_nearest_editable_subcategory($top, ['moodle/course:request']);
        if ($request && $request->can_request_course()) {
            return [['label' => get_string('requestcourse'),
                'url' => (new \moodle_url('/course/request.php', ['category' => $request->id]))->out(false)]];
        }
        $buttons = [];
        if ($manage = \core_course_category::get_nearest_editable_subcategory($top, ['manage'])) {
            $buttons[] = ['label' => get_string($DB->record_exists_select('course', 'category > 0') ? 'managecourses' : 'managecategories'),
                'url' => (new \moodle_url('/course/management.php', ['category' => $manage->id]))->out(false)];
        }
        if ($create = \core_course_category::get_nearest_editable_subcategory($top, ['create'])) {
            $buttons[] = ['label' => get_string('createcourse', 'block_myoverview'),
                'url' => (new \moodle_url('/course/edit.php', ['category' => $create->id]))->out(false)];
        }
        return $buttons;
    }

    /**
     * Called by the Ignite block on Home. If the panels cannot be put together Home keeps Moodle's Course overview,
     * because Home must still open.
     */
    public static function hand(\moodle_page $page): void {
        // Only on the Dashboard itself: My courses has the same page type and keeps Moodle's Course overview.
        if (!access::enabled('courseview') || $page->pagelayout !== 'mydashboard') {
            return;
        }
        try {
            $data = self::current();
        } catch (\Throwable $problem) {
            debugging('Ignite course panels: ' . $problem->getMessage(), DEBUG_DEVELOPER);
            return;
        }
        $page->requires->css(new \moodle_url('/local/ignite/my-courses.css', ['v' => get_config('local_ignite', 'version')]));
        self::$handed = $data;
    }

    /** The card of a learner with no courses, for the top of Home, or nothing for someone who has a course. */
    public static function top(): string {
        global $OUTPUT;
        if (empty(self::$handed['first'])) {
            return '';
        }
        $data = self::$handed;
        // Shown here, so not again at the end of Home.
        self::$handed = [];
        return $OUTPUT->render_from_template('local_ignite/my_courses', $data);
    }

    /** Show the panels at the end of Home: under Moodle's own blocks, above the month's badge. */
    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $OUTPUT;
        if (self::$handed) {
            $hook->add_html($OUTPUT->render_from_template('local_ignite/my_courses', self::$handed));
        }
    }
}