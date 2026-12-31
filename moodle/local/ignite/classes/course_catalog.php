<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/** Audience, length and topic facts for the course catalog and the Course overview, plus the catalog's filter bar and one-click enrol. */
final class course_catalog {
    public const CATEGORY = 'Ignite catalog';
    public const AUDIENCES = ['For everyone', 'Grades 4–8', 'Grades 9–12', 'College & professional'];
    public const TOPICS = ['Technology & Design', 'Science', 'Money & Business', 'Civics & Careers', 'Life Skills', 'Math'];
    private const PAGES = ['course-index', 'course-index-category', 'course-search'];
    /** The Dashboard and My courses, which both carry Moodle's Course overview. */
    private const OVERVIEW = 'my-index';

    /** Create the field category and the three course fields once. Existing fields are left alone. */
    public static function ensure_fields(): void {
        $handler = \core_course\customfield\course_handler::create();
        $category = null;
        foreach ($handler->get_categories_with_fields() as $existing) {
            if ($existing->get('name') === self::CATEGORY) {
                $category = $existing;
            }
        }
        if (!$category) {
            $category = \core_customfield\category_controller::create($handler->create_category(self::CATEGORY));
        }
        $have = [];
        foreach ($category->get_fields() as $field) {
            $have[$field->get('shortname')] = true;
        }
        $definitions = [
            'ignite_audience' => ['Audience', 'select', self::AUDIENCES],
            'ignite_weeks' => ['Weeks', 'text', null],
            'ignite_topic' => ['Topic', 'select', self::TOPICS],
        ];
        foreach ($definitions as $shortname => [$name, $type, $options]) {
            if (isset($have[$shortname])) {
                continue;
            }
            $config = ['required' => 0, 'uniquevalues' => 0, 'locked' => 0,
                'visibility' => \core_course\customfield\course_handler::NOTVISIBLE,
                'defaultvalue' => '', 'defaultvalueformat' => FORMAT_MOODLE, 'displaysize' => 0, 'maxlength' => 0,
                'ispassword' => 0, 'link' => '', 'linktarget' => '', 'checkbydefault' => 0,
                'startyear' => 2000, 'endyear' => 3000, 'includetime' => 1];
            if ($options) {
                $config['options'] = implode("\n", $options);
            } else {
                $config['displaysize'] = 4;
                $config['maxlength'] = 3;
            }
            $record = (object)['name' => $name, 'shortname' => $shortname, 'type' => $type,
                'description' => '', 'descriptionformat' => FORMAT_HTML, 'sortorder' => 0,
                'categoryid' => $category->get('id'), 'configdata' => json_encode($config)];
            $field = \core_customfield\field_controller::create(0, (object)['type' => $type], $category);
            $handler->save_field_configuration($field, $record);
        }
    }

    /** Course id => audience, weeks, topic and the learner's one-click action. */
    public static function facts(): array {
        global $USER;
        $handler = \core_course\customfield\course_handler::create();
        $courses = array_filter(get_courses('all', 'c.sortorder', 'c.id'), fn($c) => $c->visible && $c->id != SITEID);
        $data = $handler->get_instances_data(array_keys($courses), true);
        $facts = [];
        $previews = access::previews();
        foreach ($courses as $course) {
            $row = self::fields($data[$course->id] ?? []) + ['action' => 'view'];
            $context = \context_course::instance($course->id);
            if (is_enrolled($context, $USER, '', true)) {
                $row['action'] = 'continue';
            } else if (self::self_instance($course->id)) {
                $row['action'] = $previews ? 'view' : 'enrol';
            } else if (!self::takes_new($course->id)) {
                // Not taking new people: the card shows its enrol button greyed out, and stands below the open courses.
                $row['action'] = $previews ? 'view' : 'closed';
                $row['opens'] = self::opens($course->id);
                $row['group'] = $row['opens'] ? get_string('catalog_coming', 'local_ignite', self::day($row['opens'])) :
                    get_string('catalog_soon', 'local_ignite');
            }
            $facts[$course->id] = $row;
        }
        return $facts;
    }

    /** One course's audience, weeks and topic, from its custom field values. */
    private static function fields(array $controllers): array {
        $row = ['audience' => '', 'weeks' => '', 'topic' => ''];
        foreach ($controllers as $controller) {
            $short = $controller->get_field()->get('shortname');
            if (in_array($short, ['ignite_audience', 'ignite_weeks', 'ignite_topic'], true)) {
                // Moodle returns option labels HTML-escaped; the page compares and prints plain text.
                $row[substr($short, 7)] = html_entity_decode((string)($controller->export_value() ?? ''), ENT_QUOTES);
            }
        }
        return $row;
    }

    /** Course id => audience, weeks, topic, summary and teachers, for each course the learner is enrolled in. */
    public static function cards(): array {
        return self::describe(enrol_get_my_courses(['summary', 'summaryformat']));
    }

