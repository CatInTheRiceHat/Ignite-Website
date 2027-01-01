<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * One clear way through a course. The course page opens on what comes next, each activity page says which step of its week
 * it is and ends on a button to the next one, and an assignment says at the top whether it is handed in.
 *
 * Moodle draws its own pages as always. What is added here comes at the end of them, and course-pages.js puts it in place,
 * so if anything fails the learner still has Moodle's page. Nobody sees it while editing a course.
 */
final class course_pages {
    /** The activities a learner writes something for. */
    private const WRITTEN = ['assign', 'forum', 'wiki', 'workshop', 'data'];
    /** Activities with a start button of their own. Until they are done, the way on is a plain link and not a second button. */
    private const STARTED = ['quiz', 'lesson', 'scorm', 'h5pactivity', 'choice', 'feedback'];

    /** The colour of a step: 'write' for written work, 'exam' for a quiz that counts, '' for what is read, watched or practised. */
    public static function kind(string $mod, string $name): string {
        if ($mod === 'quiz') {
            // A Knowledge Check always counts, also when its title is about practice.
            return preg_match('/\bpractice\b/iu', $name) && !str_starts_with($name, 'Knowledge Check') ? '' : 'exam';
        }
        return in_array($mod, self::WRITTEN, true) ? 'write' : '';
    }

    /**
     * Where an activity stands in a course: its section, its place in it, and what comes before and after it in the whole
     * course. $sections are in order, each with its steps in order. Null for an activity that is not one of the steps.
     */
    public static function find(array $sections, int $cmid): ?array {
        $all = array_merge(...array_map(static fn(array $section): array => $section['steps'], array_values($sections)) ?: [[]]);
        $at = array_search($cmid, array_column($all, 'id'), true);
        if ($at === false) {
            return null;
        }
        foreach ($sections as $section) {
            $place = array_search($cmid, array_column($section['steps'], 'id'), true);
            if ($place !== false) {
                return ['section' => $section, 'place' => $place, 'before' => $all[$at - 1] ?? null, 'after' => $all[$at + 1] ?? null];
            }
        }
        return null;
    }

    /** The first step not done yet. What sits above the first week, such as a glossary, comes last. */
    public static function upnext(array $sections): ?array {
        usort($sections, static fn(array $a, array $b): int => ($a['number'] === 0) <=> ($b['number'] === 0));
        foreach ($sections as $section) {
            foreach ($section['steps'] as $step) {
                if ($step['tracked'] && !$step['done']) {
                    return $step + ['section' => $section];
                }
            }
        }
        return null;
    }

    /** How many of a section's steps are done, out of those Moodle keeps track of. */
    public static function count(array $steps): array {
        $tracked = array_filter($steps, static fn(array $step): bool => $step['tracked']);
        return ['done' => count(array_filter($tracked, static fn(array $step): bool => $step['done'])), 'total' => count($tracked)];
    }

    /** How many of these pieces of work wait in each section, by the section's number. */
    public static function waits(array $sections, array $cmids): array {
        $counts = [];
        foreach ($sections as $section) {
            if ($count = count(array_intersect($cmids, array_column($section['steps'], 'id')))) {
                $counts[$section['number']] = $count;
            }
        }
        return $counts;
    }

    /**
     * What an assignment tells the learner at the top. Only what they can already see on the page counts, so work a person is
     * still looking at is simply handed in.
     *
     * @param array $facts submitted, draft, asked (for a person to grade it), feedback (they can see some), fresh (it is about
     *     the latest version), passed, sol (it came from Sol)
     */
    public static function standing(array $facts): string {
        if ($facts['asked']) {
            return 'asked';
        }
        if ($facts['feedback'] && $facts['fresh']) {
            return $facts['passed'] ? 'passed' : ($facts['sol'] ? 'sol' : 'changes');
        }
        return $facts['submitted'] ? 'handed' : ($facts['draft'] ? 'draft' : 'none');
    }

    /** 'course', 'step' or '' for a page this has nothing to do with. */
    private static function place(\moodle_page $page): string {
        if (!access::enabled('coursepages') || !isloggedin() || isguestuser() || (int)$page->course->id === (int)SITEID
                || $page->user_is_editing() || in_array($page->pagelayout, ['popup', 'embedded', 'secure', 'print'], true)) {
            return '';
        }
        if ($page->cm) {
            return in_array($page->pagetype, ['mod-' . $page->cm->modname . '-view', 'mod-assign-editsubmission'], true) ? 'step' : '';
        }
        return str_starts_with($page->pagetype, 'course-view') ? 'course' : '';
    }

