<?php
// Checks Sol's Moodle plugin without a Moodle site: the plugin's own classes run against small stand-ins for the
// Moodle functions they call, with a pretend course, students, assignment and forum. Run with: php tests/ignite-sol.php
// With --preview it prints the data the Ask Sol panel receives, which moodle/preview/sol/index.html holds a copy of.
namespace core\event {
    class base {
        public int $courseid = 11;
        public int $objectid = 0;
        public string $objecttable = '';
        public int $userid = 0;
        public int $contextinstanceid = 0;
        public $context = null;
        public function get_context() {
            return $this->context;
        }
    }
}

namespace mod_assign\event {
    final class submission_graded extends \core\event\base {
    }
    final class assessable_submitted extends \core\event\base {
    }
}

namespace core_files {
    /** Moodle's document converter: turns the kinds it is told about into a PDF, except a file that says it is broken. */
    final class converter {
        public static array $kinds = [];
        public function can_convert_storedfile_to(\stored_file $file, string $to): bool {
            return $to === 'pdf' && in_array(strtolower(pathinfo($file->get_filename(), PATHINFO_EXTENSION)), self::$kinds, true);
        }
        public function start_conversion(\stored_file $file, string $to): conversion {
            return new conversion($file);
        }
    }
    final class conversion {
        public const STATUS_COMPLETE = 2;
        public function __construct(private \stored_file $file) {
        }
        public function get(string $name): int {
            return $this->file->get_content() === 'broken' ? -1 : self::STATUS_COMPLETE;
        }
        public function get_destfile(): \stored_file {
            return new \fake_file('made.pdf', '%PDF-1.7 made');
        }
    }
}

namespace core\task {
    abstract class adhoc_task {
        public ?string $data = null;
        public string $component = '';
        public int $nextrun = 0;
        public int $userid = 0;
        public function set_custom_data($data): void {
            $this->data = json_encode($data);
        }
        public function get_custom_data() {
            return json_decode((string)$this->data);
        }
        public function set_component(string $component): void {
            $this->component = $component;
        }
        public function set_next_run_time(int $time): void {
            $this->nextrun = $time;
        }
        public function set_userid(int $userid): void {
            $this->userid = $userid;
        }
        abstract public function get_name();
        abstract public function execute();
    }
    abstract class scheduled_task {
    }
    final class manager {
        public static array $queued = [];
        public static function queue_adhoc_task(adhoc_task $task, bool $checkforexisting = false): bool {
            self::$queued[] = $task;
            return true;
        }
    }
}

namespace core\session {
    final class manager {
        public static function write_close(): void {
        }
    }
}

namespace core {
    final class notification {
        public const INFO = 'info';
        public static array $added = [];
        public static function add(string $message, string $level = 'info'): void {
            self::$added[] = $message;
        }
    }
}

namespace core\message {
    #[\AllowDynamicProperties]
    final class message {
    }
}

namespace local_ignite_comments {
    /** The comments plugin, as far as Sol sees it. */
    final class thread {
        public static bool $on = true;
        /** What the rest of the thread holds, and who is a course developer. */
        public static array $around = [];
        public static array $developers = [];
        public static array $answers = [];
        public static function enabled(): bool {
            return self::$on;
        }
        public static function around(\stdClass $comment): array {
            return self::$around;
        }
        public static function developers(array $userids): array {
            return array_intersect_key(self::$developers, array_flip($userids));
        }
        public static function answer(int $id, string $words): bool {
            self::$answers[$id] = $words;
            return true;
        }
    }
}

namespace local_ignite_welcome {
    /** The welcome plugin, as far as Sol sees it: where the note that pops up on one person's Home is kept. */
    final class welcome {
        public const STOP = 'local_ignite_welcome_stop';
    }
}

namespace local_ignite_forum {
    /** The high school forum, as far as Sol's queue sees it. tests/ignite-forum.php checks the forum itself. */
    final class board {
        public static bool $on = false;
        public static function enabled(): bool {
            return self::$on;
        }
    }
    final class check {
        public static function run(\stdClass $work): array {
            $reply = \local_ignite_sol\client::ask(['userId' => 'x', 'mode' => 'community', 'work' => 'Hi']);
            if ($reply['status'] !== 'ok') {
                return ['state' => 'review', 'note' => 'refused', 'reply' => $reply];
            }
            return ['verdict' => $reply['verdict'], 'note' => $reply['flag'], 'reply' => $reply];
        }
    }
    final class guard {
        public static array $stuck = [];
        public static function stuck(int $postid, string $code): void {
            self::$stuck[] = [$postid, $code];
        }
    }
}

namespace {
    if (PHP_SAPI !== 'cli') {
        exit(1);
    }
    define('MOODLE_INTERNAL', true);
    define('DAYSECS', 86400);
    define('HOURSECS', 3600);
    define('MUST_EXIST', 2);
    define('IGNORE_MISSING', 0);
    define('FORMAT_HTML', 1);
    define('FORMAT_PLAIN', 2);
    // Text, as in Moodle, where it comes straight from the database.
    define('SITEID', '1');
    define('MEMORY_EXTRA', -3);
    define('CONTEXT_COURSE', 50);
    define('CONTEXT_MODULE', 70);

    $plugin = __DIR__ . '/../moodle/local/ignite_sol';
    $string = [];
    require $plugin . '/lang/en/local_ignite_sol.php';
    spl_autoload_register(static function (string $class) use ($plugin): void {
        if (str_starts_with($class, 'local_ignite_sol\\')) {
            require $plugin . '/classes/' . str_replace('\\', '/', substr($class, 17)) . '.php';
        }
    });

    // Moodle files the plugin asks for by path: empty ones are enough here.
    $CFG = new stdClass();
    $CFG->dirroot = sys_get_temp_dir() . '/ignite-sol-test-' . getmypid();
    $CFG->libdir = $CFG->dirroot . '/lib';
    $CFG->forum_enabletimedposts = 1;
    foreach (['course/lib.php', 'grade/grading/lib.php', 'mod/assign/locallib.php', 'cohort/lib.php', 'lib/filelib.php'] as $path) {
        @mkdir(dirname($CFG->dirroot . '/' . $path), 0700, true);
        file_put_contents($CFG->dirroot . '/' . $path, "<?php\n");
    }
    register_shutdown_function(static function () use ($CFG): void {
        exec('rm -rf ' . escapeshellarg($CFG->dirroot));
    });

    /** A few tables held in memory, with the handful of calls the plugin makes. */
    final class fake_db {
        public array $tables = [];
        private int $next = 1000;
        public int $used = 0; // Messages the student has sent in the last day.