    /** The same for the courses given, by id, whoever is enrolled in them. A course given without its summary has none. */
    public static function describe(array $courses): array {
        $data = \core_course\customfield\course_handler::create()->get_instances_data(array_keys($courses), true);
        $cards = [];
        foreach ($courses as $course) {
            // The card prints plain text, so the summary's markup goes and its entities are decoded.
            $summary = !isset($course->summary) ? '' : format_text($course->summary, $course->summaryformat,
                ['context' => \context_course::instance($course->id)]);
            $summary = trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags(str_replace('<', ' <', $summary)), ENT_QUOTES)));
            $teachers = [];
            // Names only: a card does not lead to anyone's profile.
            foreach ((new \core_course_list_element($course))->get_course_contacts() as $contact) {
                $teachers[] = ['name' => $contact['username']];
            }
            $cards[$course->id] = self::fields($data[$course->id] ?? []) +
                ['summary' => \core_text::substr($summary, 0, 300), 'teachers' => $teachers];
        }
        return $cards;
    }

    /** The open, key-free self-enrolment instance of a course, or null. */
    public static function self_instance(int $courseid): ?\stdClass {
        $plugin = enrol_get_plugin('self');
        foreach (enrol_get_instances($courseid, true) as $instance) {
            // Moodle stores "no enrolment key" as NULL or an empty string.
            if ($instance->enrol === 'self' && (string)$instance->password === '' &&
                    empty($instance->customint1) && $plugin->can_self_enrol($instance) === true) {
                return $instance;
            }
        }
        return null;
    }

    /** How many courses anyone new can join right now, for somebody who has no account to ask about. */
    public static function open(): int {
        global $DB;
        return enrol_is_enabled('self') ? $DB->count_records_sql("SELECT COUNT(DISTINCT c.id) FROM {course} c JOIN {enrol} e ON e.courseid = c.id
            WHERE c.visible = 1 AND e.enrol = 'self' AND e.status = :on AND e.customint6 = 1 AND COALESCE(e.password, '') = '' AND COALESCE(e.customint1, 0) = 0
              AND e.enrolstartdate <= :now1 AND (e.enrolenddate = 0 OR e.enrolenddate > :now2)", ['on' => ENROL_INSTANCE_ENABLED, 'now1' => time(), 'now2' => time()]) : 0;
    }

    /** Whether a self-enrolment of the course is taking new people at all, with or without an enrolment key. */
    private static function takes_new(int $courseid): bool {
        $plugin = enrol_get_plugin('self');
        foreach (enrol_get_instances($courseid, true) as $instance) {
            if ($instance->enrol === 'self' && $plugin->can_self_enrol($instance) === true) {
                return true;
            }
        }
        return false;
    }

    /** The day a closed course opens: the date ahead in its self-enrolment's "Enable enrolment from". 0 when it has none. */
    private static function opens(int $courseid): int {
        $days = [];
        foreach (enrol_get_instances($courseid, true) as $instance) {
            if ($instance->enrol === 'self' && (int)$instance->enrolstartdate > time()) {
                $days[] = (int)$instance->enrolstartdate;
            }
        }
        return $days ? min($days) : 0;
    }

    /** A date as "January 15", the same for everyone whatever their own timezone, as on the website. */
    private static function day(int $time): string {
        return trim(userdate($time, '%B %d', \core_date::get_server_timezone()));
    }

    /** Moodle's own enrolment page opens the course itself for someone who only looks round. */
    public static function look(\core\hook\output\before_http_headers $hook): void {
        global $PAGE;
        if ($PAGE->pagetype === 'enrol-index' && access::previews()) {
            redirect(new \moodle_url('/course/view.php', ['id' => $PAGE->course->id]));
        }
    }

    public static function footer(\core\hook\output\before_footer_html_generation $hook): void {
        global $PAGE;
        $overview = $PAGE->pagetype === self::OVERVIEW;
        if ((!$overview && !in_array($PAGE->pagetype, self::PAGES, true)) || !isloggedin() || isguestuser()) {
            return;
        }
        // Home's own course panels stand in for the Course overview there, so it has no cards to dress.
        if ($overview && my_courses::$handed && !$PAGE->user_is_editing()) {
            return;
        }
        // The file's own time is in its address, so browsers fetch a changed file straight away.
        $address = fn(string $file): string => (new \moodle_url('/local/ignite/' . $file, ['v' => filemtime(__DIR__ . '/../' . $file)]))->out();
        // On the Course overview each card shows what the catalog shows, in place of the category line.
        $json = $overview ? json_encode(['cards' => self::cards(), 'text' => [
            'weeks' => get_string('catalog_weeks', 'local_ignite'),
            'continue' => get_string('catalog_continue', 'local_ignite')]], JSON_HEX_TAG | JSON_HEX_AMP) :
            json_encode(['facts' => self::facts(), 'audiences' => self::AUDIENCES, 'topics' => self::TOPICS,
            'enrolurl' => (new \moodle_url('/local/ignite/catalog_enrol.php'))->out(false),
            'sesskey' => sesskey(),
            'text' => ['title' => get_string('catalog_title', 'local_ignite'), 'audience' => get_string('catalog_audience', 'local_ignite'),
                'topic' => get_string('catalog_topic', 'local_ignite'),
                'all' => get_string('catalog_all', 'local_ignite'),
                'weeks' => get_string('catalog_weeks', 'local_ignite'),
                'none' => get_string('catalog_none', 'local_ignite'),
                'count' => get_string('catalog_count', 'local_ignite'),
                'enrol' => get_string('catalog_enrol', 'local_ignite'),
                'continue' => get_string('catalog_continue', 'local_ignite'),
                'view' => get_string('catalog_view', 'local_ignite')]], JSON_HEX_TAG | JSON_HEX_AMP);
        $hook->add_html('<link rel="stylesheet" href="' . $address('catalog.css') . '">' .
            '<script type="application/json" id="ignite-catalog-data">' . $json . '</script>' .
            '<script src="' . $address('catalog.js') . '" defer></script>');
    }
}