    /** Before the page starts: the class its styles go by. */
    public static function mark(\core\hook\output\before_http_headers $hook): void {
        global $PAGE;
        try {
            if ($place = self::place($PAGE)) {
                $PAGE->add_body_classes(['ignite-cp', 'ignite-cp-' . $place]);
                if ($PAGE->cm && $PAGE->cm->modname === 'quiz' && self::kind('quiz', $PAGE->cm->name) === '') {
                    $PAGE->add_body_class('ignite-cp-practice');
                }
            }
        } catch (\Throwable $problem) {
            debugging('Ignite course pages: ' . $problem->getMessage(), DEBUG_DEVELOPER);
        }
    }

    /** The course's sections with the steps a learner can open in each, and whether Moodle keeps track of this person's progress. */
    private static function sections(\stdClass $course): array {
        global $CFG, $USER;
        require_once($CFG->libdir . '/completionlib.php');
        $completion = new \completion_info($course);
        $tracked = $completion->is_enabled() && $completion->is_tracked_user($USER->id);
        $format = course_get_format($course);
        $sections = [];
        foreach (get_fast_modinfo($course)->get_listed_section_info_all() as $section) {
            if ($section->uservisible && $steps = self::steps($section, $tracked ? $completion : null)) {
                $sections[] = ['number' => (int)$section->sectionnum, 'steps' => $steps,
                    'name' => content_to_text($format->get_section_name($section), false)];
            }
        }
        return [$sections, $tracked];
    }

    private static function steps(\section_info $section, ?\completion_info $completion): array {
        global $DB;
        $steps = [];
        foreach ($section->get_sequence_cm_infos() as $cm) {
            if ($cm->deletioninprogress || !$cm->uservisible || !$cm->is_visible_on_course_page()) {
                continue;
            }
            // A subsection is a folder of activities: what is inside it stands in its place.
            if ($inner = $cm->get_delegated_section_info()) {
                $steps = array_merge($steps, $inner->uservisible ? self::steps($inner, $completion) : []);
                continue;
            }
            // Text on the course page is not something to open, and the notice board is no part of the work.
            if (!$cm->url || ($cm->modname === 'forum' && $DB->get_field('forum', 'type', ['id' => $cm->instance]) === 'news')) {
                continue;
            }
            $url = new \moodle_url($cm->url);
            // Otherwise a link leaves the Hub at once and a file starts to download.
            if (in_array($cm->modname, ['url', 'resource'], true)) {
                $url->param('forceview', 1);
            }
            $tracked = $completion && $cm->completion != COMPLETION_TRACKING_NONE;
            $steps[] = ['id' => (int)$cm->id, 'name' => dashboard::plain($cm->name), 'url' => $url->out(false),
                'kind' => self::kind($cm->modname, $cm->name), 'tracked' => $tracked,
                'done' => $tracked && milestone_eligibility::state_matches(
                    (int)$completion->get_data($cm, true)->completionstate, 'complete')];
        }
        return $steps;
    }