        private function match(string $table, array $conditions): array {
            return array_filter($this->tables[$table] ?? [], static function (stdClass $row) use ($conditions): bool {
                foreach ($conditions as $field => $value) {
                    if (!property_exists($row, $field) || (string)$row->$field !== (string)$value) {
                        return false;
                    }
                }
                return true;
            });
        }
        public function put(string $table, array $row): stdClass {
            $row += ['id' => $this->next++];
            return $this->tables[$table][$row['id']] = (object)$row;
        }
        public function get_record(string $table, array $conditions, string $fields = '*', int $strictness = IGNORE_MISSING) {
            $found = $this->match($table, $conditions);
            if (!$found && $strictness === MUST_EXIST) {
                throw new RuntimeException("No record in $table");
            }
            return $found ? clone reset($found) : false;
        }
        public function get_records(string $table, array $conditions = [], string $sort = '', string $fields = '*', int $from = 0, int $limit = 0): array {
            $rows = [];
            foreach ($this->match($table, $conditions) as $row) {
                $rows[$row->id] = clone $row;
            }
            ksort($rows);
            $rows = str_contains($sort, 'DESC') ? array_reverse($rows, true) : $rows;
            return $limit ? array_slice($rows, $from, $limit, true) : $rows;
        }
        public function get_records_select(string $table, string $select, array $params = [], string $sort = '', string $fields = '*', int $from = 0, int $limit = 0): array {
            return [];
        }
        /** The question is put to a real database holding the site's agreements, so its SQL is checked too. */
        public function record_exists_sql(string $sql, array $params): bool {
            $pdo = new PDO('sqlite::memory:');
            $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            foreach (['tool_policy' => ['id', 'currentversionid'], 'tool_policy_versions' => ['id', 'name'],
                    'tool_policy_acceptances' => ['id', 'policyversionid', 'userid', 'status']] as $table => $fields) {
                $pdo->exec("CREATE TABLE $table (" . implode(' INTEGER, ', $fields) . ' INTEGER)');
                foreach ($this->tables[$table] ?? [] as $row) {
                    $pdo->prepare("INSERT INTO $table VALUES (" . implode(', ', array_fill(0, count($fields), '?')) . ')')
                        ->execute(array_map(static fn($field) => $row->$field, $fields));
                }
            }
            $query = $pdo->prepare(preg_replace('/\{(\w+)\}/', '$1', $sql));
            $query->execute($params);
            return (bool)$query->fetch();
        }
        public function get_field(string $table, string $field, array $conditions, int $strictness = IGNORE_MISSING) {
            $row = $this->get_record($table, $conditions, '*', $strictness);
            return $row ? $row->$field : false;
        }
        public function set_field(string $table, string $field, $value, array $conditions): bool {
            foreach ($this->match($table, $conditions) as $row) {
                $row->$field = $value;
            }
            return true;
        }
        public function insert_record(string $table, stdClass $row): int {
            return (int)$this->put($table, array_diff_key((array)$row, ['id' => 0]))->id;
        }
        public function update_record(string $table, stdClass $row): bool {
            foreach ((array)$row as $field => $value) {
                $this->tables[$table][$row->id]->$field = $value;
            }
            return true;
        }
        public function record_exists(string $table, array $conditions): bool {
            return (bool)$this->match($table, $conditions);
        }
        public function count_records(string $table, array $conditions = []): int {
            return count($this->match($table, $conditions));
        }
        public function count_records_select(string $table, string $select, array $params = []): int {
            return $this->used;
        }
        /** Run on a real database too, holding the tables the question names. */
        public function get_records_sql(string $sql, array $params = []): array {
            $pdo = new PDO('sqlite::memory:');
            $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            foreach (['assign_submission' => ['id', 'assignment', 'userid', 'status', 'latest', 'timemodified', 'attemptnumber'], 'assign' => ['id', 'course'],
                    'assign_grades' => ['id', 'assignment', 'userid', 'attemptnumber'],
                    'course_modules' => ['id', 'course', 'module', 'instance', 'section'], 'modules' => ['id', 'name'],
                    'local_ignite_sol_work' => ['id', 'kind', 'itemid', 'note', 'state', 'concern'],
                    'logstore_standard_log' => ['id', 'userid', 'courseid', 'contextlevel', 'contextinstanceid', 'action', 'realuserid', 'timecreated']] as $table => $fields) {
                $pdo->exec("CREATE TABLE $table (" . implode(', ', $fields) . ')');
                foreach ($this->tables[$table] ?? [] as $row) {
                    $put = $pdo->prepare("INSERT INTO $table VALUES (" . implode(', ', array_fill(0, count($fields), '?')) . ')');
                    foreach ($fields as $index => $field) {
                        $value = $row->$field ?? null;
                        $put->bindValue($index + 1, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
                    }
                    $put->execute();
                }
            }
            $query = $pdo->prepare(preg_replace('/\{(\w+)\}/', '$1', $sql));
            foreach ($params as $index => $value) {
                $query->bindValue(is_int($index) ? $index + 1 : ":$index", $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
            }
            $query->execute();
            $rows = [];
            foreach ($query->fetchAll(PDO::FETCH_OBJ) as $row) {
                $rows[$row->id] = $row;
            }
            return $rows;
        }
        public function get_record_sql(string $sql, array $params = []) {
            $rows = $this->get_records_sql($sql, $params);
            return $rows ? reset($rows) : false;
        }
        public function start_delegated_transaction(): object {
            return new class {
                public function allow_commit(): void {
                }
            };
        }
        public function get_field_sql(string $sql, array $params = []) {
            // The two sums the monthly budget is worked out from.
            [$table, $time] = str_contains($sql, '{local_ignite_sol_msg}') ? ['local_ignite_sol_msg', 'timecreated'] : ['local_ignite_sol_work', 'timemodified'];
            $sum = 0;
            foreach ($this->tables[$table] ?? [] as $row) {
                $sum += $row->$time >= $params[0] ? (int)$row->costmicros : 0;
            }
            return $sum;
        }
    }

    abstract class context {
        public function __construct(public int $id, public int $instanceid, public int $contextlevel, public ?context $course = null) {
        }
        public function get_course_context(bool $strict = true) {
            return $this->contextlevel === CONTEXT_COURSE ? $this : $this->course;
        }
    }
    final class context_course extends context {
        public static function instance(int $courseid): self {
            return new self(1000 + $courseid, $courseid, CONTEXT_COURSE);
        }
    }
    final class context_system extends context {
        public static function instance(): self {
            return new self(1, 0, 10);
        }
    }
    final class context_module extends context {
        public static array $all = [];
        public static function instance(int $cmid, int $strictness = MUST_EXIST) {
            if (!isset(self::$all[$cmid]) && $strictness === MUST_EXIST) {
                throw new RuntimeException("No activity $cmid");
            }
            return self::$all[$cmid] ?? false;
        }
    }
    final class cm_info {
        public bool $visible = true;
        public bool $uservisible = true;
        public int $course = 11;
        public function __construct(public int $id, public string $modname, public int $instance, public string $name, public int $sectionnum = 1) {
        }
    }
    final class course_modinfo {
        public array $sections = [];
        public array $cms = [];
        public function get_cm(int $id): cm_info {
            return $this->cms[$id] ?? throw new RuntimeException("No activity $id");
        }
        public function get_cms(): array {
            return $this->cms;
        }
        public function get_section_info_all(): array {
            return [(object)['section' => 1, 'uservisible' => true]];
        }
    }
    final class moodle_url {
        public function __construct(public string $path, public array $params = [], public ?string $anchor = null) {
        }
        public function out(bool $escaped = true): string {
            return 'https://learn.example' . $this->path . ($this->params ? '?' . http_build_query($this->params) : '')
                . ($this->anchor === null ? '' : '#' . $this->anchor);
        }
    }
    final class core_user {
        public static function get_user($id) {
            global $DB;
            return $DB->get_record('user', ['id' => $id]);
        }
        public static function get_user_by_username(string $name) {
            global $DB;
            return $DB->get_record('user', ['username' => $name]);
        }
        public static function get_user_by_email(string $email) {
            global $DB;
            return $DB->get_record('user', ['email' => $email]);
        }
        public static function get_noreply_user(): stdClass {
            return (object)['id' => -10, 'username' => 'noreply'];
        }
    }
    final class cache {
        public static array $kept = [];
        public static function make(string $component, string $area): self {
            return new self();
        }
        public function get(string $key) {
            return self::$kept[$key] ?? false;
        }
        public function set(string $key, $value): bool {
            self::$kept[$key] = $value;
            return true;
        }
    }
    final class moodle_exception extends Exception {
    }
    final class invalid_parameter_exception extends Exception {
    }
    class stored_file {
    }
    final class fake_file extends stored_file {
        public function __construct(private string $name, private string $content) {
        }
        public function get_filename(): string {
            return $this->name;
        }
        public function get_filesize(): int {
            return strlen($this->content);
        }
        public function get_content(): string {
            return $this->content;
        }
    }
    final class fake_storage {
        public static array $areas = [];
        public function get_area_files(int $contextid, string $component, string $area, $itemid, string $sort = '', bool $dirs = true): array {
            return self::$areas["$component/$area/$itemid"] ?? [];
        }
        public function is_area_empty(int $contextid, string $component, string $area, $itemid): bool {
            return empty(self::$areas["$component/$area/$itemid"]);
        }
    }
    /** Stand-in for the assignment's feedback comments: it keeps what a marker would see. */
    final class fake_comments {
        public function is_enabled(): bool {
            return true;
        }
        public function save(stdClass $grade, stdClass $data): bool {
            global $DB;
            $DB->tables['assignfeedback_comments'][$grade->id] = (object)['id' => $grade->id, 'grade' => $grade->id,
                'commenttext' => $data->assignfeedbackcomments_editor['text'], 'commentformat' => $data->assignfeedbackcomments_editor['format']];
            return true;
        }
        public function text_for_gradebook(stdClass $grade): string {
            global $DB;
            return $DB->get_field('assignfeedback_comments', 'commenttext', ['grade' => $grade->id]);
        }
        public function format_for_gradebook(stdClass $grade): int {
            return FORMAT_HTML;
        }
    }
    /** Stand-in for Moodle's assignment: the calls Sol makes, with the rules Moodle applies to them. */
    final class assign {
        public function get_course_module(): stdClass {
            return (object)['id' => 482];
        }
        public static bool $locked = false;
        public static array $notified = [];
        public function __construct(private context_module $context, private cm_info $cm, private stdClass $course) {
        }
        public function get_context(): context_module {
            return $this->context;
        }
        public function get_instance(): stdClass {
            global $DB;
            return $DB->get_record('assign', ['id' => $this->cm->instance], '*', MUST_EXIST);
        }
        public function get_user_grade(int $userid, bool $create, int $attempt = -1) {
            global $DB;
            $where = ['assignment' => $this->cm->instance, 'userid' => $userid, 'attemptnumber' => max(0, $attempt)];
            $grade = $DB->get_record('assign_grades', $where);
            if (!$grade && $create) {
                // As Moodle does: a new row has no mark and no marker yet.
                $grade = clone $DB->put('assign_grades', $where + ['grade' => -1, 'grader' => -1]);
            }
            return $grade;
        }
        public function grading_disabled(int $userid): bool {
            return self::$locked;
        }
        public function get_feedback_plugin_by_type(string $type) {
            return $type === 'comments' ? new fake_comments() : null;
        }
        public function update_grade(stdClass $grade, bool $reopen = false): bool {
            global $DB;
            if ($grade->grade != -1 && ($grade->grade < 0 || $grade->grade > $this->get_instance()->grade)) {
                return false;
            }
            return $DB->update_record('assign_grades', $grade);
        }
        public function notify_grade_modified(stdClass $grade, bool $mailedoverride = false): void {
            self::$notified[] = [$grade->id, $mailedoverride];
        }
        public function revert_to_draft(int $userid): bool {
            global $DB;
            // As Moodle does: the student's latest work becomes a draft they can change.
            foreach ($DB->tables['assign_submission'] as $row) {
                if ((int)$row->assignment === $this->cm->instance && (int)$row->userid === $userid && $row->latest) {
                    $row->status = 'draft';
                }
            }
            return true;
        }
    }

    $DB = new fake_db();
    $USER = (object)['id' => 2, 'country' => ''];
    $config = [];
    $preferences = [];
    $sent = [];
    $staff = [2 => true, 6 => true]; // The administrator and a teacher.
    $traces = [];
    $marking = null; // A rubric or marking guide for the assignment, when a check sets one.

    function get_config(string $component, ?string $name = null) {
        global $config;
        return $config[$name] ?? false;
    }
    function set_config(string $name, $value, string $component): void {
        global $config;
        $config[$name] = $value;
    }
    /** As Moodle's: a missing string is an error, so a mistyped identifier fails the run. */
    function get_string(string $id, string $component, $a = null): string {
        global $string;
        if ($component === 'langconfig') {
            return '';
        }
        if (!isset($string[$id])) {
            throw new RuntimeException("Missing language string: $id");
        }
        return preg_replace_callback('/\{\$a(?:->(\w+))?\}/', static fn($match) =>
            (string)(isset($match[1]) ? $a->{$match[1]} : $a), $string[$id]);
    }
    function s($value): string {
        return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
    function fullname($user): string {
        return trim(($user->firstname ?? '') . ' ' . ($user->lastname ?? ''));
    }
    function format_string($text, $striplinks = true, $options = null): string {
        return strip_tags((string)$text);
    }
    function text_to_html(string $text, $smiley = null, bool $para = true, bool $newlines = true): string {
        return nl2br(s($text));
    }
    function get_admins(): array {
        global $DB;
        return [2 => $DB->get_record('user', ['id' => 2])];
    }
    function get_users_by_capability(context $context, string $capability): array {
        return [];
    }
    function message_send($message): int {
        global $sent;
        $sent[] = $message;
        return count($sent);
    }
    function mtrace(string $line): void {
        global $traces;
        $traces[] = $line;
    }
    function has_capability(string $capability, $context, $user = null): bool {
        global $USER, $staff;
        $id = is_object($user) ? (int)$user->id : (int)($user ?? $USER->id);
        return $capability === 'local/ignite_sol:use' || !empty($staff[$id]);
    }
    function require_capability(string $capability, $context): void {
        if (!has_capability($capability, $context)) {
            throw new RuntimeException("Not allowed: $capability");
        }
    }
    function isloggedin(): bool {
        return true;
    }
    function isguestuser(): bool {
        return false;
    }
    function cohort_is_member(int $cohort, int $userid): bool {
        return $cohort === 3 && $userid === 5;
    }
    function get_user_preferences(string $name, $default = null, $user = null) {
        global $preferences;
        return $preferences[$name] ?? $default;
    }
    function userdate(int $time, string $format = ''): string {
        return gmdate('j/m/y, H:i', $time);
    }
    function set_user_preference(string $name, $value, $user = null): void {
        global $preferences;
        $preferences[$name] = $value;
    }
    function raise_memory_limit($limit): void {
    }
    function get_course(int $id): stdClass {
        global $DB;
        return $DB->get_record('course', ['id' => $id], '*', MUST_EXIST);
    }
    function get_fast_modinfo($course): course_modinfo {
        global $modinfo;
        return $modinfo;
    }
    function get_section_name($course, $section): string {
        return 'Week 1';
    }
    function get_course_and_cm_from_instance($instance, string $modname): array {
        global $modinfo;
        foreach ($modinfo->cms as $cm) {
            if ($cm->modname === $modname && $cm->instance === (int)$instance) {
                return [get_course(11), $cm];
            }
        }
        throw new RuntimeException("No $modname $instance");
    }
    function get_coursemodule_from_instance(string $modname, $instance, $courseid = 0, $section = false, $strictness = IGNORE_MISSING) {
        return (object)['id' => get_course_and_cm_from_instance($instance, $modname)[1]->id];
    }
    function get_coursemodule_from_id(string $modname, $id, $courseid = 0, $section = false, $strictness = IGNORE_MISSING) {
        global $modinfo;
        $cm = $modinfo->cms[(int)$id] ?? null;
        return $cm ? (object)['id' => $cm->id, 'modname' => $cm->modname, 'instance' => $cm->instance, 'course' => 11] : false;
    }
    function get_file_storage(): fake_storage {
        return new fake_storage();
    }
    function get_grading_manager($context, string $component, string $area) {
        global $marking;
        if (!$marking) {
            throw new RuntimeException('No rubric in this stand-in');
        }
        return new class($marking) {
            public function __construct(private array $marking) {
            }
            public function get_active_method(): string {
                return $this->marking['method'];
            }
            public function get_controller(string $method) {
                return new class($this->marking['definition']) {
                    public function __construct(private stdClass $definition) {
                    }
                    public function get_definition(): stdClass {
                        return $this->definition;
                    }
                };
            }
        };
    }

    // The pretend site: one course, a task sheet with the assignment after it, a discussion forum and Announcements.
    const TASK = 'https://docs.google.com/document/d/1TaskSheetTaskSheetTaskSheet0001/edit?usp=sharing';
    const SHARED = 'https://docs.google.com/document/d/1SharedWorkSharedWorkSharedWork01/edit';
    const CLOSED = 'https://docs.google.com/presentation/d/1ClosedWorkClosedWorkClosedWork1/edit#slide=id.p';
    $DB->put('course', ['id' => 11, 'fullname' => 'Leadership, Teamwork & Conflict Resolution', 'summary' => '<p>Lead well.</p>']);
    $DB->put('cohort', ['id' => 3]);
    $DB->put('user', ['id' => 2, 'username' => 'admin', 'email' => 'admin@learn.example', 'deleted' => 0, 'suspended' => 0, 'country' => 'US']);
    $DB->put('user', ['id' => 5, 'username' => 'ayesha', 'firstname' => 'Ayesha', 'lastname' => 'Khan', 'email' => 'ayesha@learn.example', 'deleted' => 0, 'suspended' => 0, 'country' => 'PK']);
    $DB->put('user', ['id' => 6, 'username' => 'teacher', 'email' => 'teacher@learn.example', 'deleted' => 0, 'suspended' => 0, 'country' => 'US']);
    $DB->put('user', ['id' => 9, 'username' => 'lead', 'email' => 'lead@learn.example', 'deleted' => 0, 'suspended' => 0, 'country' => 'US']);
    $DB->put('url', ['id' => 1, 'intro' => '', 'externalurl' => TASK]);
    $DB->put('assign', ['id' => 16, 'intro' => '<p>Paste the link to your completed copy, or upload it as a file.</p>', 'activity' => '',
        'grade' => 100, 'teamsubmission' => 0, 'blindmarking' => 0, 'markingworkflow' => 0]);
    $DB->put('forum', ['id' => 14, 'type' => 'qanda', 'intro' => '<p>Who is a leader you admire, and why?</p>']);
    $DB->put('forum', ['id' => 13, 'type' => 'news', 'intro' => '']);
    $modinfo = new course_modinfo();
    $coursecontext = new context_course(50, 11, CONTEXT_COURSE);
    foreach ([[481, 'url', 1, 'Case Study 1: The Borrowed Hoodie'], [482, 'assign', 16, 'Submit Case Study 1'],
            [600, 'forum', 14, 'Week 1 discussion'], [601, 'forum', 13, 'Announcements']] as [$cmid, $modname, $instance, $name]) {
        $modinfo->cms[$cmid] = new cm_info($cmid, $modname, $instance, $name);
        $modinfo->sections[1][] = $cmid;
        context_module::$all[$cmid] = new context_module(7000 + $cmid, $cmid, CONTEXT_MODULE, $coursecontext);
    }
    $config = ['enabled' => 1, 'grading' => 1, 'moderation' => 1, 'courses' => '11', 'backendurl' => 'https://example.test/api/mentor',
        'secret' => 'test-only-mentor-secret-0123456789abcdef', 'safeguardinglead' => 'lead', 'pilotcohort' => 3, 'helpconfirmed' => 1,
        'monthlybudget' => 50, 'humanhelp' => 'mailto:help@learn.example'];

    use local_ignite_sol\{access, alerts, chat, client, docs, grading, help, limits, moderation, proof, reader, text, work};

    $failures = [];
    $checks = 0;
    function check(string $what, bool $passed): void {
        global $failures, $checks;
        $checks++;
        if (!$passed) {
            $failures[] = $what;
        }
    }
    /** What the Sol service would answer, and a note of what it was sent. */
    $asked = [];
    function service(array $answer, ?callable $during = null): void {
        client::$transport = static function (string $url, string $body, bool $post) use ($answer, $during): array {
            global $asked;
            $envelope = json_decode($body, true);
            $asked[] = json_decode($envelope['payload'], true) + ['_signed' => client::sign('test-only-mentor-secret-0123456789abcdef',
                $envelope['t'], $envelope['payload']) === $envelope['sig']];
            if ($during) {
                $during();
            }
            return [200, json_encode($answer + ['status' => 'ok', 'answer' => '', 'concern' => 'none', 'verdict' => '', 'model' => 'claude-opus-5-5',
                'usage' => ['input' => 1000, 'output' => 200], 'costMicros' => 8000])];
        };
    }
    /** Google, as far as Sol sees it: the task sheet and one student's file are shared, anything else is not. */
    docs::$transport = static function (string $url): array {
        if (str_contains($url, '1TaskSheet')) {
            return [200, 'text/plain; charset=utf-8', "\xEF\xBB\xBFThe Borrowed Hoodie\r\n\r\nMaya lent her hoodie to Sam. What should she say?"];
        }
        if (str_contains($url, '1SharedWork')) {
            return [200, 'text/plain', 'Maya should tell Sam how she feels and ask for the hoodie back by Friday, because a clear boundary is kind.'];
        }
        return [404, 'text/html', '<html>Sign in</html>'];
    };
    function office(array $parts): string {
        $path = tempnam(sys_get_temp_dir(), 'sol');
        $zip = new ZipArchive();
        $zip->open($path, ZipArchive::OVERWRITE);
        foreach ($parts as $name => $xml) {
            $zip->addFromString($name, $xml);
        }
        $zip->close();
        $bytes = file_get_contents($path);
        unlink($path);
        return $bytes;
    }
    function work_row(int $id): stdClass {
        global $DB;
        return $DB->get_record('local_ignite_sol_work', ['id' => $id], '*', MUST_EXIST);
    }
    function run_last(): stdClass {
        $task = array_pop(\core\task\manager::$queued);
        $task->execute();
        return work_row((int)$task->get_custom_data()->workid);
    }
    function reset_world(): void {
        global $sent, $asked, $DB, $USER, $config;
        unset($config['reviewnotice']);
        $sent = [];
        $asked = [];
        $USER = (object)['id' => 2, 'country' => ''];
        \core\task\manager::$queued = [];
        \core\notification::$added = [];
        assign::$notified = [];
        assign::$locked = false;
        fake_storage::$areas = [];
        foreach (['local_ignite_sol_work', 'local_ignite_sol_msg', 'assign_submission', 'assign_grades', 'assignfeedback_comments',
                'assignsubmission_onlinetext', 'comments', 'forum_posts', 'forum_discussions', 'local_ignite_comments'] as $table) {
            $DB->tables[$table] = [];
        }
    }
    function hand_in(array $files = [], string $typed = '', int $id = 900): \mod_assign\event\assessable_submitted {
        global $DB;
        $DB->tables['assign_submission'][$id] = (object)['id' => $id, 'assignment' => 16, 'userid' => 5, 'status' => 'submitted', 'latest' => 1,
            'attemptnumber' => 0, 'timemodified' => time() + count($DB->tables['local_ignite_sol_work'] ?? []) + random_int(1, 999999)];
        fake_storage::$areas["assignsubmission_file/submission_files/$id"] = $files;
        $DB->tables['assignsubmission_onlinetext'] = $typed === '' ? [] : [1 => (object)['id' => 1, 'submission' => $id, 'onlinetext' => $typed]];
        $event = new \mod_assign\event\assessable_submitted();
        $event->objectid = $id;
        $event->objecttable = 'assign_submission';
        $event->userid = 5;
        $event->contextinstanceid = 482;
        $event->context = context_module::$all[482];
        return $event;
    }
    function forum_event(string $table, int $id, int $by, int $cmid = 600): \core\event\base {
        $event = new \core\event\base();
        $event->objecttable = $table;
        $event->objectid = $id;
        $event->userid = $by;
        $event->contextinstanceid = $cmid;
        $event->context = context_module::$all[$cmid];
        return $event;
    }
    $feedback = ['strength' => 'You named how Maya feels.', 'improve' => 'Say what she could do <b>next</b>.', 'question' => 'What if Sam says no?'];
    $essay = office(['word/document.xml' => '<w:document><w:body><w:p><w:r><w:t>Maya should tell Sam how she feels.</w:t></w:r></w:p>'
        . '<w:p><w:r><w:t>She can ask for the hoodie back by Friday &amp; say why it matters.</w:t></w:r></w:p></w:body></w:document>']);

    if (in_array('--preview', $argv, true)) {
        $words = [];
        foreach (\local_ignite_sol\panel::TEXT as $key) {
            $words[$key] = get_string('ui_' . $key, 'local_ignite_sol', \local_ignite_sol\task\cleanup::days());
        }
        echo json_encode(['languages' => chat::LANGUAGES, 'limits' => array_intersect_key(client::LIMITS, array_flip(['message', 'selection', 'draft'])),
            'directory' => help::DIRECTORY, 'help' => help::for_country(help::DEFAULT, 'PK'), 'text' => $words],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), "\n";
        exit(0);
    }

    // 1. The signature both sides must agree on (the same vector is in tests/sol/mentor.test.ts).
    check('signature matches the shared vector', client::sign('test-only-mentor-secret-0123456789abcdef', 1766260000,
        '{"mode":"ask","message":"What is a boundary?"}') === '1f8d94f1cd284cca0d579b08ab46a76b637c1c8fa044a5084992fda5e348eec4');
    $envelope = json_decode(client::envelope(['mode' => 'ask', 'message' => 'سلام / hi'], 'k', 5), true);
    check('envelope carries the payload as text, unescaped', $envelope['payload'] === '{"mode":"ask","message":"سلام / hi"}' && $envelope['t'] === 5);

    // 2. The service's answers are read strictly.
    $good = ['status' => 'ok', 'answer' => ' Hi ', 'concern' => 'none', 'model' => 'm', 'usage' => ['input' => 3, 'cacheRead' => 4, 'output' => 2], 'costMicros' => 9];
    $reply = client::reply(json_encode($good));
    check('a good answer is read', $reply['answer'] === 'Hi' && $reply['inputtokens'] === 7 && $reply['costmicros'] === 9 && $reply['verdict'] === '');
    $bad = static function (array $change) use ($good): bool {
        try {
            client::reply(json_encode($change + $good));
            return false;
        } catch (RuntimeException $error) {
            return true;
        }
    };
    check('an unknown concern is refused', $bad(['concern' => 'high']));
    check('an unknown verdict is refused', $bad(['verdict' => 'pass']));
    check('an empty answer is refused', $bad(['answer' => '  ']));
    check('feedback with a part missing is refused', $bad(['feedback' => ['strength' => 'a', 'improve' => '', 'question' => 'c']]));
    check('work handed to a person may come without feedback', client::reply(json_encode(['verdict' => 'person', 'answer' => '',
        'feedback' => ['strength' => '', 'improve' => '', 'question' => '']] + $good))['verdict'] === 'person');
    check('text that is not JSON is refused', (static function (): bool {
        try {
            client::reply('<html>');
            return false;
        } catch (RuntimeException $error) {
            return true;
        }
    })());

    // 3. Text helpers.
    check('length is counted as JavaScript counts it', text::units('a😀') === 3);
    check('a cut never splits a character', text::clip('ab😀cd', 3) === 'ab');
    check('lesson HTML becomes readable text', text::plain('<h2>Hi</h2><p>One&nbsp;two</p><script>x()</script><ul><li>a</li><li>b</li></ul>') === "Hi\nOne two\na\nb");
    check('a long lesson says that it goes on', str_ends_with(text::lesson(str_repeat('word ', 100), 120), '[The lesson continues beyond this point.]'));

    // 4. Local help.
    $parsed = help::parse(help::DEFAULT);
    check('the starter help list has no mistakes', !$parsed['errors'] && isset($parsed['countries']['PK'], $parsed['countries']['IN'], $parsed['countries']['NG']));
    check('no 988 outside the United States', !str_contains(json_encode(array_diff_key($parsed['countries'], ['US' => 1])), '988'));
    check('a student elsewhere gets no numbers, only the general advice', help::for_country(help::DEFAULT, 'ZZ') === []);
    check('the help text for a notice names the local service', str_contains(help::words('PK'), '1099') && str_contains(help::words('PK'), help::DIRECTORY));
    $config['helpconfirmed'] = 0;
    check('numbers are held back until an adult has checked the list', !str_contains(help::words('PK'), '1099') && str_contains(help::words('PK'), 'adult you trust'));
    $config['helpconfirmed'] = 1;

    // 5. Budget arithmetic.
    check('budget states', limits::state(39, 50) === 'ok' && limits::state(40, 50) === 'warn' && limits::state(50, 50) === 'over' && limits::state(999, 0) === 'ok');
    check('the month starts in UTC', limits::month_start(gmmktime(23, 59, 59, 12, 31, 2026)) === gmmktime(0, 0, 0, 12, 1, 2026));

    // 6. Readiness: the chat needs the pilot group and the help list; checking work does not.
    $config['pilotcohort'] = 0;
    check('without a pilot group the chat is not ready', in_array('cohort', access::missing(), true));
    check('checking work does not wait for a pilot group', access::missing(false) === []);
    $config['pilotcohort'] = 3;
    (new ReflectionProperty(access::class, 'missing'))->setValue(null, []);
    check('everything in place', access::missing() === [] && work::enabled('grading', 11) && !work::enabled('grading', 12));
    $CFG->forum_enabletimedposts = 0;
    (new ReflectionProperty(access::class, 'missing'))->setValue(null, []);
    check('forum checks need the forum\'s timed posts setting', in_array('timedposts', access::missing(false), true) && !work::enabled('moderation', 11));
    $CFG->forum_enabletimedposts = 1;
    (new ReflectionProperty(access::class, 'missing'))->setValue(null, []);

    // 7. Google links.
    $links = docs::links('See ' . TASK . ' and https://docs.google.com/presentation/d/1ClosedWorkClosedWorkClosedWork1/edit and again ' . TASK
        . ' https://drive.google.com/file/d/1FileFileFileFileFileFileFile001/view https://drive.google.com/open?id=1OpenOpenOpenOpenOpenOpenOpen01'
        . ' https://docs.google.com/document/u/0/d/1UserUserUserUserUserUserUser001/edit https://evil.example/document/d/1TaskSheetTaskSheetTaskSheet0001');
    check('Google links are found once each, and only Google ones', array_column($links, 'kind') === ['document', 'presentation', 'file', 'document', 'file']
        && $links[0]['id'] === '1TaskSheetTaskSheetTaskSheet0001');
    check('only addresses built from the file ID are fetched', docs::address('document', 'abc') === 'https://docs.google.com/document/d/abc/export?format=txt'
        && docs::address('file', 'abc') === 'https://drive.google.com/uc?export=download&id=abc');
    check('a shared document is read without its byte-order mark', docs::open($links[0]) === ['state' => 'text', 'text' => "The Borrowed Hoodie\n\nMaya lent her hoodie to Sam. What should she say?"]);
    check('a sign-in page is not mistaken for the work', docs::open($links[1]) === ['state' => 'closed']);
    check('a lesson file is kept for later questions', str_starts_with(docs::lesson(TASK), 'The Borrowed Hoodie') && count(cache::$kept) === 1);

    // 8. Reading what was handed in.
    $slides = office(['ppt/slides/slide10.xml' => '<p:sld><a:p><a:r><a:t>Last</a:t></a:r></a:p></p:sld>',
        'ppt/slides/slide2.xml' => '<p:sld><a:p><a:r><a:t>Second</a:t></a:r></a:p></p:sld>', 'ppt/slides/slide1.xml' => '<p:sld><a:p><a:r><a:t>First</a:t></a:r></a:p></p:sld>']);
    check('Word text is read with its paragraphs', reader::office($essay, 'docx') === "Maya should tell Sam how she feels.\nShe can ask for the hoodie back by Friday & say why it matters.");
    check('slides are read in order', preg_replace('/\s+/', ' ', reader::office($slides, 'pptx')) === 'Slide 1 First Slide 2 Second Slide 10 Last');
    check('a file that is not a document is not read', reader::office('not a zip', 'docx') === null);
    $canvas = imagecreatetruecolor(3000, 2000);
    ob_start();
    imagepng($canvas);
    $photo = (string)ob_get_clean();
    $small = getimagesizefromstring((string)reader::image($photo));
    check('a photo is made small enough to send', $small[0] === 1568 && $small[1] === 1045 && $small[2] === IMAGETYPE_JPEG);
    $file = static fn(string $name, string $bytes): array => ['name' => $name, 'size' => strlen($bytes), 'read' => static fn(): string => $bytes];
    $gathered = reader::gather(['Here is my work'], [$file('Ayesha Khan essay.docx', $essay), $file('photo.png', $photo), $file('movie.mp4', 'x'), $file('notes.pdf', '%PDF-1.4 x')]);
    check('files are named by number, never by their own name', str_contains($gathered['text'], '[File 1]') && !str_contains($gathered['text'], 'Ayesha'));
    check('pictures and PDFs go as attachments, other files are counted', array_column($gathered['files'], 'mediaType') === ['image/jpeg', 'application/pdf']
        && $gathered['unread'] === 1 && $gathered['substance']);
    $linkonly = reader::gather([CLOSED], []);
    check('a link that is not shared is not work', !$linkonly['substance'] && $linkonly['closed'] === 1);
    $linked = reader::gather([SHARED], []);
    check('a shared link is opened and read', $linked['substance'] && str_contains($linked['text'], '[Linked Google file]') && str_contains($linked['text'], 'clear boundary'));

    // 9. What a student reads in the assignment.
    $html = grading::html('revise', $feedback, 'mailto:help@learn.example', true);
    check('feedback says it is from an AI and offers a person', str_contains($html, 'Ignite&#039;s AI helper') && str_contains($html, 'can make mistakes')
        && str_contains($html, 'href="mailto:help@learn.example"'));
    check('Sol\'s words are escaped', str_contains($html, '&lt;b&gt;next&lt;/b&gt;') && !str_contains($html, '<b>next</b>'));
    check('a second try says that a person will look', str_contains($html, 'second try') && !str_contains(grading::html('complete', $feedback, 'x', false), 'second try'));

    // 10. Handed-in work: complete.
    reset_world();
    work::submitted(hand_in([new fake_file('Ayesha Khan case study.docx', $essay)]));
    check('handing in queues one check', count(\core\task\manager::$queued) === 1 && count($DB->tables['local_ignite_sol_work']) === 1);
    service(['verdict' => 'complete', 'feedback' => $feedback]);
    $row = run_last();
    $grade = $DB->get_record('assign_grades', ['userid' => 5]);
    check('complete work gets full marks', $grade && (float)$grade->grade === 100.0 && (int)$grade->grader === 2);
    check('the feedback is saved where students read it', str_contains((string)$DB->get_field('assignfeedback_comments', 'commenttext', ['grade' => $grade->id]), 'Result: Complete'));
    check('Moodle is asked to tell the student about the mark', assign::$notified === [[$grade->id, true]] && $sent === []);
    check('the queue records the result and its cost', $row->state === 'done' && $row->verdict === 'complete' && (int)$row->checks === 1 && (int)$row->costmicros === 8000
        && $row->model === 'claude-opus-5-5');
    $payload = $asked[0];
    check('the request is signed', $payload['_signed'] === true && $payload['mode'] === 'grade');
    check('Sol gets the work, the task sheet and the instructions', str_contains($payload['work'], 'Maya should tell Sam') && str_contains($payload['place']['content'], 'Task sheet: Case Study 1')
        && str_contains($payload['place']['content'], 'Paste the link') && $payload['place']['activity'] === 'Submit Case Study 1');
    check('no name, account or file name leaves Moodle', !preg_match('/ayesha|Ayesha Khan|learn\.example|"userid"|courseid|cmid/', json_encode($payload)));
    work::submitted(hand_in([new fake_file('again.docx', $essay)]));
    check('work marked complete is not marked again', \core\task\manager::$queued === []);
    check('Sol is not told a level that the profile does not give', $payload['place']['rubric'] === '');
    // The student's grade level decides which parts of a sheet are theirs. The school's name stays in Moodle.
    $profile = static function (string $grade, string $school) use ($DB): string {
        $DB->tables['user_info_field'] = [7 => (object)['id' => 7, 'shortname' => 'grade'], 8 => (object)['id' => 8, 'shortname' => 'school']];
        $DB->tables['user_info_data'] = [1 => (object)['id' => 1, 'fieldid' => 7, 'userid' => 5, 'data' => $grade],
            2 => (object)['id' => 2, 'fieldid' => 8, 'userid' => 5, 'data' => $school]];
        return grading::level(5);
    };
    check('a student in grade 4 is not asked for the older grades\' part', str_starts_with($profile('4th Grade', 'Hilltop'), 'Parts marked for older grades')
        && str_contains($profile('Kindergarten', 'Hilltop'), 'are not expected'));
    check('a low grade is not named, because it may be a wrong pick and good work would then look copied', !preg_match('/in grade|kindergarten|Who handed/i',
        $profile('1st Grade', 'Hilltop') . $profile('5th Grade', 'Hilltop') . $profile('Kindergarten', 'Hilltop')));
    check('a student in grade 6 to 8 has to do their own part', str_contains($profile('6th Grade', 'Hilltop'), 'is a main part') && !str_contains($profile('8th Grade', 'Hilltop'), 'past grade 8'));
    check('older students have to do it too', !array_filter(['9th Grade', '12th Grade', 'College Junior', 'College 5th Year or Later', 'Master\'s Student', 'PhD Student',
            'Trade or Vocational School', 'Adult (not in school)'],
        static fn($grade) => !str_contains($profile($grade, 'Hilltop'), 'past grade 8')));
    check('"Other" at a university is a university student', str_contains($profile('Other', 'Hilltop State University'), 'a university student'));
    check('someone not in school may be any age, so Sol is told nothing', $profile('Gap Year or Not in School', 'None') === '');
    check('"Other" anywhere else says nothing', $profile('Other', 'Punjab Group of Colleges') === '' && $profile('', '') === '');
    reset_world();
    $profile('Other', 'Hilltop State University');
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    service(['verdict' => 'complete', 'feedback' => $feedback]);
    run_last();
    check('Sol gets the level and never the school', str_contains($asked[0]['place']['rubric'], 'a university student') && !str_contains(json_encode($asked[0]), 'Hilltop'));
    $DB->tables['user_info_field'] = $DB->tables['user_info_data'] = [];

    // 11. Handed-in work: revise, then a second try.
    reset_world();
    work::submitted(hand_in([], '<p>' . SHARED . '</p>'));
    service(['verdict' => 'revise', 'feedback' => $feedback]);
    $row = run_last();
    $grade = $DB->get_record('assign_grades', ['userid' => 5]);
    check('work to revise gets feedback and no mark', (float)$grade->grade === -1.0 && str_contains($DB->get_field('assignfeedback_comments', 'commenttext', ['grade' => $grade->id]), 'Result: Revise'));
    check('the student is told there is one more step, once', count($sent) === 1 && $sent[0]->name === 'feedback' && (int)$sent[0]->userto->id === 5
        && str_contains($sent[0]->contexturl, '/mod/assign/view.php?id=482') && assign::$notified === []);
    check('the first revise is settled without a person', $row->state === 'done' && $row->verdict === 'revise' && (int)$row->checks === 1);
    work::submitted(hand_in([], '<p>' . SHARED . ' fixed</p>'));
    check('handing in again sends it back to Sol', work_row((int)$row->id)->state === 'queued' && count(\core\task\manager::$queued) === 1);
    $row = run_last();
    check('a second revise goes to a person', $row->state === 'review' && $row->note === 'second' && (int)$row->checks === 2
        && str_contains($DB->get_field('assignfeedback_comments', 'commenttext', ['grade' => $grade->id]), 'second try'));
    check('staff are told', count(array_filter($sent, static fn($message) => $message->name === 'review' && str_contains($message->contexturl, 'queue.php')
        && str_contains($message->fullmessage, 'Waiting under Needs a Person: 1.'))) === 1);
    alerts::review((int)$row->id, 'assign', 11, 'second');
    alerts::review((int)$row->id, 'assign', 11, 'second', time() + 1801);
    check('staff get at most one such notice every half hour', count(array_filter($sent, static fn($message) => $message->name === 'review')) === 2);
    work::again($row);
    service(['verdict' => 'complete', 'feedback' => $feedback]);
    $row = run_last();
    check('a later complete gives the mark', $row->verdict === 'complete' && (float)$DB->get_field('assign_grades', 'grade', ['userid' => 5]) === 100.0);

    // 11b. A student who wants a person instead of Sol.
    reset_world();
    work::submitted(hand_in([], '<p>' . SHARED . '</p>'));
    service(['verdict' => 'revise', 'feedback' => $feedback]);
    check('nobody can ask for a person before Sol has checked the work', !work::ask($DB->get_record('local_ignite_sol_work', ['kind' => 'assign'])));
    $row = run_last();
    $told = static fn(): string => (string)$DB->get_field('assignfeedback_comments', 'commenttext', ['grade' => $DB->get_record('assign_grades', ['userid' => 5])->id]);
    check('work to revise has a button to ask for a person', str_contains($told(), $string['ask']) && str_contains($told(), '/local/ignite_sol/person.php?id=482'));
    check('and says under it what to expect from a person', str_contains($told(), '</a><br>' . $string['ask_expect'] . '</p>')
        && !str_contains(grading::html('complete', $feedback, 'x', false, 'y'), $string['ask_expect']));
    $sent = [];
    unset($config['reviewnotice']);
    check('pressing it hands the work to staff, who are told why', work::ask($row) && work_row((int)$row->id)->state === 'review' && work_row((int)$row->id)->note === 'asked'
        && work_row((int)$row->id)->feedback === $row->feedback && count($sent) === 1 && $sent[0]->name === 'review' && str_contains($sent[0]->fullmessage, $string['note_asked']));
    check('once is enough', !work::ask(work_row((int)$row->id)) && count($sent) === 1);
    \core\task\manager::$queued = [];
    work::submitted(hand_in([], '<p>' . SHARED . ' fixed</p>'));
    check('what the student hands in next goes to the person and not to Sol', work_row((int)$row->id)->state === 'review' && \core\task\manager::$queued === []);
    $USER = (object)['id' => 6, 'country' => 'US'];
    work::decide(work_row((int)$row->id), false);
    check('staff clear it as they do the rest', work_row((int)$row->id)->state === 'done' && !work::askable(work_row((int)$row->id)));
    $USER = (object)['id' => 2, 'country' => ''];
    work::submitted(hand_in([], '<p>' . SHARED . ' fixed again</p>'));
    check('and later work still goes to a person', work_row((int)$row->id)->state === 'review' && (int)work_row((int)$row->id)->decidedby === 0 && \core\task\manager::$queued === []);
    // A teacher grades it in Moodle: it is off the list without another click.
    $grades = $DB->tables['assign_grades'];
    $DB->tables['assign_grades'] = [77 => (object)['id' => 77, 'assignment' => 16, 'userid' => 5, 'attemptnumber' => 0]];
    $event = new \mod_assign\event\submission_graded();
    $event->objectid = 77;
    $USER = (object)['id' => 6, 'country' => 'US'];
    $before = work_row((int)$row->id);
    work::graded($event);
    check('work a teacher has graded leaves the list', work_row((int)$row->id)->state === 'done' && (int)work_row((int)$row->id)->decidedby === 6);
    foreach (['note' => 'ai', 'concern' => 'support', 'state' => 'queued'] as $field => $value) {
        $DB->tables['local_ignite_sol_work'][$row->id] = (object)([$field => $value] + (array)$before);
        work::graded($event);
        check("a grade does not settle work with the $field $value", (int)work_row((int)$row->id)->decidedby === 0 && work_row((int)$row->id)->$field === $value);
    }
    $DB->tables['local_ignite_sol_work'][$row->id] = $before;
    $DB->tables['assign_grades'] = $grades;
    $USER = (object)['id' => 2, 'country' => ''];
    work::again(work_row((int)$row->id));
    service(['verdict' => 'complete', 'feedback' => $feedback]);
    $row = run_last();
    check('unless staff send it back to Sol', $row->state === 'done' && $row->verdict === 'complete');
    check('complete work has no such button, only where to find a person', !str_contains($told(), 'person.php') && str_contains($told(), $string['ui_person']) && !work::askable($row));

    // 12. Handed-in work: the cases where Sol must not decide.
    reset_world();
    $DB->put('assign_grades', ['assignment' => 16, 'userid' => 5, 'attemptnumber' => 0, 'grade' => 55, 'grader' => 6]);
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    $row = run_last();
    check('a mark that is already there stands', $row->state === 'done' && $row->note === 'marked' && $asked === [] && (float)$DB->get_field('assign_grades', 'grade', ['userid' => 5]) === 55.0);

    reset_world();
    $mark = static fn(): float => (float)$DB->get_field('assign_grades', 'grade', ['userid' => 5]);
    $comment = static fn(): string => (string)reset($DB->tables['assignfeedback_comments'])->commenttext;
    work::submitted(hand_in([], '<p>' . CLOSED . '</p>'));
    $row = run_last();
    check('a link that does not open is tried again before anyone gets a 0', $row->state === 'queued' && (int)$row->attempts === 1 && $DB->tables['assign_grades'] === [] && $sent === []);
    $row = run_last();
    check('a link that is not shared gets a 0 and how-to-share feedback without the AI', $asked === [] && $row->state === 'done' && $row->verdict === 'revise' && $row->note === 'closed'
        && (int)$row->checks === 0 && $mark() === 0.0 && str_contains($comment(), 'Your mark is 0 for now') && str_contains($comment(), 'Anyone with the link') && $sent[0]->name === 'feedback');
    // The student fixes it: the 0 makes way for Sol's result.
    work::submitted(hand_in([], '<p>' . SHARED . '</p>'));
    service(['verdict' => 'revise', 'feedback' => $feedback]);
    $row = run_last();
    check('the 0 goes when the work can be read, also when it still needs a fix', $row->verdict === 'revise' && $row->note === '' && (int)$row->checks === 1 && $mark() === -1.0
        && !str_contains($comment(), 'Your mark is 0'));

    reset_world();
    work::submitted(hand_in([], '<p>https://learn.example/mod/assign/view.php?id=482</p>'));
    $row = run_last();
    check('a link to the assignment page gets a 0 and is told to hand in the document', $asked === [] && $row->state === 'done' && $row->note === 'unreadable' && $mark() === 0.0
        && str_contains($comment(), 'not to the assignment page') && count($sent) === 1 && $sent[0]->name === 'feedback');
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    $DB->set_field('local_ignite_sol_work', 'note', '', ['id' => $row->id]);
    service(['verdict' => 'complete', 'feedback' => $feedback]);
    check('good work then gets full marks, even when the queue has forgotten why', run_last()->verdict === 'complete' && $mark() === 100.0);

    // A person gave the 0 for a link to nowhere. New work is still checked.
    reset_world();
    $DB->put('assign_grades', ['assignment' => 16, 'userid' => 5, 'attemptnumber' => 0, 'grade' => 0, 'grader' => 6]);
    $DB->put('local_ignite_sol_work', ['kind' => 'assign', 'itemid' => 900, 'userid' => 5, 'courseid' => 11, 'cmid' => 482, 'state' => 'done', 'verdict' => '', 'note' => 'unreadable',
        'feedback' => null, 'concern' => 'none', 'attempts' => 1, 'checks' => 0, 'decidedby' => 6, 'inputtokens' => 0, 'outputtokens' => 0, 'costmicros' => 0, 'timemodified' => 1]);
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    service(['verdict' => 'complete', 'feedback' => $feedback]);
    check('a person\'s 0 for unreadable work makes way for new work', run_last()->verdict === 'complete' && $mark() === 100.0);
    reset_world();
    $DB->put('assign_grades', ['assignment' => 16, 'userid' => 5, 'attemptnumber' => 0, 'grade' => 0, 'grader' => 6]);
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    check('any other 0 a person gave stands', run_last()->note === 'marked' && $mark() === 0.0 && $asked === []);

    reset_world();
    work::submitted(hand_in([], '<p>sam should give it back</p>'));
    service(['verdict' => 'revise', 'feedback' => $feedback]);
    $row = run_last();
    check('a one-line answer is checked by Sol, not sent to a person', count($asked) === 1 && $row->state === 'done' && $row->verdict === 'revise');

    reset_world();
    work::submitted(hand_in([], '<p>my work is here https://www.canva.com/design/abc</p>'));
    service(['verdict' => 'person', 'feedback' => ['strength' => '', 'improve' => '', 'question' => '']]);
    $row = run_last();
    check('a note beside a link Sol cannot open is read, and gets a 0', count($asked) === 1 && $row->state === 'done' && $row->note === 'unreadable' && $mark() === 0.0);

    reset_world();
    work::submitted(hand_in([], '<p>i am not safe at home https://www.canva.com/design/abc</p>'));
    service(['verdict' => 'person', 'concern' => 'urgent', 'feedback' => ['strength' => '', 'improve' => '', 'question' => '']]);
    $row = run_last();
    check('worrying words beside such a link go to the safeguarding lead, with no 0', $row->state === 'review' && $row->note === 'concern' && $DB->tables['assign_grades'] === []
        && $sent[0]->name === 'safeguarding');

    reset_world();
    work::submitted(hand_in([new fake_file('work.zip', 'PK')]));
    $row = run_last();
    check('a file Sol cannot read gets a 0', $asked === [] && $row->state === 'done' && $row->note === 'unreadable' && $mark() === 0.0);

    // Work that only Sol's own limits keep out is not the student's mistake.
    foreach (['ledger.xlsx' => 'PK', 'long.pdf' => str_repeat('x', reader::FILE_CHARS)] as $name => $content) {
        reset_world();
        work::submitted(hand_in([new fake_file($name, $content)]));
        $row = run_last();
        check("$name goes to a person, with no 0", $row->state === 'review' && $row->note === 'unreadable' && $DB->tables['assign_grades'] === []);
    }
    // Where Moodle can turn a file into pages, Sol reads those.
    \core_files\converter::$kinds = ['doc', 'docx', 'xlsx', 'heic'];
    foreach (['ledger.xlsx' => 'PK', 'old.doc' => 'D0CF', 'photo.HEIC' => 'ftyp', 'pictures only.docx' => office(['word/document.xml' => '<w:document><w:p></w:p></w:document>'])] as $name => $content) {
        reset_world();
        work::submitted(hand_in([new fake_file($name, $content)]));
        service(['verdict' => 'complete', 'feedback' => $feedback]);
        $row = run_last();
        check("$name is read as pages", $row->verdict === 'complete' && $mark() === 100.0 && count($asked) === 1);
    }
    reset_world();
    work::submitted(hand_in([new fake_file('old.doc', 'broken')]));
    check('a file that cannot be turned into pages still gets a 0', run_last()->note === 'unreadable' && $asked === [] && $mark() === 0.0);
    $pages = reader::gather([], [$file('old.doc', 'x') + ['pdf' => static fn(): string => '%PDF-1.7 made'], $file('big.xlsx', 'x') + ['pdf' => static fn(): string => str_repeat('x', reader::FILE_CHARS)]]);
    check('pages are attached as a PDF, and pages too large for Sol are not the student\'s mistake', $pages['files'] === [['mediaType' => 'application/pdf', 'data' => base64_encode('%PDF-1.7 made')]]
        && str_contains($pages['text'], '[File 1 is attached as pages.]') && $pages['unread'] === 1 && $pages['ours'] === 1);
    \core_files\converter::$kinds = [];
    check('assignments that ask for a recording are known', !array_filter(['You may upload an audio recording, video recording, or written transcript', 'Submit a short video or photos showing:',
        'Upload your video or audio presentation', 'Short educational video (2–4 minutes)'], static fn($task) => !grading::recording($task))
        && !array_filter(['New video game ($40)', 'Submit a video game review', 'because a video said it was "the next big thing"', 'showing everyone a video on his phone', 'Record each participant\'s recall score'],
        static fn($task) => grading::recording($task)));

    reset_world();
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    service(['verdict' => 'revise', 'feedback' => $feedback, 'concern' => 'urgent']);
    $row = run_last();
    check('worrying work goes to the safeguarding lead, and nothing is published', $row->state === 'review' && $row->note === 'concern' && $row->concern === 'urgent'
        && $DB->tables['assign_grades'] === [] && (int)$sent[0]->userto->id === 9 && $sent[0]->name === 'safeguarding'
        && !array_filter($sent, static fn($message) => (int)$message->userto->id === 5));
    check('the alert names the student, quotes the work and links to it', str_contains($sent[0]->fullmessage, 'Ayesha Khan handed in or posted this in "')
        && str_contains($sent[0]->fullmessage, 'Maya should tell Sam how she feels.') && str_contains($sent[0]->fullmessage, 'queue.php?id=' . $row->id)
        && str_contains($sent[0]->contexturl, 'queue.php?id=' . $row->id));

    reset_world();
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    service(['status' => 'refused']);
    check('a refusal goes to a person', run_last()->note === 'refused');
    work::submitted(hand_in([new fake_file('a.docx', $essay)], '', 901));
    service(['verdict' => 'person', 'feedback' => ['strength' => '', 'improve' => '', 'question' => '']]);
    check('work Sol is unsure about goes to a person', run_last()->note === 'unsure');

    reset_world();
    assign::$locked = true;
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    check('a locked mark is left alone', run_last()->note === 'locked' && $asked === []);

    reset_world();
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    service(['verdict' => 'complete', 'feedback' => $feedback], static function () use ($DB): void {
        $DB->tables['assign_submission'][900]->timemodified++;
    });
    $row = run_last();
    check('work changed while Sol was reading is checked again', $row->state === 'queued' && (int)$row->attempts === 0 && (int)$row->costmicros === 8000
        && $DB->tables['assign_grades'] === [] && count(\core\task\manager::$queued) === 1);

    // 13. When the service is away, or the money is spent.
    reset_world();
    $traces = [];
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    client::$transport = static fn(): array => [503, ''];
    $before = time();
    $row = run_last();
    $retry = end(\core\task\manager::$queued);
    check('a failed check waits a minute and tries again', $row->state === 'queued' && (int)$row->attempts === 1 && $retry->nextrun >= $before + 60 && $retry->nextrun <= time() + 60);
    run_last();
    run_last();
    check('the waits grow', end(\core\task\manager::$queued)->nextrun >= $before + 900);
    $row = run_last();
    check('after four tries a person is asked', $row->state === 'review' && $row->note === 'service' && \core\task\manager::$queued === []);
    check('the log names the kind of failure only', count($traces) === 4 && !str_contains(implode($traces), 'Maya'));

    reset_world();
    $DB->put('local_ignite_sol_msg', ['costmicros' => 30000000, 'timecreated' => time()]);
    $DB->put('local_ignite_sol_work', ['kind' => 'forum', 'itemid' => 1, 'state' => 'done', 'costmicros' => 20000000, 'timemodified' => time()]);
    check('chat and checking count toward one budget', limits::spent() === 50000000);
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    service(['verdict' => 'complete', 'feedback' => $feedback]);
    check('over budget, work waits for a person', run_last()->note === 'budget' && $asked === []);

    reset_world();
    $config['grading'] = 0;
    work::submitted(hand_in([new fake_file('a.docx', $essay)]));
    check('with checking switched off nothing is queued', \core\task\manager::$queued === [] && $DB->tables['local_ignite_sol_work'] === []);
    $config['grading'] = 1;

    // 13b. Proof of AI: a person sees it and decides, and the student hears nothing before that.
    $asa = office(['word/document.xml' => '<w:document><w:body><w:p><w:r><w:t>Maya should tell Sam how she feels.</w:t></w:r></w:p>'
        . '<w:p><w:r><w:t>Review the answers and add any details from Maya’s card if your teacher provided it separately.</w:t></w:r></w:p></w:body></w:document>',
        'docProps/core.xml' => '<cp:coreProperties><dc:description>generated by python-docx</dc:description></cp:coreProperties>']);
    $left = "Review the answers and add any details from Maya's card if your teacher provided it separately.";
    $popup = \local_ignite_welcome\welcome::STOP;
    $tostudent = static fn(): array => array_filter($sent, static fn($message) => (int)$message->userto->id === 5);
    check('only sentences that are really in the work count', proof::quotes([$left, 'Here is the completed answer.', 'ok'], "Hi.\n Review the answers and add any  details from Maya’s card if your teacher provided it separately", false, '')
        === [['text' => $left, 'seen' => true]]);
    check('our own words are never proof', proof::quotes(['These are suggested answers.'], 'These are suggested answers.', false, 'Note: these are suggested answers!') === []);
    check('a sentence from a page or a picture is shown with a warning', proof::quotes(['Here is the completed answer.'], '[File 1 is attached as pages.]', true, '') === [['text' => 'Here is the completed answer.', 'seen' => false]]
        && str_contains(proof::html(['quotes' => [['text' => 'x', 'seen' => false]], 'weeks' => [], 'code' => false]), 'Please find it in the file'));
    check('half a word is not a match', proof::quotes(['answers and add'], 'Her answers and additions were long', false, '') === []);

    reset_world();
    $preferences = [];
    work::submitted(hand_in([new fake_file('a.docx', $asa)]));
    service(['verdict' => 'complete', 'feedback' => $feedback, 'signs' => [$left, 'Would you like me to shorten it?']]);
    $row = run_last();
    $kept = proof::kept($row->feedback);
    check('work with a chatbot\'s words in it waits for a person, with no mark', $row->state === 'review' && $row->note === 'ai' && $row->verdict === '' && $DB->tables['assign_grades'] === []
        && $kept === ['quotes' => [['text' => $left, 'seen' => true]], 'weeks' => [], 'code' => true]);
    check('the student is told nothing, and staff are told why', $tostudent() === [] && $preferences === [] && count($sent) === 1 && $sent[0]->name === 'review'
        && str_contains($sent[0]->fullmessage, 'because there is proof that AI was used'));
    $shown = proof::html(proof::kept(json_encode(['quotes' => [['text' => 'Hi <b>you</b>', 'seen' => true]], 'code' => true])));
    check('staff see the sentence, escaped, and the clue', str_contains($shown, 'Hi &lt;b&gt;you&lt;/b&gt;') && str_contains($shown, 'proves nothing by itself') && !str_contains($shown, 'Please find it'));
    $USER = (object)['id' => 5, 'country' => ''];
    $refused = false;
    try {
        proof::send_back($row);
    } catch (RuntimeException $error) {
        $refused = true;
    }
    check('someone who may not mark cannot send work back', $refused && work_row((int)$row->id)->state === 'review' && $preferences === []);
    $USER = (object)['id' => 2, 'country' => ''];
    check('Send Back gives the note, no mark and no notice', proof::send_back($row) && $mark() === -1.0 && str_contains($comment(), 'Please do Case Study 1 again in your own words.')
        && str_contains($comment(), s($left)) && str_contains($comment(), 'mailto:help@learn.example') && count($sent) === 1);
    check('and the pop-up on Home', str_starts_with($preferences[$popup], 'Hi Ayesha, we read your work for Case Study 1, and parts of it came from an AI chatbot.')
        && str_ends_with($preferences[$popup], "\n\nOpen Case Study 1 in your course to see what to do."));
    $row = work_row((int)$row->id);
    check('the queue keeps what the student was told', $row->state === 'done' && $row->verdict === 'revise' && $row->note === '' && (int)$row->decidedby === 2 && str_contains($row->feedback, 'in your own words'));
    check('pressing it twice does nothing more', !proof::send_back($row) && !proof::fine($row));
    work::submitted(hand_in([new fake_file('b.docx', $asa)]));
    service(['verdict' => 'complete', 'feedback' => $feedback, 'signs' => [$left]]);
    $row = run_last();
    check('a second time is held again, and adds to a pop-up nobody has closed', $row->note === 'ai' && proof::send_back($row)
        && substr_count($preferences[$popup], 'Hi Ayesha') === 1 && str_ends_with($preferences[$popup], "\n\nPlease do Case Study 1 again too."));
    work::submitted(hand_in([new fake_file('c.docx', $essay)]));
    service(['verdict' => 'complete', 'feedback' => $feedback]);
    check('their own work is then marked as usual', run_last()->verdict === 'complete' && $mark() === 100.0);

    reset_world();
    work::submitted(hand_in([new fake_file('a.docx', $asa)]));
    service(['verdict' => 'complete', 'feedback' => $feedback, 'signs' => [$left]]);
    $row = run_last();
    check('It\'s Fine sends the work on to a normal check', proof::fine($row) && work_row((int)$row->id)->state === 'queued' && work_row((int)$row->id)->feedback === null);
    $row = run_last();
    check('which marks it although the sentence is still there', $row->verdict === 'complete' && $row->note === '' && $mark() === 100.0);
    reset_world();
    work::submitted(hand_in([new fake_file('a.docx', $asa)]));
    $row = run_last();
    proof::fine($row);
    service(['verdict' => 'complete', 'feedback' => $feedback, 'signs' => [$left]], static function () use ($DB): void {
        $DB->tables['assign_submission'][900]->timemodified++;
    });
    $row = run_last();
    check('new work handed in meanwhile is not cleared with it', $row->state === 'queued' && $row->note === '');
    reset_world();
    work::submitted(hand_in([new fake_file('a.docx', $asa)]));
    service(['verdict' => 'complete', 'feedback' => $feedback, 'signs' => [$left]]);
    $row = run_last();
    $DB->put('assign_grades', ['assignment' => 16, 'userid' => 5, 'attemptnumber' => 0, 'grade' => 70, 'grader' => 6]);
    check('a mark a person gave meanwhile stands', !proof::send_back($row) && $mark() === 70.0 && $DB->tables['assignfeedback_comments'] === []);
    reset_world();
    work::submitted(hand_in([new fake_file('a.docx', $asa)]));
    service(['verdict' => 'complete', 'feedback' => $feedback, 'signs' => [$left], 'concern' => 'urgent']);
    check('a student who may be in danger comes before proof of AI', run_last()->note === 'concern');
    $config['aiproof'] = 0;
    reset_world();
    work::submitted(hand_in([new fake_file('a.docx', $asa)]));
    service(['verdict' => 'complete', 'feedback' => $feedback, 'signs' => [$left]]);
    check('with the switch off the work is marked as before', run_last()->verdict === 'complete');
    unset($config['aiproof']);

    // Three assignments opened and handed in within the hour.
    $quick = static function (array $opened, array $handed, string $earlier = '') use ($DB, $modinfo, $essay, $feedback): stdClass {
        reset_world();
        $now = 1800000000;
        $DB->tables['modules'] = [1 => (object)['id' => 1, 'name' => 'assign']];
        $DB->set_field('assign', 'course', 11, ['id' => 16]);
        $DB->tables['course_modules'] = [482 => (object)['id' => 482, 'course' => 11, 'module' => 1, 'instance' => 16, 'section' => 1]];
        $DB->tables['logstore_standard_log'] = [];
        $visit = static fn(int $cmid, int $ago): stdClass => $DB->put('logstore_standard_log', ['userid' => 5, 'courseid' => 11, 'contextlevel' => 70,
            'contextinstanceid' => $cmid, 'action' => 'viewed', 'realuserid' => null, 'timecreated' => $now - $ago * 60]);
        foreach ([1, 2] as $n) {
            $DB->tables['assign'][16 + $n] = (object)['id' => 16 + $n, 'course' => 11];
            $DB->tables['course_modules'][490 + $n] = (object)['id' => 490 + $n, 'course' => 11, 'module' => 1, 'instance' => 16 + $n, 'section' => 1 + $n];
            $modinfo->cms[490 + $n] ??= new cm_info(490 + $n, 'assign', 16 + $n, 'Submit Case Study ' . (1 + $n));
            context_module::$all[490 + $n] ??= new context_module(7490 + $n, 490 + $n, CONTEXT_MODULE, context_module::$all[482]->course);
            $visit(490 + $n, $opened[$n]);
            $DB->tables['assign_submission'][900 + $n] = (object)['id' => 900 + $n, 'assignment' => 16 + $n, 'userid' => 5, 'status' => 'submitted', 'latest' => 1,
                'attemptnumber' => 0, 'timemodified' => $now - $handed[$n] * 60];
        }
        if ($earlier !== '') {
            $DB->put('local_ignite_sol_work', ['kind' => 'assign', 'itemid' => 901, 'userid' => 5, 'state' => 'done', 'note' => $earlier, 'costmicros' => 0, 'timemodified' => 1]);
        }
        $visit(482, $opened[0]);
        $event = hand_in([new fake_file('a.docx', $essay)]);
        $DB->tables['assign_submission'][900]->timemodified = $now;
        work::submitted($event);
        service(['verdict' => 'complete', 'feedback' => $feedback]);
        return run_last();
    };
    $row = $quick([4, 36, 20], [0, 25, 10]);
    $kept = proof::kept($row->feedback);
    check('three assignments opened and handed in within the hour wait for a person', $row->note === 'ai' && $kept['quotes'] === [] && $kept['code'] === false
        && array_column($kept['weeks'], 'name') === ['Case Study 2', 'Case Study 3', 'Case Study 1'] && $kept['weeks'][2]['handed'] - $kept['weeks'][2]['opened'] === 240);
    check('staff see the times', str_contains(proof::html($kept), '3 assignments opened and handed in within 36 minutes:') && substr_count(proof::html($kept), '<li>') === 3);
    $preferences = [];
    check('and the student is told about the speed, not about a chatbot', proof::send_back($row) && str_contains($comment(), 'You opened and handed in 3 assignments within 36 minutes.')
        && !str_contains($comment(), 'chatbot') && !str_contains($preferences[$popup], 'chatbot') && str_contains($preferences[$popup], 'take your time'));
    check('work that was opened on an earlier day is not fast', $quick([4, 3000, 20], [0, 25, 10])->verdict === 'complete');
    check('two in an hour are not too many', $quick([4, 95, 20], [0, 80, 10])->verdict === 'complete');
    check('a slow one is not held because of two fast ones', $quick([3000, 36, 20], [0, 25, 10])->verdict === 'complete');
    check('links Sol could not read do not count', $quick([4, 36, 20], [0, 25, 10], 'unreadable')->verdict === 'complete');
    foreach ([491, 492] as $cmid) {
        unset($modinfo->cms[$cmid], context_module::$all[$cmid]);
    }
    $preferences = [];

    // 14. Forum posts are held, checked, then shown.
    reset_world();
    $USER = (object)['id' => 5, 'country' => 'PK'];
    $DB->put('forum_discussions', ['id' => 70, 'forum' => 14, 'course' => 11, 'firstpost' => 699, 'timestart' => 0, 'userid' => 6]);
    $DB->put('forum_posts', ['id' => 699, 'discussion' => 70, 'parent' => 0, 'userid' => 6, 'privatereplyto' => 0, 'deleted' => 0, 'modified' => 1,
        'subject' => 'Week 1', 'message' => '<p>Who is a leader you admire?</p>']);
    $DB->put('forum_posts', ['id' => 700, 'discussion' => 70, 'parent' => 699, 'userid' => 5, 'privatereplyto' => 0, 'deleted' => 0, 'modified' => 1,
        'subject' => 'Re: Week 1', 'message' => '<p>My aunt, because she <em>listens</em>.</p>']);
    work::posted(forum_event('forum_posts', 700, 5));
    $post = $DB->get_record('forum_posts', ['id' => 700]);
    $discussion = $DB->get_record('forum_discussions', ['id' => 70]);
    check('a student\'s reply is hidden from classmates at once', (int)$post->privatereplyto === 5 && moderation::held($post, $discussion));
    check('the student is told Sol is checking', count(\core\notification::$added) === 1 && str_contains(\core\notification::$added[0], 'checking your post'));
    $USER = (object)['id' => 2, 'country' => ''];
    service(['verdict' => 'approve']);
    $row = run_last();
    check('an approved reply is shown', (int)$DB->get_field('forum_posts', 'privatereplyto', ['id' => 700]) === 0 && $row->verdict === 'approve' && $row->state === 'done' && $sent === []);
    check('Sol reads the post and what it answers', $asked[0]['mode'] === 'moderate' && $asked[0]['work'] === "Re: Week 1\n\nMy aunt, because she listens."
        && $asked[0]['selection'] === 'Who is a leader you admire?' && str_contains($asked[0]['place']['content'], 'leader you admire'));

    work::posted(forum_event('forum_posts', 700, 5));
    check('an edited post is held and checked again', (int)$DB->get_field('forum_posts', 'privatereplyto', ['id' => 700]) === 5 && count(\core\task\manager::$queued) === 1);
    service(['verdict' => 'revise', 'answer' => 'Please take out your phone number, then post again.']);
    $row = run_last();
    check('a post to change stays hidden and the student is told why', (int)$DB->get_field('forum_posts', 'privatereplyto', ['id' => 700]) === 5 && $row->verdict === 'revise'
        && $row->state === 'done' && $sent[0]->name === 'moderation' && (int)$sent[0]->userto->id === 5 && str_contains($sent[0]->fullmessage, 'take out your phone number')
        && str_contains($sent[0]->fullmessage, 'Sol is an AI') && !str_contains($sent[0]->fullmessage, '1099'));
    $USER = (object)['id' => 6, 'country' => 'US'];
    work::decide($row, true);
    check('a teacher can overrule Sol and show the post', (int)$DB->get_field('forum_posts', 'privatereplyto', ['id' => 700]) === 0 && (int)work_row((int)$row->id)->decidedby === 6
        && work_row((int)$row->id)->verdict === 'approve');
    $USER = (object)['id' => 2, 'country' => ''];

    reset_world();
    $DB->put('forum_discussions', ['id' => 71, 'forum' => 14, 'course' => 11, 'firstpost' => 701, 'timestart' => 0, 'userid' => 5]);
    $DB->put('forum_posts', ['id' => 701, 'discussion' => 71, 'parent' => 0, 'userid' => 5, 'privatereplyto' => 0, 'deleted' => 0, 'modified' => 1,
        'subject' => 'My leader', 'message' => '<p>I do not feel safe at home.</p>']);
    work::posted(forum_event('forum_discussions', 71, 5));
    check('a student\'s new discussion is hidden with a far-off start date', (int)$DB->get_field('forum_discussions', 'timestart', ['id' => 71]) === moderation::HOLD);
    service(['verdict' => 'revise', 'answer' => 'Thank you for telling us. An adult at Ignite will read this.', 'concern' => 'urgent']);
    $row = run_last();
    $tostudent = array_values(array_filter($sent, static fn($message) => (int)$message->userto->id === 5));
    $tolead = array_values(array_filter($sent, static fn($message) => (int)$message->userto->id === 9));
    check('a worrying post stays hidden and goes to the safeguarding lead', (int)$DB->get_field('forum_discussions', 'timestart', ['id' => 71]) === moderation::HOLD
        && $row->state === 'review' && $row->note === 'concern' && count($tolead) === 1 && $tolead[0]->name === 'safeguarding');
    check('the lead reads who wrote the post and what it says', str_contains($tolead[0]->fullmessage, 'Ayesha Khan handed in or posted this in "')
        && str_contains($tolead[0]->fullmessage, "\"My leader\n\nI do not feel safe at home.\"") && str_contains($tolead[0]->fullmessage, 'queue.php?id=' . $row->id));
    check('the student gets kind words and local help', count($tostudent) === 1 && str_contains($tostudent[0]->fullmessage, 'You are not alone')
        && str_contains($tostudent[0]->fullmessage, '1099') && !str_contains($tostudent[0]->fullmessage, '988'));
    $USER = (object)['id' => 6, 'country' => 'US'];
    work::decide(work_row((int)$row->id), false);
    check('keeping a post hidden leaves it hidden', (int)$DB->get_field('forum_discussions', 'timestart', ['id' => 71]) === moderation::HOLD && work_row((int)$row->id)->state === 'done');
    $USER = (object)['id' => 2, 'country' => ''];

    reset_world();
    $DB->put('forum_discussions', ['id' => 72, 'forum' => 14, 'course' => 11, 'firstpost' => 702, 'timestart' => 0, 'userid' => 6]);
    $DB->put('forum_posts', ['id' => 702, 'discussion' => 72, 'parent' => 0, 'userid' => 6, 'privatereplyto' => 0, 'deleted' => 0, 'modified' => 1, 'subject' => 'T', 'message' => 'm']);
    $DB->put('forum_posts', ['id' => 703, 'discussion' => 72, 'parent' => 702, 'userid' => 6, 'privatereplyto' => 5, 'deleted' => 0, 'modified' => 1, 'subject' => 'T', 'message' => 'm']);
    $DB->put('forum_posts', ['id' => 704, 'discussion' => 72, 'parent' => 702, 'userid' => 5, 'privatereplyto' => 0, 'deleted' => 0, 'modified' => 1, 'subject' => 'T', 'message' => 'm']);
    $DB->put('forum_discussions', ['id' => 73, 'forum' => 13, 'course' => 11, 'firstpost' => 705, 'timestart' => 0, 'userid' => 5]);
    $DB->put('forum_posts', ['id' => 705, 'discussion' => 73, 'parent' => 0, 'userid' => 5, 'privatereplyto' => 0, 'deleted' => 0, 'modified' => 1, 'subject' => 'T', 'message' => 'm']);
    work::posted(forum_event('forum_discussions', 72, 6));
    work::posted(forum_event('forum_posts', 703, 6));
    work::posted(forum_event('forum_posts', 704, 6));
    work::posted(forum_event('forum_discussions', 73, 5, 601));
    check('staff posts, a teacher\'s edit and Announcements are not held', \core\task\manager::$queued === [] && (int)$DB->get_field('forum_discussions', 'timestart', ['id' => 72]) === 0
        && (int)$DB->get_field('forum_posts', 'privatereplyto', ['id' => 704]) === 0 && (int)$DB->get_field('forum_discussions', 'timestart', ['id' => 73]) === 0);
    moderation::release($DB->get_record('forum_posts', ['id' => 703]), $DB->get_record('forum_discussions', ['id' => 72]));
    check('a teacher\'s own private reply is never made public', (int)$DB->get_field('forum_posts', 'privatereplyto', ['id' => 703]) === 5);
    work::posted(forum_event('forum_posts', 704, 5));
    fake_storage::$areas['mod_forum/attachment/704'] = [new fake_file('me.jpg', 'x')];
    service(['verdict' => 'approve']);
    $row = run_last();
    check('a post with a file waits for a person, still hidden', $row->state === 'review' && $row->note === 'files' && $asked === []
        && (int)$DB->get_field('forum_posts', 'privatereplyto', ['id' => 704]) === 5);
    $config['moderation'] = 0;
    $DB->put('forum_posts', ['id' => 706, 'discussion' => 72, 'parent' => 702, 'userid' => 5, 'privatereplyto' => 0, 'deleted' => 0, 'modified' => 1, 'subject' => 'T', 'message' => 'm']);
    work::posted(forum_event('forum_posts', 706, 5));
    check('with forum checks switched off posts appear as usual', (int)$DB->get_field('forum_posts', 'privatereplyto', ['id' => 706]) === 0);
    $config['moderation'] = 1;

    // 15. Budget notices go out once for each step.
    reset_world();
    unset($config['budgetnotice']);
    alerts::budget(41000000, 50000000);
    alerts::budget(45000000, 50000000);
    alerts::budget(50000000, 50000000);
    alerts::budget(60000000, 50000000);
    check('one notice at four fifths and one when the budget is spent', array_map(static fn($message) => $message->name, $sent) === ['budget', 'budget']);

    // 16. The chat: "Summarize This Page" replaces Moodle's own AI button.
    reset_world();
    $USER = (object)['id' => 5, 'country' => 'PK'];
    $preferences = ['local_ignite_sol_notice' => access::NOTICE_VERSION];
    $ask = ['mode' => 'summary', 'message' => '', 'selection' => '', 'draft' => '', 'hintlevel' => 1, 'language' => 'Urdu', 'thread' => 0];
    service(['answer' => 'Maya lent a hoodie and wants it back.']);
    $result = chat::ask(context_module::$all[481], $ask);
    check('a lesson kept in Google Docs can be summarized', $result['status'] === 'ok' && $result['answer'] === 'Maya lent a hoodie and wants it back.'
        && $asked[0]['mode'] === 'summary' && str_contains($asked[0]['place']['content'], 'Maya lent her hoodie') && $asked[0]['language'] === 'Urdu');
    check('the exchange is logged for staff', count($DB->tables['local_ignite_sol_msg']) === 1 && reset($DB->tables['local_ignite_sol_msg'])->mode === 'summary'
        && $result['thread'] > 0 && $preferences['local_ignite_sol_lang'] === 'Urdu');
    $asked = [];
    $DB->tables['forum'][13]->intro = '';
    check('a page with nothing to read says so and costs nothing', chat::ask(context_module::$all[601], $ask)['status'] === 'nopage' && $asked === []);
    service(['answer' => 'It is okay to ask for help.', 'concern' => 'support']);
    $result = chat::ask(context_module::$all[481], ['mode' => 'ask', 'message' => 'I feel sad'] + $ask);
    check('a worried student is shown help for their own country', $result['concern'] === 'support' && str_contains(json_encode($result['help']), '1099')
        && !str_contains(json_encode($result['help']), '988'));
    $sent = [];
    service(['answer' => 'Thank you for telling me. Please talk to an adult you trust.', 'concern' => 'urgent']);
    $result = chat::ask(context_module::$all[481], ['mode' => 'ask', 'message' => 'I do not feel <b>safe</b> at "home" & school'] + $ask);
    $tolead = array_values(array_filter($sent, static fn($message) => (int)$message->userto->id === 9));
    check('an urgent chat goes to the safeguarding lead with the student\'s name, their exact words and a link to the chat',
        count($tolead) === 1 && $tolead[0]->name === 'safeguarding' && str_contains($tolead[0]->fullmessage, 'Ayesha Khan wrote this to Sol in "')
        && str_contains($tolead[0]->fullmessage, '"I do not feel <b>safe</b> at "home" & school"')
        && str_contains($tolead[0]->fullmessage, 'Read the whole chat: https://learn.example/local/ignite_sol/logs.php?thread=' . $result['thread'])
        && str_ends_with($tolead[0]->contexturl, '/local/ignite_sol/logs.php?thread=' . $result['thread']));
    check('the HTML copy escapes the student\'s words and makes the link one to press',
        str_contains($tolead[0]->fullmessagehtml, 'I do not feel &lt;b&gt;safe&lt;/b&gt; at &quot;home&quot; &amp; school') && !str_contains($tolead[0]->fullmessagehtml, '<b>')
        && str_contains($tolead[0]->fullmessagehtml, '<a href="https://learn.example/local/ignite_sol/logs.php?thread=' . $result['thread'] . '">')
        && str_contains($tolead[0]->fullmessagehtml, "<br />\n"));
    $sent = [];
    service(['answer' => 'That word means a plan for your money.', 'concern' => 'urgent']);
    chat::ask(context_module::$all[481], ['mode' => 'explain', 'selection' => 'nobody would miss me'] + $ask);
    check('with nothing typed, the lead reads the words the student highlighted',
        count($sent) === 1 && str_contains($sent[0]->fullmessage, '"nobody would miss me"'));
    $sent = [];
    alerts::safeguarding(7, 'Money Skills', true, 5, str_repeat('word ', 600));
    check('long work is cut in the notice, and the notice says so', text::units($sent[0]->fullmessage) < alerts::WORDS + 400
        && str_contains($sent[0]->fullmessage, 'word […]"') && str_contains($sent[0]->fullmessage, 'queue.php?id=7'));
    $sent = [];
    alerts::safeguarding(8, 'Money Skills', true);
    alerts::safeguarding(9, 'Money Skills', false, 5, '   ');
    check('a notice still goes out when the student or the words are not known', count($sent) === 2
        && str_contains($sent[0]->fullmessage, 'A student handed in or posted this in "Money Skills"') && str_contains($sent[0]->fullmessage, '"[No typed words.')
        && str_contains($sent[1]->fullmessage, 'Ayesha Khan wrote this to Sol in "Money Skills"') && str_contains($sent[1]->fullmessage, '"[No typed words.'));
    $preferences = [];
    check('nothing is asked before the AI notice is agreed', chat::ask(context_module::$all[481], $ask)['status'] === 'needsack');

    // Students are not held to a number of messages a day unless staff enter one.
    $preferences = ['local_ignite_sol_notice' => access::NOTICE_VERSION];
    $DB->used = 500;
    service(['answer' => 'Sure.']);
    $result = chat::ask(context_module::$all[481], ['mode' => 'ask', 'message' => 'One more question'] + $ask);
    check('students are not limited to a number of messages a day', limits::remaining(5) === -1 && $result['status'] === 'ok' && $result['remaining'] === -1);
    $config['dailylimit'] = 2;
    $DB->used = 1;
    $result = chat::ask(context_module::$all[481], ['mode' => 'ask', 'message' => 'And another'] + $ask);
    check('a number that staff set still counts down', $result['status'] === 'ok' && $result['remaining'] === 0);
    $DB->used = 2;
    check('and pauses that student for the day when it is used up', chat::ask(context_module::$all[481], ['mode' => 'ask', 'message' => 'Again'] + $ask)['status'] === 'limited');
    unset($config['dailylimit']);
    $DB->used = 0;
    $preferences = [];

    // Sol can be in every course, with all its jobs, so that a new course never has to be added by hand.
    $elsewhere = new context_course(912, 12, CONTEXT_COURSE);
    check('Ask Sol keeps to the chosen courses', access::can_use(context_module::$all[481]) && !access::can_use($elsewhere));
    $config['allcourses'] = 1;
    check('with every course ticked, Ask Sol is offered in the other courses too', access::can_use($elsewhere) && access::can_use(context_module::$all[481]));
    check('but not on the front page of the site', !access::can_use(new context_course(901, (int)SITEID, CONTEXT_COURSE)));
    check('and Sol checks work and posts there too, but not on the front page', work::enabled('grading', 11) && work::enabled('grading', 12)
        && work::enabled('moderation', 12) && !work::enabled('grading', (int)SITEID) && !work::enabled('moderation', (int)SITEID));
    $config['courses'] = '';
    (new ReflectionProperty(access::class, 'missing'))->setValue(null, []);
    check('then no course has to be chosen', access::missing() === [] && access::can_use($elsewhere)
        && access::missing(false) === [] && work::enabled('grading', 11));
    $config['courses'] = '11';
    unset($config['allcourses']);
    (new ReflectionProperty(access::class, 'missing'))->setValue(null, []);
    check('unticked again, Sol is back to the chosen courses', !access::can_use($elsewhere) && access::can_use(context_module::$all[481])
        && work::enabled('grading', 11) && !work::enabled('grading', 12));

    // Sol can be for everyone: then nobody has to be added to the pilot group, and no group has to be chosen.
    $member = $USER->id;
    $USER->id = 7; // A student nobody added to the pilot group.
    check('a student outside the pilot group does not see Sol', !access::can_use(context_module::$all[481]));
    $config['everyone'] = 1;
    check('with Sol for Everyone, that student sees it, still in the chosen courses only',
        access::can_use(context_module::$all[481]) && !access::can_use($elsewhere));
    $config['pilotcohort'] = 0;
    (new ReflectionProperty(access::class, 'missing'))->setValue(null, []);
    check('and no pilot group has to be chosen', access::missing() === [] && access::can_use(context_module::$all[481]));
    $config['helpconfirmed'] = 0;
    (new ReflectionProperty(access::class, 'missing'))->setValue(null, []);
    check('the help list still has to be confirmed first', access::missing() === ['help'] && !access::can_use(context_module::$all[481]));
    $config['helpconfirmed'] = 1;
    (new ReflectionProperty(access::class, 'missing'))->setValue(null, []);
    $config['enabled'] = 0;
    check('and the main switch still hides Sol from everyone', !access::can_use(context_module::$all[481]));
    $config['enabled'] = 1;
    $config['pilotcohort'] = 3;
    unset($config['everyone']);
    (new ReflectionProperty(access::class, 'missing'))->setValue(null, []);
    check('unticked again, Sol is back to the pilot group', !access::can_use(context_module::$all[481]));
    $USER->id = $member;
    check('and a student in the pilot group still sees it', access::can_use(context_module::$all[481]));

    // The six launch courses are not all built alike: some assignments are handed in with a Submit button and have a
    // marking guide, some lessons are Lesson activities, and some forums let each student start one discussion.
    reset_world();
    $DB->tables['assign'][16]->submissiondrafts = 1;
    work::submitted(hand_in([], '<p>' . SHARED . '</p>'));
    service(['verdict' => 'revise', 'feedback' => $feedback]);
    $row = run_last();
    check('work to revise is opened again where students press Submit', $DB->tables['assign_submission'][900]->status === 'draft'
        && $row->verdict === 'revise' && $row->state === 'done');
    work::submitted(hand_in([], '<p>' . SHARED . ' fixed</p>'));
    $row = run_last();
    check('after a second try it stays handed in for a person', $DB->tables['assign_submission'][900]->status === 'submitted' && $row->note === 'second');
    reset_world();
    work::submitted(hand_in([new fake_file('report.docx', $essay)]));
    service(['verdict' => 'complete', 'feedback' => $feedback]);
    run_last();
    check('complete work stays handed in', $DB->tables['assign_submission'][900]->status === 'submitted');
    $DB->tables['assign'][16]->submissiondrafts = 0;
    reset_world();
    work::submitted(hand_in([], '<p>' . SHARED . '</p>'));
    service(['verdict' => 'revise', 'feedback' => $feedback]);
    run_last();
    check('where saving hands work in, nothing needs opening', $DB->tables['assign_submission'][900]->status === 'submitted');

    reset_world();
    $marking = ['method' => 'guide', 'definition' => (object)['guide_criteria' => [
        1 => ['shortname' => 'Evidence and analysis', 'description' => '<p>Traceable findings.</p>',
            'descriptionmarkers' => '<p>Traceable findings. Proficient 70 to 89%.</p>', 'maxscore' => 25.0],
        2 => ['shortname' => 'Communication', 'description' => '<p>Readable report.</p>', 'descriptionmarkers' => '', 'maxscore' => 10.0]]]];
    work::submitted(hand_in([new fake_file('report.docx', $essay)]));
    service(['verdict' => 'complete', 'feedback' => $feedback]);
    run_last();
    check('a marking guide\'s criteria go to Sol with the work', ($asked[0]['place']['rubric'] ?? '')
        === "Evidence and analysis (25 points): Traceable findings. Proficient 70 to 89%.\nCommunication (10 points): Readable report.");
    $marking = ['method' => 'rubric', 'definition' => (object)['rubric_criteria' => [1 => ['description' => 'Names the boundary',
        'levels' => [['definition' => 'Not yet', 'score' => 0], ['definition' => 'Clearly', 'score' => 2]]]]]];
    check('a rubric still goes to Sol', \local_ignite_sol\place::describe(context_module::$all[482])['rubric'] === 'Names the boundary: Not yet (0) | Clearly (2)');
    $marking = null;

    $DB->put('lesson', ['id' => 30, 'intro' => '<p>Plan your week.</p>']);
    $DB->put('lesson_pages', ['id' => 301, 'lessonid' => 30, 'prevpageid' => 302, 'nextpageid' => 0, 'qtype' => 3, 'title' => 'Check',
        'contents' => '<p>Which task comes first?</p>']);
    $DB->put('lesson_pages', ['id' => 302, 'lessonid' => 30, 'prevpageid' => 303, 'nextpageid' => 301, 'qtype' => 20, 'title' => 'Then the small ones',
        'contents' => '<p>Fit small tasks around it.</p>']);
    $DB->put('lesson_pages', ['id' => 303, 'lessonid' => 30, 'prevpageid' => 0, 'nextpageid' => 302, 'qtype' => 20, 'title' => 'Big rocks first',
        'contents' => '<p>Put the most important task first.</p>']);
    $DB->put('forum', ['id' => 40, 'type' => 'eachuser', 'intro' => '<p>Which company would you own, and why?</p>']);
    foreach ([[620, 'lesson', 30, 'Lesson 3: Plan your week'], [640, 'forum', 40, 'Discussion: Which company would you own?']] as [$cmid, $modname, $instance, $name]) {
        $modinfo->cms[$cmid] = new cm_info($cmid, $modname, $instance, $name);
        $modinfo->sections[1][] = $cmid;
        context_module::$all[$cmid] = new context_module(7000 + $cmid, $cmid, CONTEXT_MODULE, $coursecontext);
    }
    $where = \local_ignite_sol\place::describe(context_module::$all[620]);
    check('a Lesson\'s reading pages are read in order, without its questions', str_contains($where['content'], 'Plan your week')
        && str_contains($where['content'], 'Put the most important task first')
        && strpos($where['content'], 'Big rocks first') < strpos($where['content'], 'Then the small ones')
        && !str_contains($where['content'], 'Which task comes first'));
    check('a Lesson with questions is treated as marked work', $where['graded'] === true);
    $DB->tables['lesson_pages'][301]->qtype = 20;
    check('a Lesson with reading pages only is not', \local_ignite_sol\place::describe(context_module::$all[620])['graded'] === false);

    reset_world();
    $DB->put('forum_discussions', ['id' => 81, 'forum' => 40, 'course' => 11, 'firstpost' => 801, 'timestart' => 0, 'userid' => 5]);
    $DB->put('forum_posts', ['id' => 801, 'discussion' => 81, 'parent' => 0, 'userid' => 5, 'privatereplyto' => 0, 'deleted' => 0, 'modified' => 1,
        'subject' => 'My company', 'message' => '<p>Anyone who buys that one is stupid.</p>']);
    work::posted(forum_event('forum_discussions', 81, 5, 640));
    service(['verdict' => 'revise', 'answer' => 'Please talk about the company, not about people.']);
    $row = run_last();
    $tostudent = array_values(array_filter($sent, static fn($message) => (int)$message->userto->id === 5));
    check('where each student starts one discussion, a post to change goes to a person', $row->state === 'review' && $row->note === 'onepost'
        && $row->verdict === 'revise' && (int)$DB->get_field('forum_discussions', 'timestart', ['id' => 81]) === moderation::HOLD);
    check('and the student is not told to write a new post', count($tostudent) === 1 && str_contains($tostudent[0]->fullmessage, 'help you post again')
        && str_contains($tostudent[0]->fullmessage, 'talk about the company') && !str_contains($tostudent[0]->fullmessage, 'Please write a new post'));
    $DB->put('forum_posts', ['id' => 802, 'discussion' => 81, 'parent' => 801, 'userid' => 5, 'privatereplyto' => 0, 'deleted' => 0, 'modified' => 1,
        'subject' => 'Re: My company', 'message' => '<p>You are stupid too.</p>']);
    work::posted(forum_event('forum_posts', 802, 5, 640));
    $row = run_last();
    check('a reply there is settled as in any forum', $row->state === 'done' && $row->verdict === 'revise' && $row->note === '');

    // Comments under an activity (the Ignite comments plugin) wait in the state 'held' and are read like forum posts.
    $comment = static fn(int $id, string $words, int $parent = 0): stdClass => $DB->put('local_ignite_comments', ['id' => $id, 'cmid' => 481,
        'courseid' => 11, 'userid' => 5, 'parent' => $parent, 'content' => $words, 'state' => 'held', 'reason' => null, 'staff' => 0]);
    reset_world();
    $comment(900, 'Why did Maya lend the hoodie?');
    work::queue('comment', 900, 5, 11, 481);
    service(['verdict' => 'approve']);
    $row = run_last();
    check('an approved comment is shown to the class', $DB->get_field('local_ignite_comments', 'state', ['id' => 900]) === 'visible'
        && $row->kind === 'comment' && $row->verdict === 'approve' && $row->state === 'done' && (int)$row->costmicros === 8000 && $sent === []);
    check('Sol reads a comment with the lesson it is under', $asked[0]['_signed'] === true && $asked[0]['mode'] === 'moderate'
        && $asked[0]['work'] === 'Why did Maya lend the hoodie?' && $asked[0]['selection'] === '' && str_contains($asked[0]['place']['content'], 'Borrowed Hoodie'));
    $comment(901, 'Text me on 0300 1234567 and I will tell you.', 900);
    work::queue('comment', 901, 5, 11, 481);
    service(['verdict' => 'revise', 'answer' => 'Please take out your phone number, then post again.']);
    $row = run_last();
    $kept = $DB->get_record('local_ignite_comments', ['id' => 901]);
    check('a comment to change is kept from the class, with the reason beside it', $kept->state === 'hidden'
        && $kept->reason === 'Please take out your phone number, then post again.' && $row->verdict === 'revise' && $row->state === 'done');
    check('Sol reads a reply with the comment it answers', $asked[1]['work'] === 'Text me on 0300 1234567 and I will tell you.'
        && $asked[1]['selection'] === 'Why did Maya lend the hoodie?');
    check('the student is told why, with a link back to the comments', count($sent) === 1 && $sent[0]->name === 'moderation' && (int)$sent[0]->userto->id === 5
        && str_contains($sent[0]->fullmessage, 'take out your phone number') && str_contains($sent[0]->fullmessage, 'Case Study 1: The Borrowed Hoodie')
        && str_contains($sent[0]->fullmessage, 'Sol is an AI') && !str_contains($sent[0]->fullmessage, '1099')
        && str_ends_with($sent[0]->contexturl, '/mod/url/view.php?id=481#ignite-comments'));
    $USER = (object)['id' => 6, 'country' => 'US'];
    work::decide($row, true);
    $kept = $DB->get_record('local_ignite_comments', ['id' => 901]);
    check('a teacher can overrule Sol and show the comment', $kept->state === 'visible' && $kept->reason === null
        && (int)work_row((int)$row->id)->decidedby === 6 && work_row((int)$row->id)->verdict === 'approve');
    $USER = (object)['id' => 2, 'country' => ''];

    reset_world();
    $comment(902, 'I do not feel safe at home.');
    work::queue('comment', 902, 5, 11, 481);
    service(['verdict' => 'approve', 'concern' => 'urgent']);
    $row = run_last();
    $tostudent = array_values(array_filter($sent, static fn($message) => (int)$message->userto->id === 5));
    $tolead = array_values(array_filter($sent, static fn($message) => (int)$message->userto->id === 9));
    check('a worrying comment stays out of sight and goes to the safeguarding lead, whatever the verdict',
        $DB->get_field('local_ignite_comments', 'state', ['id' => 902]) === 'hidden' && $row->state === 'review' && $row->note === 'concern'
        && count($tolead) === 1 && $tolead[0]->name === 'safeguarding' && str_contains($tolead[0]->fullmessage, '"I do not feel safe at home."')
        && str_contains($tolead[0]->fullmessage, 'Ayesha Khan handed in or posted this in "'));
    check('and the student gets local help', count($tostudent) === 1 && str_contains($tostudent[0]->fullmessage, '1099') && !str_contains($tostudent[0]->fullmessage, '988'));
    $USER = (object)['id' => 6, 'country' => 'US'];
    work::decide(work_row((int)$row->id), false);
    check('keeping a comment hidden leaves it hidden', $DB->get_field('local_ignite_comments', 'state', ['id' => 902]) === 'hidden'
        && work_row((int)$row->id)->state === 'done');
    $USER = (object)['id' => 2, 'country' => ''];

    reset_world();
    $comment(903, 'Never mind.');
    work::queue('comment', 903, 5, 11, 481);
    unset($DB->tables['local_ignite_comments'][903]);
    service(['verdict' => 'approve']);
    $row = run_last();
    check('a comment deleted while it waited is not sent to Sol', $row->state === 'done' && $row->note === 'gone' && $asked === []);
    $comment(904, 'Hmm.');
    work::queue('comment', 904, 5, 11, 481);
    service(['status' => 'refused']);
    $row = run_last();
    check('a comment Sol cannot settle waits for a person, still out of sight', $row->state === 'review' && $row->note === 'refused'
        && $DB->get_field('local_ignite_comments', 'state', ['id' => 904]) === 'held');
    check('staff are told and its writer is not', count($sent) === 1 && $sent[0]->name === 'review' && (int)$sent[0]->userto->id === 2
        && !str_contains($sent[0]->fullmessage, 'Hmm.'));
    $USER = (object)['id' => 6, 'country' => 'US'];
    work::decide(work_row((int)$row->id), false);
    $kept = $DB->get_record('local_ignite_comments', ['id' => 904]);
    check('a teacher who keeps it back leaves its writer a reason', $kept->state === 'hidden' && $kept->reason === $string['comment_kept']
        && work_row((int)$row->id)->state === 'done');
    $USER = (object)['id' => 2, 'country' => ''];
    $comment(905, 'Is this the last case study?');
    work::queue('comment', 905, 5, 11, 481);
    $config['moderation'] = 0;
    $row = run_last();
    $config['moderation'] = 1;
    check('with checks switched off meanwhile, a waiting comment goes to a person and not to the class', $row->state === 'review' && $row->note === 'off'
        && $DB->get_field('local_ignite_comments', 'state', ['id' => 905]) === 'held');

    // The Teachers tab is for when Sol does not check handed-in work.
    $was = [$config['enabled'] ?? null, $config['grading'] ?? null];
    [$config['enabled'], $config['grading']] = [1, 1];
    check('the Teachers tab steps aside while Sol checks handed-in work', !\local_ignite_sol\marking::shown());
    $config['grading'] = 0;
    check('and comes back when that is switched off', \local_ignite_sol\marking::shown());
    [$config['enabled'], $config['grading']] = [0, 1];
    check('or when Sol is switched off altogether', \local_ignite_sol\marking::shown());
    [$config['enabled'], $config['grading']] = $was;

    // Sol answers a comment once it has checked it.
    $talk = \local_ignite_comments\thread::class;
    reset_world();
    check('Sol answers no comments until staff switch it on', !work::enabled('answers', 11));
    $config['answers'] = 1;
    check('and then in the chosen courses only', work::enabled('answers', 11) && !work::enabled('answers', 12));
    $config['moderation'] = 0;
    check('never where it does not check comments first', !work::enabled('answers', 11));
    $config['moderation'] = 1;
    $talk::$on = false;
    check('nor while comments are switched off', !work::enabled('answers', 11));
    $talk::$on = true;

    $comment(910, 'What is a boundary?');
    work::queue('comment', 910, 5, 11, 481);
    service(['verdict' => 'approve']);
    run_last();
    check('an approved comment is queued for an answer', count(\core\task\manager::$queued) === 1
        && (bool)$DB->get_record('local_ignite_sol_work', ['kind' => 'answer', 'itemid' => 910]));
    $talk::$around = [['who' => 'classmate', 'content' => 'I wondered too.', 'after' => true], ['who' => 'sol', 'content' => 'It is a limit.', 'after' => true]];
    service(['verdict' => 'answer', 'answer' => 'A boundary is a limit you set.']);
    $row = run_last();
    check('Sol answers it under the lesson, and tells nobody', $talk::$answers === [910 => 'A boundary is a limit you set.']
        && $row->state === 'done' && $row->verdict === 'answer' && $row->feedback === 'A boundary is a limit you set.' && (int)$row->costmicros === 8000 && $sent === []);
    $last = end($asked);
    check('from the lesson and the talk around it, with no names', $last['_signed'] === true && $last['mode'] === 'comment' && $last['work'] === 'What is a boundary?'
        && $last['thread'] === "A classmate: I wondered too.\n\nYou: It is a limit." && str_contains($last['place']['content'], 'Borrowed Hoodie')
        && !str_contains(json_encode($last), 'Ayesha'));
    $talk::$around = array_fill(0, 9, ['who' => 'classmate', 'content' => str_repeat('é', 1500), 'after' => false]);
    work::again($row);
    run_last();
    $last = end($asked);
    check('a long talk is cut to what the service takes, by whole comments', text::units($last['thread']) <= \local_ignite_sol\answering::THREAD
        && substr_count($last['thread'], 'A classmate: ') === 3);
    $talk::$around = [];

    // A comment that needs a person.
    reset_world();
    $talk::$answers = [];
    $comment(911, 'The video does not open.')->state = 'visible';
    work::queue('answer', 911, 5, 11, 481);
    service(['verdict' => 'person', 'answer' => 'I have asked the Ignite team to look at the video.']);
    $row = run_last();
    check('Sol says it has asked the team, and the comment goes to the queue', $row->state === 'review' && $row->note === 'help' && $row->verdict === 'person'
        && $talk::$answers === [911 => 'I have asked the Ignite team to look at the video.']);
    check('staff get the same notice as for handed-in work', count($sent) === 1 && $sent[0]->name === 'review' && (int)$sent[0]->userto->id === 2
        && str_contains($sent[0]->fullmessage, 'Answer to a Comment') && str_contains($sent[0]->fullmessage, 'Sol thinks a person should answer it')
        && !str_contains($sent[0]->fullmessage, 'video'));
    $USER = (object)['id' => 6, 'country' => 'US'];
    work::decide($row, false);
    check('staff clear it when it is dealt with, and the comment stays where it is', work_row((int)$row->id)->state === 'done'
        && $DB->get_field('local_ignite_comments', 'state', ['id' => 911]) === 'visible');
    $USER = (object)['id' => 2, 'country' => ''];
    $comment(912, 'My marks are wrong')->state = 'visible';
    work::queue('answer', 912, 5, 11, 481);
    service(['verdict' => 'person']);
    run_last();
    check('a problem that asks nothing gets no reply, and still goes to a person', !isset($talk::$answers[912]) && work_row((int)$DB->get_field('local_ignite_sol_work', 'id', ['kind' => 'answer', 'itemid' => 912]))->state === 'review'
        && work_row((int)$DB->get_field('local_ignite_sol_work', 'id', ['kind' => 'answer', 'itemid' => 912]))->feedback === '');
    $comment(913, 'ok thanks', 912)->state = 'visible';
    work::queue('answer', 913, 5, 11, 481);
    service(['verdict' => 'skip']);
    $row = run_last();
    check('a thank-you gets no reply', !isset($talk::$answers[913]) && $row->state === 'done' && $row->verdict === 'skip');

    // A comment that is unhappy with Sol or AI is gathered for staff.
    reset_world();
    $talk::$answers = [];
    $comment(920, 'Why are you answering? Let others talk.')->state = 'visible';
    work::queue('answer', 920, 5, 11, 481);
    service(['verdict' => 'skip', 'aboutAi' => true]);
    $row = run_last();
    check('a complaint about AI waits in its list, with no reply and no notice', $row->state === 'review' && $row->note === work::ABOUT_AI && $row->verdict === 'skip'
        && !isset($talk::$answers[920]) && $sent === []);
    check('and classmates still see it', $DB->get_field('local_ignite_comments', 'state', ['id' => 920]) === 'visible');
    $USER = (object)['id' => 6, 'country' => 'US'];
    work::decide($row, false);
    check('it can still be found once it is dealt with', work_row((int)$row->id)->state === 'done' && work_row((int)$row->id)->note === work::ABOUT_AI
        && $DB->get_field('local_ignite_comments', 'state', ['id' => 920]) === 'visible');
    $USER = (object)['id' => 2, 'country' => ''];
    $comment(921, 'I hate this AI. What is a boundary?')->state = 'visible';
    work::queue('answer', 921, 5, 11, 481);
    service(['verdict' => 'answer', 'answer' => 'A boundary is a limit you set.', 'aboutAi' => true]);
    $row = run_last();
    check('one that also asks something is answered and gathered', $row->state === 'review' && $row->note === work::ABOUT_AI && isset($talk::$answers[921]) && $sent === []);
    $comment(922, 'The AI marked me wrong, fix my mark')->state = 'visible';
    work::queue('answer', 922, 5, 11, 481);
    service(['verdict' => 'person', 'aboutAi' => true]);
    $row = run_last();
    check('one that needs a person is gathered, and staff are told', $row->state === 'review' && $row->note === work::ABOUT_AI && count($sent) === 1
        && str_contains($sent[0]->fullmessage, $string['note_aboutai']));

    // Comments Sol leaves alone.
    reset_world();
    $talk::$answers = [];
    service(['verdict' => 'answer', 'answer' => 'Hello.']);
    $comment(914, 'Is this open?')->state = 'visible';
    $talk::$around = [['who' => 'team', 'content' => 'Yes, it is.', 'after' => true]];
    work::queue('answer', 914, 5, 11, 481);
    check('one the team has answered', run_last()->note === 'answered' && $asked === []);
    $talk::$around = [['who' => 'team', 'content' => 'Welcome to week 1.', 'after' => false]];
    $comment(915, 'Thank you! What is week 2 about?')->state = 'visible';
    work::queue('answer', 915, 5, 11, 481);
    run_last();
    check('but not one that follows what the team wrote', isset($talk::$answers[915]));
    $talk::$around = [];
    $asked = [];
    $talk::$developers = [5 => true];
    $comment(916, 'I made this lesson.')->state = 'visible';
    work::queue('answer', 916, 5, 11, 481);
    check('one by a course developer', run_last()->note === 'answered' && $asked === []);
    $talk::$developers = [];
    $comment(917, 'Never mind.')->state = 'hidden';
    work::queue('answer', 917, 5, 11, 481);
    check('one classmates cannot see', run_last()->note === 'gone' && $asked === []);
    $comment(918, 'What is a limit?')->state = 'visible';
    work::queue('answer', 918, 5, 11, 481);
    service(['verdict' => 'answer', 'answer' => 'To the old words.'], static function () use ($DB): void {
        $DB->set_field('local_ignite_comments', 'state', 'held', ['id' => 918]);
    });
    check('one that changed while Sol was writing: it is checked again first', run_last()->note === 'gone' && !isset($talk::$answers[918]));
    $DB->set_field('local_ignite_comments', 'state', 'visible', ['id' => 918]);
    work::queue('answer', 918, 5, 11, 481);
    service(['verdict' => 'answer', 'answer' => 'To the old words.'], static function () use ($DB): void {
        $DB->set_field('local_ignite_comments', 'content', 'What is a rule?', ['id' => 918]);
    });
    $row = run_last();
    check('and if the new words are through already, Sol starts over with them', $row->state === 'queued' && !isset($talk::$answers[918]) && count(\core\task\manager::$queued) === 1);
    $config['answers'] = 0;
    $sent = [];
    $row = run_last();
    check('switched off meanwhile, it waits for nobody', $row->state === 'done' && $row->note === 'off' && $sent === []);
    $config['answers'] = 1;

    // Sol let a comment through and only then reads that its writer may be in danger.
    reset_world();
    $talk::$answers = [];
    $comment(919, 'He gets angry when I am home late.');
    work::queue('comment', 919, 5, 11, 481);
    service(['verdict' => 'approve']);
    $first = run_last();
    service(['verdict' => 'person', 'concern' => 'urgent', 'answer' => 'Thank you for saying this. An adult at Ignite will read it.']);
    $row = run_last();
    $kept = $DB->get_record('local_ignite_comments', ['id' => 919]);
    $first = work_row((int)$first->id);
    check('it is hidden, and nothing is posted for the class', $kept->state === 'hidden' && $kept->reason === 'Thank you for saying this. An adult at Ignite will read it.'
        && $talk::$answers === [] && $row->state === 'done' && $row->note === 'hidden');
    check('it waits for a person where hidden comments do', $first->state === 'review' && $first->note === 'concern' && $first->concern === 'urgent' && $first->verdict === 'revise');
    $tolead = array_values(array_filter($sent, static fn($message) => $message->name === 'safeguarding'));
    $tostudent = array_values(array_filter($sent, static fn($message) => (int)$message->userto->id === 5));
    check('the safeguarding lead is told and the student gets local help', count($tolead) === 1 && str_contains($tolead[0]->fullmessage, 'He gets angry')
        && count($tostudent) === 1 && str_contains($tostudent[0]->fullmessage, '1099'));
    $USER = (object)['id' => 6, 'country' => 'US'];
    work::decide($first, true);
    $USER = (object)['id' => 2, 'country' => ''];
    $sent = [];
    $row = run_last();
    check('once a person has chosen to show it, Sol does not hide it again', $row->note === 'answered' && $sent === []
        && $DB->get_field('local_ignite_comments', 'state', ['id' => 919]) === 'visible' && $talk::$answers === []);
    unset($config['answers']);

    // The high school forum, which belongs to no course.
    reset_world();
    check('Sol reads the high school forum only while it is switched on', !work::enabled('community', SITEID));
    \local_ignite_forum\board::$on = true;
    check('and then without a course on the list', work::enabled('community', SITEID) && !work::enabled('moderation', SITEID));
    work::queue('spark', 950, 5, SITEID, 0);
    service(['verdict' => 'revise', 'flag' => 'contact', 'answer' => 'Please keep the chat here.']);
    $row = run_last();
    check('what a post was stopped for reaches the forum', $row->state === 'done' && $row->verdict === 'revise' && $row->note === 'contact');
    work::queue('spark', 951, 5, SITEID, 0);
    service(['verdict' => 'approve', 'flag' => 'something else']);
    check('a flag Sol does not know is dropped', run_last()->note === '');
    work::queue('spark', 952, 5, SITEID, 0);
    service(['status' => 'refused']);
    $sent = [];
    $row = run_last();
    check('what Sol cannot settle goes to the forum\'s own page, not to Sol\'s list', $row->state === 'done' && \local_ignite_forum\guard::$stuck === [[952, 'refused']] && $sent === []);
    \local_ignite_forum\board::$on = false;
    work::queue('spark', 953, 5, SITEID, 0);
    run_last();
    check('switched off meanwhile, a post waits for an adult', end(\local_ignite_forum\guard::$stuck) === [953, 'off']);

    // Sol's memory. The real tables are checked in a copy of Moodle (tests/moodle/sol-memory.php); here, the switches.
    reset_world();
    $preferences['local_ignite_sol_notice'] = 1;
    $before = $USER;
    $USER = (object)['id' => 5, 'country' => 'PK'];
    $memory = ['mode' => 'ask', 'message' => 'How am I doing?', 'selection' => '', 'draft' => '', 'hintlevel' => 1, 'language' => '', 'thread' => 0];
    service(['answer' => 'Hello.']);
    $config['dailylimit'] = 0;
    chat::ask(context_module::$all[481], $memory);
    check('with the switch off, nothing about progress is sent', ($asked[0]['progress'] ?? '') === '');
    check('with the switch off, past chats stay closed', \local_ignite_sol\past::chats(11, 5) === [] && \local_ignite_sol\past::open(1000, 11, 5) === []);
    $config['progress'] = 1;
    check('switching progress on asks for the new notice', !access::acknowledged() && access::notice() === access::NOTICE_VERSION + 1
        && chat::ask(context_module::$all[481], $memory)['status'] === 'needsack');
    $config['progress'] = 0;
    check('switching it off again does not', access::acknowledged());

    // What Sol is told about its own feedback. It once got the first 400 characters, read "add a positioning map" as "add a position",
    // and sent a student the wrong way. The tables here know no times, so the highest id stands for the newest.
    $passed = new ReflectionMethod(\local_ignite_sol\progress::class, 'feedback');
    $three = new course_modinfo();
    $three->cms = [696 => new cm_info(696, 'assign', 1, 'Market Research Report'), 697 => new cm_info(697, 'assign', 2, 'Logo'), 698 => new cm_info(698, 'assign', 3, 'Email')];
    $gave = static fn(int $id, int $cmid, string $told) => $DB->put('local_ignite_sol_work', ['id' => $id, 'kind' => 'assign', 'itemid' => $id, 'userid' => 5,
        'courseid' => 11, 'cmid' => $cmid, 'state' => 'done', 'verdict' => 'revise', 'note' => '', 'feedback' => $told, 'concern' => 'none', 'timemodified' => 1]);
    $lengthy = str_repeat('You asked real people. ', 110) . "\n\nFirst, add a positioning map. Second, add the four Ps.";
    $gave(850, 696, $lengthy);
    $told = $passed->invoke(null, 11, $three, 5, 0);
    check('feedback as long as Sol writes it reaches the chat whole', str_contains($told, 'add a positioning map. Second, add the four Ps.') && !str_contains($told, 'Cut short'));
    $gave(860, 697, str_repeat('A clear logo. ', 40) . 'Add a second color.');
    $told = $passed->invoke(null, 11, $three, 5, 0);
    check('the newest is whole, and another one says that it was cut', str_contains($told, 'Add a second color.') && !str_contains($told, 'positioning map') && substr_count($told, 'Cut short here') === 1);
    $gave(840, 696, 'An older try at the report.');
    $told = $passed->invoke(null, 11, $three, 5, 696);
    check('on an assignment\'s own page its feedback is the whole one, the latest try first', str_contains($told, 'Second, add the four Ps.') && !str_contains($told, 'Add a second color.')
        && strpos($told, 'four Ps') < strpos($told, 'older try') && strpos($told, 'older try') < strpos($told, 'Logo'));
    foreach ([841, 842, 843] as $id) {
        $gave($id, 698, str_repeat('é', 4000));
    }
    check('and the most there can be still leaves room for the rest of the progress', text::units($passed->invoke(null, 11, $three, 5, 698)) < \local_ignite_sol\progress::MAX - 500);

    // Someone who accepted the site's agreement about Sol when signing up is not asked to read the same thing again.
    $preferences = [];
    $config['progress'] = 1;
    $DB->put('tool_policy', ['id' => 3, 'currentversionid' => 6]);
    $DB->put('tool_policy_versions', ['id' => 5, 'name' => access::AGREEMENT]);
    $DB->put('tool_policy_versions', ['id' => 6, 'name' => access::AGREEMENT]);
    $DB->put('tool_policy_acceptances', ['id' => 1, 'policyversionid' => 6, 'userid' => 6, 'status' => 1]);
    $DB->put('tool_policy_acceptances', ['id' => 2, 'policyversionid' => 5, 'userid' => 5, 'status' => 1]);
    $CFG->sitepolicyhandler = 'tool_policy';
    check('an older agreement, or someone else’s, does not stand in for the notice', !access::acknowledged());
    $DB->put('tool_policy_acceptances', ['id' => 3, 'policyversionid' => 6, 'userid' => 5, 'status' => 0]);
    check('nor does one that was declined', !access::acknowledged());
    $DB->tables['tool_policy_acceptances'][3]->status = 1;
    check('the agreement made when signing up stands in for the notice', access::acknowledged() && access::notice() === access::AGREEMENT_COVERS);
    $config['progress'] = 0;
    check('and Sol answers them', chat::ask(context_module::$all[481], $memory)['status'] === 'ok');
    $config['progress'] = 1;
    $DB->tables['tool_policy_versions'][6]->name = 'Privacy Notice';
    check('an agreement about something else does not', !access::acknowledged());
    $DB->tables['tool_policy_versions'][6]->name = access::AGREEMENT;
    unset($CFG->sitepolicyhandler);
    check('without the site’s agreements Sol shows its own notice', !access::acknowledged());
    $config['progress'] = 0;
    $preferences['local_ignite_sol_notice'] = 1;
    $config['pastchats'] = 1;
    $DB->put('local_ignite_sol_msg', ['id' => 70, 'thread' => 70, 'courseid' => 11, 'userid' => 5, 'mode' => 'draft', 'question' => 'My long draft',
        'selection' => null, 'answer' => 'Good.', 'concern' => 'none', 'status' => 'ok']);
    $opened = \local_ignite_sol\past::open(70, 11, 5);
    check('a student opens their own chat, and a draft is not repeated', $opened === [['mode' => 'draft', 'text' => '', 'answer' => 'Good.']]);
    check('nobody opens it as another student or from another course', \local_ignite_sol\past::open(70, 11, 6) === []
        && \local_ignite_sol\past::open(70, 12, 5) === []);
    $DB->put('local_ignite_sol_msg', ['id' => 71, 'thread' => 70, 'courseid' => 11, 'userid' => 5, 'mode' => 'ask', 'question' => 'I feel sad',
        'selection' => null, 'answer' => 'I am sorry.', 'concern' => 'support', 'status' => 'ok']);
    check('a chat with a worry in it stays closed on a phone others may use', \local_ignite_sol\past::open(70, 11, 5) === []);
    unset($DB->tables['local_ignite_sol_msg'][71]);
    \local_ignite_sol\memory::choose(false);
    check('a student who turns Sol\'s memory off has their past chats closed', \local_ignite_sol\past::open(70, 11, 5) === []
        && \local_ignite_sol\past::chats(11, 5) === []);
    \local_ignite_sol\memory::choose(true);
    check('and open again when they turn it on', count(\local_ignite_sol\past::open(70, 11, 5)) === 1);
    $config['pastchats'] = 0;
    check('there is no switch when staff have both parts off', !\local_ignite_sol\memory::offered());
    $config['progress'] = 1;
    check('and there is with either on', \local_ignite_sol\memory::offered());
    unset($config['pastchats'], $config['progress'], $preferences['local_ignite_sol_memory']);
    $USER = $before;

    // The Sol tab and the queue sort what waits for a person into assignments and everything written for others to read.
    $both = \local_ignite_sol\work::attention();
    check('the lists for comments and assignments are the "Needs a Person" list, split in two',
        str_starts_with(\local_ignite_sol\work::attention('assignments'), "$both AND w.kind = 'assign' AND NOT (") && str_ends_with(\local_ignite_sol\work::attention('ai'), "w.note = 'ai')") && \local_ignite_sol\work::attention('comments') === "$both AND w.kind <> 'assign' AND w.note <> 'aboutai'"
        && \local_ignite_sol\work::attention('aboutai') === "$both AND w.note = 'aboutai'"
        && \local_ignite_sol\work::attention('attention') === $both);

    // Sol checks a comment and then answers it. When both wait for a person, one card stands for both. The condition runs in a real database.
    $sql = new \PDO('sqlite::memory:');
    $sql->setAttribute(\PDO::ATTR_ERRMODE, \PDO::ERRMODE_EXCEPTION);
    $sql->exec('CREATE TABLE work (id INTEGER, kind TEXT, itemid INTEGER, state TEXT, verdict TEXT, note TEXT, concern TEXT, decidedby INTEGER)');
    $listed = static function (string $which, array ...$rows) use ($sql): array {
        $sql->exec('DELETE FROM work');
        foreach ($rows as $row) {
            $sql->prepare('INSERT INTO work VALUES (?, ?, ?, ?, ?, ?, ?, ?)')->execute($row);
        }
        return array_map('intval', $sql->query('SELECT w.id FROM work w WHERE '
            . str_replace('{local_ignite_sol_work}', 'work', work::attention($which)) . ' ORDER BY w.id')->fetchAll(\PDO::FETCH_COLUMN));
    };
    $flagged = [1, 'comment', 41, 'done', 'approve', '', 'support', 0];
    check('a flagged comment whose answer waits too is one card, the answer', $listed('comments', $flagged, [2, 'answer', 41, 'review', 'person', 'help', 'support', 0]) === [2]
        && $listed('', $flagged, [2, 'answer', 41, 'review', 'person', 'help', 'none', 0]) === [2]
        && $listed('comments', $flagged, [2, 'answer', 41, 'done', 'answer', '', 'support', 0]) === [2]);
    check('a flagged comment keeps its card when nothing else shows it', $listed('comments', $flagged) === [1]
        && $listed('comments', $flagged, [2, 'answer', 41, 'done', 'answer', '', 'none', 0]) === [1]
        && $listed('comments', $flagged, [2, 'answer', 41, 'queued', '', '', 'none', 0]) === [1]
        && $listed('comments', $flagged, [2, 'answer', 42, 'review', 'person', 'help', 'none', 0]) === [1, 2]);
    check('a worry is not left to the list about AI, which nobody has to act on', $listed('comments', $flagged, [2, 'answer', 41, 'review', 'skip', 'aboutai', 'none', 0]) === [1]);
    check('a comment Sol hid keeps its card and its buttons', $listed('comments', [1, 'comment', 41, 'done', 'revise', '', 'support', 0], [2, 'answer', 41, 'review', 'person', 'help', 'none', 0]) === [1, 2]
        && $listed('comments', [1, 'comment', 41, 'review', 'revise', 'concern', 'urgent', 0], [2, 'answer', 41, 'review', 'person', 'help', 'none', 0]) === [1, 2]);

    // The list of everything has each comment once.
    $all = static function (array ...$rows) use ($sql): array {
        $sql->exec('DELETE FROM work');
        foreach ($rows as $row) {
            $sql->prepare('INSERT INTO work VALUES (?, ?, ?, ?, ?, ?, ?, ?)')->execute($row);
        }
        return array_map('intval', $sql->query('SELECT w.id FROM work w WHERE ' . str_replace('{local_ignite_sol_work}', 'work', work::everything())
            . ' ORDER BY w.id')->fetchAll(\PDO::FETCH_COLUMN));
    };
    $passed = [1, 'comment', 41, 'done', 'approve', '', 'none', 0];
    check('a comment that passed is listed once, with what Sol did about it', $all($passed, [2, 'answer', 41, 'done', 'skip', '', 'none', 0]) === [2]
        && $all($passed, [2, 'answer', 41, 'review', 'person', 'help', 'none', 0]) === [2]
        && $all($flagged, [2, 'answer', 41, 'review', 'person', 'help', 'support', 0]) === [2]);
    check('a comment stays listed while its answer says nothing', $all($passed) === [1] && $all($passed, [2, 'answer', 41, 'queued', '', '', 'none', 0]) === [1, 2]
        && $all($passed, [2, 'answer', 41, 'done', '', 'off', 'none', 0]) === [1, 2]);
    check('one that Sol hid or flagged is never folded away with it', $all([1, 'comment', 41, 'done', 'revise', '', 'none', 0], [2, 'answer', 41, 'done', 'answer', '', 'none', 0]) === [1, 2]
        && $all($flagged, [2, 'answer', 41, 'done', 'answer', '', 'none', 0]) === [1, 2]);
    $settled = [1, 'comment', 41, 'done', 'approve', '', 'support', 2];
    check('one with a worry is listed once when a person has settled it and its answer', $all($settled, [2, 'answer', 41, 'done', 'answer', '', 'support', 2]) === [2]);
    check('and twice when the answer does not show that worry, or the comment still waits', $all($settled, [2, 'answer', 41, 'done', 'answer', '', 'none', 2]) === [1, 2]
        && $all($flagged, [2, 'answer', 41, 'done', 'answer', '', 'support', 2]) === [1, 2]);
    check('work and forum posts are all listed', $all([1, 'assign', 41, 'done', 'complete', '', 'none', 0], [2, 'forum', 41, 'done', 'approve', '', 'none', 0], [3, 'answer', 41, 'done', 'answer', '', 'none', 0]) === [1, 2, 3]);

    reset_world();
    $before = $USER;
    $put = static function (int $id, string $kind, array $with) use ($DB): \stdClass {
        $DB->put('local_ignite_sol_work', $with + ['id' => $id, 'kind' => $kind, 'itemid' => 41, 'userid' => 5, 'courseid' => 11, 'cmid' => 481,
            'state' => 'done', 'verdict' => '', 'note' => '', 'feedback' => '', 'concern' => 'none', 'decidedby' => 0]);
        return work_row($id);
    };
    $USER = (object)['id' => 6, 'country' => 'US'];
    $put(801, 'comment', ['verdict' => 'approve', 'concern' => 'support']);
    $answer = $put(802, 'answer', ['state' => 'review', 'verdict' => 'person', 'note' => 'help']);
    check('the card of the answer carries the worry about the comment', work::shared($answer)?->concern === 'support' && work::shared(work_row(801)) === null);
    work::decide($answer, false);
    check('one Mark as Done clears both, and the comment stays with the class', (int)work_row(801)->decidedby === 6 && (int)work_row(802)->decidedby === 6
        && work_row(801)->state === 'done' && work_row(801)->verdict === 'approve' && work_row(801)->concern === 'support');
    $put(801, 'comment', ['verdict' => 'approve', 'concern' => 'support']);
    work::decide($put(802, 'answer', ['state' => 'review', 'verdict' => 'skip', 'note' => work::ABOUT_AI]), false);
    check('clearing a complaint about AI does not clear a worry', (int)work_row(801)->decidedby === 0 && (int)work_row(802)->decidedby === 6);
    $put(801, 'comment', ['verdict' => 'revise', 'concern' => 'support']);
    work::decide($put(802, 'answer', ['state' => 'review', 'verdict' => 'person', 'note' => 'help']), false);
    check('nor does clearing an answer settle a comment Sol hid', (int)work_row(801)->decidedby === 0);
    $USER = $before;

    // Labels that pages build from a name: a missing one shows as a warning on a staff page.
    $needed = array_merge(
        array_map(static fn($key) => 'mode_' . $key, \local_ignite_sol\chat::MODES),
        array_map(static fn($key) => 'ui_' . $key, \local_ignite_sol\panel::TEXT),
        array_map(static fn($key) => 'missing_' . $key, ['backend', 'courses', 'cohort', 'lead', 'help', 'timedposts']),
        array_map(static fn($key) => 'note_' . $key, ['service', 'budget', 'off', 'unreadable', 'refused', 'concern', 'unsure', 'second',
            'setup', 'locked', 'files', 'onepost', 'closed', 'gone', 'marked', 'help', 'answered', 'hidden', 'ai', 'asked', 'aboutai']),
        ['state_queued', 'state_review', 'state_done', 'verdict_complete', 'verdict_revise', 'verdict_approve', 'verdict_answer', 'verdict_person', 'verdict_skip',
            'kind_assign', 'kind_forum', 'kind_comment', 'kind_answer', 'kind_spark'],
        ['tab_assignments', 'tab_comments', 'tab_campfire', 'intro_attention', 'intro_assignments', 'intro_ai', 'intro_comments', 'intro_aboutai', 'intro_all',
            'act_grade', 'act_show', 'act_keep', 'act_done', 'act_back', 'act_back_sure', 'act_fine', 'act_again', 'act_open_work', 'act_open_post', 'act_open_comment',
            'why_asked', 'queue', 'queue_told', 'queue_handed', 'queue_wrote', 'queue_when', 'queue_none', 'queue_hidden', 'queue_person', 'queue_saved', 'queue_changed',
            'queue_comments', 'queue_assignments', 'queue_ai', 'queue_aboutai', 'queue_all', 'panel', 'panel_campfire', 'panel_all', 'panel_more', 'panel_settings',
            'teachers', 'marking', 'marking_intro', 'marking_courses', 'marking_everything', 'marking_none', 'marking_when', 'marking_work',
            'marking_open', 'marking_sol', 'marking_again', 'marking_asked', 'ask', 'ask_what', 'ask_first', 'ask_yes', 'ask_no', 'ask_done', 'ask_none']);
    $absent = array_values(array_filter($needed, static fn($key) => !isset($string[$key])));
    check('every label a page asks for by name exists' . ($absent ? ' (missing: ' . implode(', ', $absent) . ')' : ''), $absent === []);

    // 17. The copy of the panel's words in the preview page is current.
    $preview = @file_get_contents(__DIR__ . '/../moodle/preview/sol/index.html');
    if ($preview !== false && preg_match('~<script type="application/json" id="ignite-sol-data">(.*?)</script>~s', $preview, $match)) {
        $shown = json_decode($match[1], true)['text'] ?? [];
        $current = [];
        foreach (\local_ignite_sol\panel::TEXT as $key) {
            $current[$key] = get_string('ui_' . $key, 'local_ignite_sol', \local_ignite_sol\task\cleanup::days());
        }
        check('the preview page shows the current words', $shown === $current);
    }

    if ($failures) {
        echo "FAILED " . count($failures) . " of $checks checks:\n - " . implode("\n - ", $failures) . "\n";
        exit(1);
    }
    echo "ok: $checks checks\n";
}