    /** At the end of the page: what course-pages.js puts in place. */
    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $PAGE;
        try {
            $place = self::place($PAGE);
            if (!$place) {
                return;
            }
            [$html, $data] = $place === 'course' ? self::course($PAGE->course, $hook->renderer) : self::step($PAGE->cm, $hook->renderer);
            if ($html !== '') {
                $hook->add_html($html . '<script type="application/json" id="ignite-cp-data">' .
                    json_encode($data, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) . '</script>' .
                    // In the page itself, so everything is in its place before the page is first drawn.
                    '<script>' . file_get_contents(dirname(__DIR__) . '/course-pages.js') . '</script>');
            }
        } catch (\Throwable $problem) {
            // The lesson must still open.
            debugging('Ignite course pages: ' . $problem->getMessage(), DEBUG_DEVELOPER);
        }
    }

    private static function course(\stdClass $course, \renderer_base $output): array {
        [$sections, $tracked] = self::sections($course);
        $counts = [];
        foreach ($tracked ? $sections : [] as $section) {
            $count = self::count($section['steps']);
            if ($count['total'] && $section['number']) {
                $counts[$section['number']] = $count + ['ids' => array_column($section['steps'], 'id')];
            }
        }
        // One week on a page of its own has no need of a box that leads to it.
        $next = $tracked && $output->get_page()->url->get_path() === (new \moodle_url('/course/view.php'))->get_path()
            ? self::upnext($sections) : null;
        $title = $note = '';
        $waiting = self::waiting($course);
        $waits = array_map(static fn(int $count): string => get_string('cp_tograde', 'local_ignite', $count),
            self::waits($sections, array_column($waiting, 'cmid')));
        if ($next) {
            // "Week 1 Assignment · Market Research Report": the short name in bold, the rest in front of how far along the week is.
            [$title, $rest] = explode(' · ', $next['name'], 2) + [1 => ''];
            $note = ($rest === '' ? '' : $rest . ' · ') . get_string('cp_weekdone', 'local_ignite',
                (object)(self::count($next['section']['steps']) + ['week' => my_courses::label($next['section']['name'])[0]]));
        }
        return [$output->render_from_template('local_ignite/course_next', ['grade' => $waiting ? [
                'title' => count($waiting) === 1 ? get_string('cp_gradeone', 'local_ignite') : get_string('cp_grademany', 'local_ignite', count($waiting)),
                'note' => explode(' · ', dashboard::plain($waiting[0]->name), 2)[0] . ' · ' . self::first($waiting), 'url' => self::grader($waiting[0]),
                'action' => get_string(count($waiting) === 1 ? 'cp_gradeit' : 'cp_gradestart', 'local_ignite')] : false,
            'next' => $next ? [
                'title' => get_string('cp_next', 'local_ignite', $title), 'note' => $note, 'url' => $next['url'],
                'action' => get_string('catalog_continue', 'local_ignite')] : false,
            'done' => get_string('courses_stop_done', 'local_ignite'),
            'read' => get_string('cp_read', 'local_ignite'), 'write' => get_string('cp_write', 'local_ignite'),
            'exam' => get_string('cp_exam', 'local_ignite')]),
            ['now' => array_values(array_unique(array_merge($next ? [$next['id']] : [], array_map('intval', array_column($waiting, 'cmid'))))),
                'waits' => (object)$waits, 'counts' => (object)$counts, 'count' => get_string('cp_count', 'local_ignite')]];
    }

    private static function step(\cm_info $cm, \renderer_base $output): array {
        global $PAGE;
        [$sections, $tracked] = self::sections($cm->get_course());
        $found = self::find($sections, (int)$cm->id);
        if (!$found) {
            return ['', []];
        }
        $form = $PAGE->pagetype === 'mod-assign-editsubmission';
        $here = $found['section']['steps'][$found['place']];
        $total = count($found['section']['steps']);
        $bar = [];
        foreach ($found['section']['steps'] as $index => $step) {
            $bar[] = ['url' => $step['url'], 'kind' => $step['kind'], 'done' => $step['done'], 'here' => $index === $found['place'],
                'label' => get_string($step['done'] ? 'cp_stepdone' : 'cp_stepname', 'local_ignite',
                    (object)['number' => $index + 1, 'name' => $step['name']])];
        }
        [$back, $next] = $cm->modname === 'book' ? self::chapters($cm) : [null, null];
        $end = !$next && !$found['after'];
        $courseurl = (new \moodle_url('/course/view.php', ['id' => $cm->course]))->out(false);
        $next ??= $found['after'] ?? ['url' => $courseurl, 'name' => get_string('cp_backtocourse', 'local_ignite')];
        $hand = $cm->modname === 'assign' ? self::hand($cm) ?? self::staff($cm) : null;
        return [$output->render_from_template('local_ignite/course_step', [
            'course' => ['name' => dashboard::plain($cm->get_course()->fullname), 'url' => $courseurl],
            'section' => $found['section']['name'], 'steps' => $total > 1 ? ['bar' => $bar, 'many' => $total > 8] : false,
            'count' => $total > 1 ? get_string('cp_step', 'local_ignite', (object)['number' => $found['place'] + 1, 'total' => $total]) : '',
            'nav' => $form ? false : ['back' => ($back ?? $found['before'])['url'] ?? $courseurl, 'backtext' => get_string('cp_back', 'local_ignite'),
                'url' => $next['url'], 'name' => $next['name'], 'lead' => get_string($end ? 'cp_last' : 'cp_nextup', 'local_ignite'),
                'quiet' => $here['tracked'] && !$here['done'] && in_array($cm->modname, self::STARTED, true),
                'friend' => $here['done'] && !$found['before'] ? referrals::nudge() ?? false : false],
            'hand' => $hand && !$form ? $hand : false]),
            ['form' => $form, 'hand' => $hand ? $hand['standing'] : '', 'grade' => $hand['grade'] ?? '', 'text' => [
                'see' => get_string('cp_see', 'local_ignite'), 'summary' => get_string('cp_summary', 'local_ignite'),
                'look' => get_string('cp_look', 'local_ignite'),
                'again' => get_string('cp_instructions', 'local_ignite'), 'graded' => get_string('cp_graded', 'local_ignite'),
                'yours' => get_string('cp_yours', 'local_ignite'), 'feedback' => get_string('cp_feedback', 'local_ignite'),
                'write' => get_string('cp_form_write', 'local_ignite'), 'hint' => get_string('cp_form_hint', 'local_ignite'),
                'files' => get_string('cp_form_files', 'local_ignite'), 'orfiles' => get_string('cp_form_orfiles', 'local_ignite')],
                'about' => $hand ? self::about() : null]];
    }

    /** How Sol grades, for the page to show beside Sol's feedback, which it knows by its first line. Null without Sol's plugin. */
    private static function about(): ?array {
        if (!class_exists(\local_ignite_sol\grading::class)) {
            return null;
        }
        $words = static fn(string $key): string => get_string($key, 'local_ignite_sol');
        return ['by' => $words('grade_by'), 'title' => $words('about'), 'rubric' => $words('about_rubric'), 'task' => $words('about_task'),
            'more' => [$words('about_how'), $words('about_people'), $words('about_ask')]];
    }

    /** The chapters of a book before and after the one on the page, where there are any. */
    private static function chapters(\cm_info $cm): array {
        global $CFG, $DB;
        require_once($CFG->dirroot . '/mod/book/locallib.php');
        $book = $DB->get_record('book', ['id' => $cm->instance], '*', MUST_EXIST);
        $chapters = array_values(array_filter(book_preload_chapters($book), static fn(\stdClass $chapter): bool => !$chapter->hidden));
        $at = array_search(optional_param('chapterid', 0, PARAM_INT), array_map('intval', array_column($chapters, 'id')), true) ?: 0;
        return array_map(static fn(?\stdClass $chapter): ?array => $chapter ? ['name' => dashboard::plain($chapter->title),
            'url' => (new \moodle_url('/mod/book/view.php', ['id' => $cm->id, 'chapterid' => $chapter->id]))->out(false)] : null,
            [$at ? $chapters[$at - 1] : null, $chapters[$at + 1] ?? null]);
    }

    /** The work in a course that a person has to grade, the longest wait first. Sol's plugin knows which, and answers only those who may mark there. */
    private static function waiting(\stdClass $course): array {
        return is_callable([\local_ignite_sol\marking::class, 'waiting']) ? \local_ignite_sol\marking::waiting((int)$course->id) : [];
    }

    /** Whose work comes first, and why. */
    private static function first(array $waiting): string {
        return get_string(count($waiting) > 1 ? 'cp_longest' : ($waiting[0]->solnote === 'asked' ? 'cp_wantsperson' : 'cp_waits'),
            'local_ignite', fullname($waiting[0]));
    }

    private static function grader(\stdClass $work): string {
        return (new \moodle_url('/mod/assign/view.php', ['id' => $work->cmid, 'action' => 'grader', 'userid' => $work->userid]))->out(false);
    }

    /** What the people who grade an assignment see at the top. Null for everyone else, and where names are hidden or work is in groups: Moodle's page stays. */
    private static function staff(\cm_info $cm): ?array {
        global $CFG;
        if (!has_capability('mod/assign:grade', $cm->context) || !is_callable([\local_ignite_sol\marking::class, 'waiting'])) {
            return null;
        }
        require_once($CFG->dirroot . '/mod/assign/locallib.php');
        $assign = new \assign($cm->context, $cm, $cm->get_course());
        $instance = $assign->get_instance();
        if ($instance->teamsubmission || $instance->blindmarking || !(float)$instance->grade) {
            return null;
        }
        $waiting = array_values(array_filter(self::waiting($cm->get_course()), static fn(\stdClass $work): bool => (int)$work->cmid === (int)$cm->id));
        $sol = \local_ignite_sol\marking::checked((int)$cm->id);
        $text = [get_string('cp_handedin', 'local_ignite', (object)['done' => $assign->count_submissions_with_status(ASSIGN_SUBMISSION_STATUS_SUBMITTED),
            'total' => $assign->count_participants(0)])];
        if ($sol) {
            $text[] = get_string('cp_solgraded', 'local_ignite', $sol);
        }
        if ($waiting) {
            $text[] = self::first($waiting);
        }
        return ['standing' => 'staff', 'title' => $waiting ? get_string('cp_gradehere', 'local_ignite', count($waiting)) : get_string('cp_gradenone', 'local_ignite'),
            'text' => implode(' ', $text), 'good' => !$waiting, 'grade' => $waiting ? self::grader($waiting[0]) : ''];
    }

    /** Where a learner's own work for an assignment stands. Null for staff and for group work, who keep Moodle's page. */
    private static function hand(\cm_info $cm): ?array {
        global $CFG, $DB, $USER;
        if (!has_capability('mod/assign:submit', $cm->context) || has_capability('mod/assign:grade', $cm->context)) {
            return null;
        }
        require_once($CFG->dirroot . '/mod/assign/locallib.php');
        $assign = new \assign($cm->context, $cm, $cm->get_course());
        $instance = $assign->get_instance($USER->id);
        if ($instance->teamsubmission || !$assign->is_any_submission_plugin_enabled()) {
            return null;
        }
        $submission = $assign->get_user_submission($USER->id, false) ?: null;
        $grade = $assign->get_user_grade($USER->id, false) ?: null;
        // What Moodle itself lets the learner see, and nothing else.
        $feedback = $grade ? $assign->get_assign_feedback_status_renderable($USER) : null;
        $work = $submission && class_exists(\local_ignite_sol\work::class)
            ? $DB->get_record('local_ignite_sol_work', ['kind' => 'assign', 'itemid' => $submission->id]) : null;
        $mark = $grade ? (float)$grade->grade : -1;
        $pass = (float)$DB->get_field('grade_items', 'gradepass',
            ['itemtype' => 'mod', 'itemmodule' => 'assign', 'iteminstance' => $cm->instance, 'itemnumber' => 0]);
        $standing = self::standing([
            'submitted' => ($submission->status ?? '') === ASSIGN_SUBMISSION_STATUS_SUBMITTED,
            'draft' => ($submission->status ?? '') === ASSIGN_SUBMISSION_STATUS_DRAFT,
            'asked' => $work && $work->state === 'review' && $work->note === 'asked',
            'feedback' => (bool)$feedback, 'fresh' => $grade && $submission && $grade->timemodified >= $submission->timemodified,
            'passed' => $mark > 0 && $mark >= $pass,
            'sol' => $work && $work->state === 'done' && $work->verdict === 'revise' && !(int)$work->decidedby]);
        $text = get_string('cp_' . $standing . '_text', 'local_ignite');
        if ($standing === 'none') {
            $has = static fn(string $type): bool => ($plugin = $assign->get_submission_plugin_by_type($type)) && $plugin->is_enabled();
            $text = get_string($has('onlinetext') ? ($has('file') ? 'cp_none_both' : 'cp_none_write') : 'cp_none_files', 'local_ignite');
            $flags = $assign->get_user_flags($USER->id, false);
            $due = max((int)$instance->duedate, (int)($flags->extensionduedate ?? 0));
            $text .= ' ' . (!$assign->submissions_open($USER->id) ? get_string('cp_closed', 'local_ignite')
                : ($due ? get_string('cp_due', 'local_ignite', userdate($due, get_string('strftimedatefullshort', 'langconfig')))
                    : get_string('cp_nodue', 'local_ignite')));
        }
        return ['standing' => $standing, 'title' => get_string('cp_' . $standing, 'local_ignite'), 'text' => $text,
            'good' => in_array($standing, ['handed', 'asked', 'passed'], true)];
    }
}