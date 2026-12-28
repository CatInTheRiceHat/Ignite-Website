<?php
// Checks the Ignite comments plugin without a Moodle site: the plugin's own classes run against small stand-ins for the
// Moodle functions they call. Its two tables are built from db/install.xml in an in-memory SQLite database, so the SQL
// it sends is really run. Sol is a stand-in that notes what it is asked to check. Run with: php tests/ignite-comments.php
namespace core\event {
    class base {
        public int $objectid = 0;
    }
    final class user_deleted extends base {
    }
    final class course_module_deleted extends base {
    }
    final class course_deleted extends base {
    }
}

namespace core\hook\output {
    final class before_footer_html_generation {
        public string $html = '';
        public function add_html(string $html): void {
            $this->html .= $html;
        }
    }
}

namespace core_user {
    final class fields {
        public static function get_picture_fields(): array {
            return ['id', 'picture', 'firstname', 'lastname', 'imagealt', 'email'];
        }
    }
}

namespace core_external {
    class external_value {
        public function __construct(public string $type, public string $desc = '', public int $required = VALUE_REQUIRED, public $default = null) {
        }
    }
    class external_single_structure {
        public function __construct(public array $keys, public string $desc = '', public int $required = VALUE_REQUIRED) {
        }
    }
    final class external_function_parameters extends external_single_structure {
    }
    final class external_multiple_structure {
        public function __construct(public $content, public string $desc = '', public int $required = VALUE_REQUIRED, public $default = null) {
        }
    }
    abstract class external_api {
        /** The contexts Moodle was asked to check the person may be in. */
        public static array $validated = [];
        public static function validate_parameters(external_function_parameters $description, array $params): array {
            return \fit($description, $params, 'parameters');
        }
        public static function validate_context(\context $context): void {
            self::$validated[] = (int)$context->id;
        }
    }
}

namespace local_ignite_sol {
    /** Sol's queue, as far as the comments plugin sees it. */
    final class work {
        public static array $courses = [17];
        public static array $queued = [];
        public static bool $answers = false;
        public static function enabled(string $what, int $courseid): bool {
            return ($what === 'moderation' || ($what === 'answers' && self::$answers)) && in_array($courseid, self::$courses, true);
        }
        public static function queue(string $kind, int $itemid, int $userid, int $courseid, int $cmid): void {
            self::$queued[] = [$kind, $itemid, $userid, $courseid, $cmid];
        }
    }
    final class moderation {
        public static function comment(\stdClass $work): array {
            return [];
        }
    }
    final class answering {
    }
}

namespace {
    if (PHP_SAPI !== 'cli') {
        exit(1);
    }
    define('MOODLE_INTERNAL', true);
    define('SITEID', 1);
    define('HOURSECS', 3600);
    define('IGNORE_MISSING', 0);
    define('MUST_EXIST', 2);
    define('SQL_PARAMS_NAMED', 1);
    define('SQL_PARAMS_QM', 2);
    define('CONTEXT_MODULE', 70);
    define('CAP_ALLOW', 1);
    define('RISK_SPAM', 16);
    define('RISK_PERSONAL', 8);
    define('MATURITY_BETA', 100);
    define('PARAM_INT', 'int');
    define('PARAM_ALPHA', 'alpha');
    define('PARAM_RAW', 'raw');
    define('PARAM_BOOL', 'bool');
    define('VALUE_DEFAULT', 0);
    define('VALUE_REQUIRED', 1);
    define('VALUE_OPTIONAL', 2);

    $dir = __DIR__ . '/../moodle/local/ignite_comments';
    $string = [];
    require $dir . '/lang/en/local_ignite_comments.php';
    spl_autoload_register(static function (string $class) use ($dir): void {
        if (str_starts_with($class, 'local_ignite_comments\\')) {
            require $dir . '/classes/' . str_replace('\\', '/', substr($class, 22)) . '.php';
        }
    });

    class moodle_exception extends Exception {
        public function __construct(public string $errorcode, public string $module = '') {
            parent::__construct($errorcode);
        }
    }
    final class coding_exception extends moodle_exception {
    }
    final class dml_exception extends moodle_exception {
    }
    final class invalid_parameter_exception extends moodle_exception {
    }

    /** Moodle's database calls, as far as the plugin uses them, run on SQLite. Values come back as text, as Moodle's do. */
    final class sqlite_db {
        private PDO $pdo;
        private int $unique = 0;

        public function __construct() {
            $this->pdo = new PDO('sqlite::memory:');
            $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            $this->pdo->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true);
        }
        /** Make the tables an install.xml describes, with its indexes. Returns their names. */
        public function build(string $file): array {
            $made = [];
            foreach (simplexml_load_file($file)->TABLES->TABLE as $table) {
                $columns = [];
                foreach ($table->FIELDS->FIELD as $field) {
                    if ((string)$field['SEQUENCE'] === 'true') {
                        $columns[] = $field['NAME'] . ' INTEGER PRIMARY KEY AUTOINCREMENT';
                        continue;
                    }
                    $columns[] = $field['NAME'] . ((string)$field['TYPE'] === 'int' ? ' INTEGER' : ' TEXT')
                        . ((string)$field['NOTNULL'] === 'true' ? ' NOT NULL' : '')
                        . (isset($field['DEFAULT']) ? ' DEFAULT ' . $this->pdo->quote((string)$field['DEFAULT']) : '');
                }
                $this->pdo->exec("CREATE TABLE {$table['NAME']} (" . implode(', ', $columns) . ')');
                foreach ($table->INDEXES->INDEX as $index) {
                    $this->pdo->exec('CREATE ' . ((string)$index['UNIQUE'] === 'true' ? 'UNIQUE ' : '')
                        . "INDEX {$table['NAME']}_{$index['NAME']} ON {$table['NAME']} ({$index['FIELDS']})");
                }
                $made[] = (string)$table['NAME'];
            }
            return $made;
        }
        /** Run SQL as Moodle would: every named value must be given, and none may be used twice. */
        public function exec(string $sql, array $params = []): PDOStatement {
            $sql = preg_replace('/\{(\w+)\}/', '$1', $sql);
            preg_match_all('/(?<![:\w]):([a-z]\w*)/i', $sql, $named);
            if ($named[1]) {
                if (count($named[1]) !== count(array_unique($named[1]))) {
                    throw new dml_exception('duplicateparaminsql');
                }
                $bound = [];
                foreach ($named[1] as $name) {
                    if (!array_key_exists($name, $params)) {
                        throw new dml_exception('missingkeyinsql');
                    }
                    $bound[$name] = $params[$name];
                }
                $params = $bound;
            } else if (count($params) !== substr_count($sql, '?')) {
                throw new dml_exception('invalidqueryparam');
            }
            try {
                $statement = $this->pdo->prepare($sql);
                $statement->execute($named[1] ? $params : array_values($params));
            } catch (PDOException $error) {
                throw new dml_exception($error->getMessage());
            }
            return $statement;
        }
        private function where(array $conditions): array {
            $parts = [];
            $params = [];
            foreach ($conditions as $field => $value) {
                $parts[] = $value === null ? "$field IS NULL" : "$field = ?";
                if ($value !== null) {
                    $params[] = $value;
                }
            }
            return [$parts ? implode(' AND ', $parts) : '1 = 1', $params];
        }
        public function get_in_or_equal($items, int $type = SQL_PARAMS_QM, string $prefix = 'param'): array {
            $params = [];
            foreach (array_values((array)$items) as $item) {
                $params[$prefix . (++$this->unique)] = $item;
            }
            if (!$params || $type !== SQL_PARAMS_NAMED) {
                throw new coding_exception('get_in_or_equal: this stand-in takes a list with something in it, by name');
            }
            $names = array_map(static fn(string $name): string => ':' . $name, array_keys($params));
            return [count($names) === 1 ? '= ' . $names[0] : 'IN (' . implode(', ', $names) . ')', $params];
        }
        public function get_records_sql(string $sql, ?array $params = null, int $from = 0, int $num = 0): array {
            if ($from || $num) {
                $sql .= ' LIMIT ' . ($num ?: -1) . ' OFFSET ' . $from;
            }
            $rows = [];
            foreach ($this->exec($sql, $params ?? [])->fetchAll(PDO::FETCH_ASSOC) as $row) {
                $rows[reset($row)] = (object)$row;
            }
            return $rows;
        }
        public function get_records_select(string $table, string $select, ?array $params = null, string $sort = '', string $fields = '*',
                int $from = 0, int $num = 0): array {
            return $this->get_records_sql("SELECT $fields FROM $table" . ($select === '' ? '' : " WHERE $select")
                . ($sort === '' ? '' : " ORDER BY $sort"), $params, $from, $num);
        }
        public function get_records(string $table, ?array $conditions = null, string $sort = '', string $fields = '*', int $from = 0, int $num = 0): array {
            [$where, $params] = $this->where($conditions ?? []);
            return $this->get_records_select($table, $where, $params, $sort, $fields, $from, $num);
        }
        public function get_records_list(string $table, string $field, array $values, string $sort = '', string $fields = '*'): array {
            return $values ? $this->get_records_select($table, "$field IN (" . implode(', ', array_fill(0, count($values), '?')) . ')',
                array_values($values), $sort, $fields) : [];
        }
        public function get_records_select_menu(string $table, string $select, ?array $params = null, string $sort = '', string $fields = '*'): array {
            $menu = [];
            foreach ($this->get_records_select($table, $select, $params, $sort, $fields) as $key => $row) {
                $row = array_values((array)$row);
                $menu[$key] = $row[1];
            }
            return $menu;
        }
        public function get_record(string $table, array $conditions, string $fields = '*', int $strictness = IGNORE_MISSING) {
            $rows = $this->get_records($table, $conditions, '', $fields, 0, 1);
            if (!$rows && $strictness === MUST_EXIST) {
                throw new dml_exception('invalidrecord');
            }
            return $rows ? reset($rows) : false;
        }
        public function get_field(string $table, string $return, array $conditions, int $strictness = IGNORE_MISSING) {
            $row = $this->get_record($table, $conditions, $return, $strictness);
            return $row ? $row->$return : false;
        }
        public function get_fieldset_select(string $table, string $return, string $select, ?array $params = null): array {
            return $this->exec("SELECT $return FROM $table WHERE $select", $params ?? [])->fetchAll(PDO::FETCH_COLUMN);
        }
        public function set_field(string $table, string $field, $value, array $conditions): bool {
            [$where, $params] = $this->where($conditions);
            $this->exec("UPDATE $table SET $field = ? WHERE $where", array_merge([$value], $params));
            return true;
        }
        public function insert_record(string $table, stdClass $row): int {
            $values = array_diff_key((array)$row, ['id' => 0]);
            $this->exec("INSERT INTO $table (" . implode(', ', array_keys($values)) . ') VALUES ('
                . implode(', ', array_fill(0, count($values), '?')) . ')', array_values($values));
            return (int)$this->pdo->lastInsertId();
        }
        public function update_record(string $table, stdClass $row): bool {
            $values = array_diff_key((array)$row, ['id' => 0]);
            $this->exec("UPDATE $table SET " . implode(', ', array_map(static fn(string $field): string => "$field = ?", array_keys($values)))
                . ' WHERE id = ?', array_merge(array_values($values), [$row->id]));
            return true;
        }
        public function delete_records(string $table, array $conditions = []): bool {
            [$where, $params] = $this->where($conditions);
            $this->exec("DELETE FROM $table WHERE $where", $params);
            return true;
        }
        public function delete_records_select(string $table, string $select, ?array $params = null): bool {
            $this->exec("DELETE FROM $table WHERE $select", $params ?? []);
            return true;
        }
        public function record_exists(string $table, array $conditions): bool {
            return $this->count_records($table, $conditions) > 0;
        }
        public function count_records(string $table, array $conditions = []): int {
            [$where, $params] = $this->where($conditions);
            return $this->count_records_select($table, $where, $params);
        }
        public function count_records_select(string $table, string $select, ?array $params = null): int {
            return (int)$this->exec("SELECT COUNT(*) FROM $table WHERE $select", $params ?? [])->fetchColumn();
        }
        public function start_delegated_transaction(): object {
            $this->pdo->beginTransaction();
            return new class($this->pdo) {
                public function __construct(private PDO $pdo) {
                }
                public function allow_commit(): void {
                    $this->pdo->commit();
                }
            };
        }
    }

    abstract class context {
        public static array $all = [];
        public function __construct(public int $id, public int $instanceid, public int $contextlevel) {
            self::$all[$id] = $this;
        }
        public static function instance_by_id(int $id): context {
            return self::$all[$id] ?? throw new dml_exception('invalidcontext');
        }
    }
    final class context_system extends context {
        public static function instance(): context {
            return self::$all[1];
        }
    }
    final class context_module extends context {
        public static function instance(int $cmid): self {
            foreach (self::$all as $context) {
                if ($context instanceof self && $context->instanceid === $cmid) {
                    return $context;
                }
            }
            throw new dml_exception('invalidcontext');
        }
    }
    final class moodle_url {
        public function __construct(public string $path, public array $params = []) {
        }
        public function out(bool $escaped = true): string {
            return 'https://learn.example' . $this->path . ($this->params ? '?' . http_build_query($this->params) : '');
        }
    }
    final class user_picture {
        public int $size = 35;
        public function __construct(public stdClass $user) {
        }
        public function get_url($page): moodle_url {
            return new moodle_url('/pluginfile.php/' . $this->user->id . '/user/icon/f' . $this->size);
        }
    }
    final class core_user {
        public static function get_initials(stdClass $user): string {
            return mb_substr((string)$user->firstname, 0, 1) . mb_substr((string)$user->lastname, 0, 1);
        }
    }
    final class moodle_page {
        public $context = null;
        public $cm = null;
        public string $pagetype = '';
        public string $pagelayout = 'incourse';
    }
    final class fake_output {
        public function image_url(string $name, string $component): moodle_url {
            return new moodle_url("/theme/image.php/$component/$name");
        }
    }

    function get_config(string $component, ?string $name = null) {
        global $config;
        return $config[$component][$name] ?? false;
    }
    /** As Moodle's: a missing string is an error, so a mistyped identifier fails the run. */
    function get_string(string $id, string $component, $a = null): string {
        global $string;
        if ($component !== 'local_ignite_comments') {
            return "[$component/$id]";
        }
        if (!isset($string[$id])) {
            throw new RuntimeException("Missing language string: $id");
        }
        return str_replace('{$a}', (string)$a, $string[$id]);
    }
    function s($value): string {
        return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
    function sesskey(): string {
        return 'testsesskey';
    }
    function fullname(stdClass $user): string {
        return trim($user->firstname . ' ' . $user->lastname);
    }
    function userdate($time, string $format = ''): string {
        return gmdate('j M Y, H:i', (int)$time);
    }
    function optional_param(string $name, $default, string $type) {
        global $request;
        return $request[$name] ?? $default;
    }
    function isloggedin(): bool {
        global $USER;
        return (int)$USER->id > 0;
    }
    function isguestuser(): bool {
        global $USER;
        return (int)$USER->id === 1;
    }
    function has_capability(string $capability, $context, $user = null): bool {
        global $USER, $grants;
        return in_array($capability, $grants[(int)$USER->id] ?? [], true);
    }
    function get_coursemodule_from_id(string $modname, $id, $courseid = 0, $section = false, $strictness = IGNORE_MISSING) {
        global $cms;
        if (!isset($cms[(int)$id])) {
            if ($strictness === MUST_EXIST) {
                throw new dml_exception('invalidcoursemodule');
            }
            return false;
        }
        return clone $cms[(int)$id];
    }
    /**
     * A value made to fit what a service declares, as strictly as Moodle is and a little more: something the declaration
     * does not name is an error here, because Moodle would drop it on the way to the page without a word.
     */
    function fit($shape, $value, string $path) {
        if ($shape instanceof \core_external\external_value) {
            if (is_array($value) || is_object($value)) {
                throw new invalid_parameter_exception("$path is not one value");
            }
            $clean = match ($shape->type) {
                PARAM_INT => (int)$value,
                PARAM_BOOL => (bool)$value,
                PARAM_ALPHA => preg_replace('/[^a-zA-Z]/', '', (string)$value),
                default => (string)$value,
            };
            if ($shape->type !== PARAM_BOOL && (string)$clean !== (string)$value) {
                throw new invalid_parameter_exception("$path is not $shape->type");
            }
            return $clean;
        }
        if (!is_array($value)) {
            throw new invalid_parameter_exception("$path is not a list");
        }
        if ($shape instanceof \core_external\external_multiple_structure) {
            $fitted = [];
            foreach ($value as $index => $item) {
                $fitted[] = fit($shape->content, $item, $path . '[' . $index . ']');
            }
            return $fitted;
        }
        $fitted = [];
        foreach ($shape->keys as $key => $part) {
            if (array_key_exists($key, $value)) {
                $fitted[$key] = fit($part, $value[$key], "$path.$key");
            } else if ($part->required === VALUE_REQUIRED) {
                throw new invalid_parameter_exception("$path has no $key");
            } else if ($part->required === VALUE_DEFAULT) {
                $fitted[$key] = $part->default;
            }
        }
        if ($extra = array_diff_key($value, $shape->keys)) {
            throw new invalid_parameter_exception("$path has " . implode(', ', array_keys($extra)) . ', which the service does not declare');
        }
        return $fitted;
    }

    // The pretend site: a course Sol checks (17) with a page, a quiz, an assignment, a second page and a forum, and a
    // course it does not check (18) with one page. Ayesha, Bilal and Chen are students, Tom teaches, Olu may only read.
    $DB = new sqlite_db();
    $made = $DB->build($dir . '/db/install.xml');
    $DB->exec('CREATE TABLE user (id INTEGER PRIMARY KEY, picture INTEGER NOT NULL DEFAULT 0, firstname TEXT, lastname TEXT, imagealt TEXT, email TEXT, username TEXT)');
    foreach ([[1, 'Guest', 'user', 0, 'guest'], [2, 'Admin', 'User', 0, 'admin'], [5, 'Ayesha', 'Khan', 0, 'ayesha'],
            [6, 'Tom', 'Teacher', 77, 'tom.teacher'], [7, 'Bilal', 'Aziz', 0, 'bilal'], [8, 'Chen', 'Wei', 12, 'chen'],
            [9, 'Olu', 'Observer', 0, 'olu'], [10, 'Dev', 'Patel', 0, 'dev']] as $person) {
        $DB->exec('INSERT INTO user (id, firstname, lastname, picture, username) VALUES (?, ?, ?, ?, ?)', $person);
    }
    // Dev is a course developer: he holds that role for the whole site, twice over, and in a course he is a student like the others.
    $DB->exec('CREATE TABLE role (id INTEGER PRIMARY KEY, shortname TEXT, archetype TEXT)');
    $DB->exec('CREATE TABLE role_assignments (id INTEGER PRIMARY KEY, roleid INTEGER, contextid INTEGER, userid INTEGER)');
    foreach ([[3, 'editingteacher', 'editingteacher'], [5, 'student', 'student'], [10, 'ignite_course_developer', 'coursecreator'],
            [13, 'ignite_developer_viewer', 'coursecreator']] as $role) {
        $DB->exec('INSERT INTO role (id, shortname, archetype) VALUES (?, ?, ?)', $role);
    }
    foreach ([[3, 60, 6], [5, 60, 5], [5, 60, 7], [5, 60, 10], [10, 1, 10], [13, 1, 10]] as $given) {
        $DB->exec('INSERT INTO role_assignments (roleid, contextid, userid) VALUES (?, ?, ?)', $given);
    }
    new context_system(1, 0, 10);
    $cms = [];
    foreach ([[451, 17, 'page'], [452, 17, 'quiz'], [453, 17, 'assign'], [454, 17, 'page'], [455, 17, 'forum'], [470, 18, 'page'], [480, 1, 'assign'], [481, 1, 'choice']] as [$cmid, $course, $modname]) {
        $cms[$cmid] = (object)['id' => $cmid, 'course' => $course, 'modname' => $modname, 'instance' => $cmid - 400];
        new context_module(7000 + $cmid, $cmid, CONTEXT_MODULE);
    }
    $student = ['local/ignite_comments:view', 'local/ignite_comments:post'];
    $grants = [1 => $student, 2 => [...$student, 'local/ignite_comments:manage', 'local/ignite_sol:viewlogs'], 5 => $student,
        6 => [...$student, 'local/ignite_comments:manage'], 7 => $student, 8 => $student, 9 => ['local/ignite_comments:view'], 10 => $student];
    $config = [];
    $request = [];
    $USER = null;
    $OUTPUT = new fake_output();
    $PAGE = new moodle_page();

    use core_external\external_api;
    use local_ignite_comments\external\{edit, load, post, remove, states, vote};
    use local_ignite_comments\{panel, thread};
    use local_ignite_sol\work;

    $failures = [];
    $checks = 0;
    function check(string $what, bool $passed): void {
        global $failures, $checks;
        $checks++;
        if (!$passed) {
            $failures[] = $what;
        }
    }
    /** Sign in as someone, or as nobody with 0. */
    function be(int $id): void {
        global $USER, $DB;
        $USER = $id ? $DB->get_record('user', ['id' => $id]) : (object)['id' => 0, 'picture' => 0, 'firstname' => '', 'lastname' => ''];
    }
    function at(int $cmid): context_module {
        return context_module::instance($cmid);
    }
    /** What the page gets back from a service: the answer, checked against what the service says it returns. */
    function call(string $class, ...$arguments) {
        return fit($class::execute_returns(), $class::execute(...$arguments), 'answer');
    }
    function write(int $cmid, string $content, int $parent = 0): array {
        return call(post::class, at($cmid)->id, $parent, $content);
    }
    /** A comment that is written and, as after Sol's approval, visible. Returns its ID. */
    function shown(int $cmid, string $content, int $parent = 0): int {
        global $DB;
        $id = write($cmid, $content, $parent)['comment']['id'];
        $DB->set_field('local_ignite_comments', 'state', 'visible', ['id' => $id]);
        return $id;
    }
    function threads(int $cmid, string $sort = 'top', int $offset = 0): array {
        return call(load::class, at($cmid)->id, $sort, $offset)['threads'];
    }
    /** Whether doing this is refused, with this error when one is named. */
    function refused(callable $do, ?string $code = 'notavailable'): bool {
        try {
            $do();
            return false;
        } catch (moodle_exception $error) {
            return $code === null || $error->errorcode === $code;
        }
    }
    function draw(int $cmid): array {
        global $PAGE, $cms;
        $PAGE = new moodle_page();
        $PAGE->cm = $cms[$cmid];
        $PAGE->context = at($cmid);
        $PAGE->pagetype = 'mod-' . $cms[$cmid]->modname . '-view';
        $hook = new \core\hook\output\before_footer_html_generation();
        panel::footer($hook);
        preg_match('~<script type="application/json" id="ignite-comments-data">(.*?)</script>~s', $hook->html, $match);
        return [$hook->html, $match ? json_decode($match[1], true) : null];
    }
    function reset_world(): void {
        global $DB, $config, $request;
        $DB->exec('DELETE FROM local_ignite_comments');
        $DB->exec('DELETE FROM local_ignite_comments_vote');
        $config = ['local_ignite_comments' => ['version' => 2026122100, 'enabled' => 1]];
        $request = [];
        work::$queued = [];
        work::$courses = [17];
        external_api::$validated = [];
        be(5);
    }

    // 1. The plugin's files agree with each other.
    check('both tables are built from install.xml', $made === ['local_ignite_comments', 'local_ignite_comments_vote']);
    $functions = [];
    require $dir . '/db/services.php';
    $agree = count($functions) === 6;
    foreach ($functions as $name => $function) {
        $class = $function['classname'];
        $agree = $agree && str_starts_with($name, 'local_ignite_comments_') && class_exists($class) && $function['methodname'] === 'execute'
            && $function['ajax'] === true && in_array($function['type'], ['read', 'write'], true)
            // Moodle hands the values over in the order they are declared.
            && array_map(static fn(ReflectionParameter $parameter): string => $parameter->getName(),
                (new ReflectionMethod($class, 'execute'))->getParameters()) === array_keys($class::execute_parameters()->keys)
            && is_object($class::execute_returns());
    }
    check('each service names a class whose values come in the order it declares', $agree);
    $capabilities = [];
    require $dir . '/db/access.php';
    check('three capabilities, each with a name an administrator can read', array_keys($capabilities) === ['local/ignite_comments:view',
        'local/ignite_comments:post', 'local/ignite_comments:manage'] && isset($string['ignite_comments:view'], $string['ignite_comments:post'],
        $string['ignite_comments:manage']));
    check('only editing teachers and managers see hidden comments to begin with',
        array_keys($capabilities['local/ignite_comments:manage']['archetypes']) === ['editingteacher', 'manager']);
    $observers = [];
    $callbacks = [];
    require $dir . '/db/events.php';
    require $dir . '/db/hooks.php';
    $real = static fn(array $entries): bool => !array_filter($entries, static fn(array $entry): bool => !is_callable(ltrim($entry['callback'], '\\')));
    check('the page hook and the three clean-up observers point at real methods', count($observers) === 3 && count($callbacks) === 1
        && $real($observers) && $real($callbacks));
    $plugin = new stdClass();
    require $dir . '/version.php';
    check('the version file names the plugin', $plugin->component === 'local_ignite_comments' && $plugin->version >= 2026122100);
    $upgrade = (string)file_get_contents($dir . '/db/upgrade.php');
    check('a site on an earlier version is given the new columns and brought to this version', str_contains($upgrade, "'timeedited'")
        && str_contains($upgrade, "'edits'") && str_contains($upgrade, "'solto'") && substr_count($upgrade, (string)$plugin->version) === 2
        && str_contains($upgrade, 'function xmldb_local_ignite_comments_upgrade('));
    preg_match_all('/\bT\.([a-z_]+)/', (string)file_get_contents($dir . '/comments.js'), $asked);
    $words = array_merge($asked[1], ['delete', 'sort_top', 'sort_new', 'error_empty', 'error_toolong', 'error_limited', 'error_gone']);
    $unsent = array_values(array_diff($words, panel::TEXT));
    $absent = array_values(array_filter(panel::TEXT, static fn(string $key): bool => !isset($string['ui_' . $key])));
    check('every word the page script shows is sent to it and exists' . ($unsent || $absent ? ' (' . implode(', ', array_merge($unsent, $absent)) . ')' : ''),
        count($asked[1]) > 20 && !$unsent && !$absent);

    // 2. The switches.
    reset_world();
    $config['local_ignite_comments'] = ['version' => 2026122100];
    check('comments are off until someone switches them on', !thread::enabled() && !thread::offered('page')
        && refused(static fn() => threads(451)) && refused(static fn() => write(451, 'Hello')) && draw(451)[0] === '');
    reset_world();
    check('switched on, a page has them and a quiz or a forum does not', thread::offered('page') && !thread::offered('quiz') && !thread::offered('forum')
        && refused(static fn() => write(452, 'Is the answer B?')) && refused(static fn() => threads(455)) && draw(452)[0] === '');
    $config['local_ignite_comments']['skipped'] = 'page,quiz';
    check('the setting chooses which kinds of activity go without', !thread::offered('page') && thread::offered('forum'));
    $config['local_ignite_comments']['skipped'] = '';
    check('and it can leave none out', thread::offered('quiz') && thread::offered('page'));

    reset_world();
    check('a Match and its vote, on the site\'s front page, have none, staff included', (static function (): bool {
        foreach ([5, 6] as $person) {
            be($person);
            foreach ([480, 481] as $match) {
                if (draw($match)[0] !== '' || !refused(static fn() => threads($match)) || !refused(static fn() => write($match, 'Hello'))) {
                    return false;
                }
            }
        }
        return true;
    })() && draw(453)[0] !== '');

    // 3. Where the comments are drawn.
    reset_world();
    $on = static function (int $cmid, string $type = '', string $layout = 'incourse'): ?context_module {
        global $cms;
        $page = new moodle_page();
        $page->cm = $cms[$cmid];
        $page->context = at($cmid);
        $page->pagetype = $type ?: 'mod-' . $cms[$cmid]->modname . '-view';
        $page->pagelayout = $layout;
        return thread::on_page($page);
    };
    check('comments sit under an activity\'s own page', $on(451) === at(451) && $on(453) === at(453));
    check('not in a pop-up or a framed file', $on(451, '', 'popup') === null && $on(451, '', 'frametop') === null);
    check('not on an activity\'s other screens', $on(453, 'mod-assign-grading') === null && $on(451, 'mod-page-mod') === null);
    $request = ['action' => 'editsubmission'];
    check('not while a student is writing their assignment', $on(453) === null);
    $request = ['action' => 'view'];
    check('but on the assignment\'s own view', $on(453) === at(453));
    $request = [];
    $elsewhere = new moodle_page();
    $elsewhere->context = context_system::instance();
    $elsewhere->pagetype = 'my-index';
    check('not on a page that is no activity', thread::on_page($elsewhere) === null);
    be(1);
    check('not for a guest', $on(451) === null && refused(static fn() => threads(451)));
    be(0);
    check('not for someone signed out', $on(451) === null);
    be(9);
    check('someone who may only read sees them', $on(451) === at(451));

    // 4. A student's comment waits for Sol.
    reset_world();
    $first = write(451, "  What does sep do?\r\n\r\n\r\n\r\nI did not get it. ");
    $id = $first['comment']['id'];
    check('a comment is saved as tidy plain text', $first['status'] === 'ok' && $first['comment']['content'] === "What does sep do?\n\nI did not get it.");
    check('and waits for Sol, who is asked to read it', $first['comment']['state'] === 'held' && work::$queued === [['comment', $id, 5, 17, 451]]);
    check('its writer sees it and can only delete it', $first['comment']['mine'] && !$first['comment']['canvote'] && !$first['comment']['canreply']
        && $first['comment']['candelete'] && array_column(threads(451), 'id') === [$id]);
    check('Moodle is asked each time whether the person may be in the activity', external_api::$validated === [7451, 7451]);
    be(7);
    check('a classmate does not see it', threads(451) === []);
    check('and cannot answer or upvote it', write(451, 'Me too', $id)['status'] === 'gone' && refused(static fn() => call(vote::class, $id, true)));
    be(6);
    $seen = threads(451);
    check('staff see it waiting', count($seen) === 1 && $seen[0]['state'] === 'held' && $seen[0]['candelete'] && !$seen[0]['canreply'] && !$seen[0]['canvote']);
    $DB->set_field('local_ignite_comments', 'state', 'visible', ['id' => $id]);
    be(7);
    $seen = threads(451);
    check('once Sol approves it, classmates see it and can answer and upvote', count($seen) === 1 && $seen[0]['author'] === 'Ayesha Khan'
        && $seen[0]['initials'] === 'AK' && $seen[0]['picture'] === '' && !$seen[0]['mine'] && $seen[0]['canvote'] && $seen[0]['canreply'] && !$seen[0]['candelete']);

    // 5. Replies.
    $reply = write(451, 'It is what goes between the things you print.', $id);
    $replyid = $reply['comment']['id'];
    check('a reply waits for Sol too', $reply['status'] === 'ok' && $reply['comment']['parent'] === $id && $reply['comment']['state'] === 'held'
        && end(work::$queued) === ['comment', $replyid, 7, 17, 451]);
    be(8);
    check('and is kept from classmates until then', threads(451)[0]['replies'] === []);
    $DB->set_field('local_ignite_comments', 'state', 'visible', ['id' => $replyid]);
    be(5);
    $seen = threads(451);
    check('replies come with their comment', count($seen) === 1 && array_column($seen[0]['replies'], 'id') === [$replyid]
        && $seen[0]['replies'][0]['author'] === 'Bilal Aziz');
    check('replies go one level deep', write(451, 'Thanks!', $replyid)['status'] === 'gone' && !$seen[0]['replies'][0]['canreply']);
    check('a reply stays in the activity of its comment', write(454, 'Thanks!', $id)['status'] === 'gone');
    check('a comment that is not there cannot be answered', write(451, 'Thanks!', 99999)['status'] === 'gone');

    // 6. What counts as a comment.
    reset_world();
    check('spaces alone are not a comment', write(451, " \n\t ")['status'] === 'empty' && $DB->count_records('local_ignite_comments') === 0);
    check('2000 characters fit and 2001 do not', write(451, str_repeat('é', 2000))['status'] === 'ok' && write(451, str_repeat('é', 2001))['status'] === 'toolong');
    check('control characters are dropped, tabs and line ends kept', thread::clean("a\x00b\x07c\x1b[31m\td\ne") === "abc[31m\td\ne");
    $markup = write(451, '<b>bold</b> & <script>alert(1)</script>');
    check('markup is kept as the words it is', $markup['comment']['content'] === '<b>bold</b> & <script>alert(1)</script>');

    // 7. How many, how fast.
    reset_world();
    for ($n = 1; $n <= thread::HOURLY; $n++) {
        $last = write(451, "Comment $n");
    }
    check('fifteen comments in an hour are taken', $last['status'] === 'ok' && count(work::$queued) === 15);
    check('the sixteenth is asked to wait, and Sol is not asked', write(451, 'One more')['status'] === 'limited' && count(work::$queued) === 15);
    $DB->exec('UPDATE local_ignite_comments SET timecreated = timecreated - 3601 WHERE id = ?', [$last['comment']['id']]);
    check('an hour on there is room again', write(451, 'One more')['status'] === 'ok');
    reset_world();
    be(6);
    for ($n = 1; $n <= 25; $n++) {
        $note = write(451, "Note $n");
    }
    check('staff are not slowed down or checked, and are marked as the team', $note['status'] === 'ok' && $note['comment']['state'] === 'visible'
        && $note['comment']['staff'] === true && work::$queued === [] && str_contains($note['comment']['picture'], '/user/icon/'));
    $firstpage = call(load::class, at(451)->id, 'new', 0);
    $rest = call(load::class, at(451)->id, 'new', 20);
    check('twenty comments come at a time, and the page is told there are more', count($firstpage['threads']) === 20 && $firstpage['more'] === true
        && $firstpage['threads'][0]['content'] === 'Note 25');
    check('the rest follow without a repeat', count($rest['threads']) === 5 && $rest['more'] === false
        && !array_intersect(array_column($firstpage['threads'], 'id'), array_column($rest['threads'], 'id')));
    be(5);
    check('students see a staff comment with its tag', threads(451)[0]['staff'] === true && threads(451)[0]['author'] === 'Tom Teacher');
    check('staff with no tag of their own carry the team tag only', threads(451)[0]['tag'] === '' && thread::tags() === []);
    $config['local_ignite_comments']['tags'] = "TOM.TEACHER |  Co-Founder \r\nnobody\n | Lost\nbilal|\nayesha | " . str_repeat('x', 40) . "\n";
    check('the setting gives a person their own tag, whatever the case of the username', threads(451)[0]['tag'] === 'Co-Founder'
        && threads(451)[0]['staff'] === true && fit(load::execute_returns(), ['threads' => threads(451), 'more' => false], 'load')['threads'][0]['tag'] === 'Co-Founder');
    check('lines with no name or no tag are passed over, and a tag stops at 30 characters', thread::tags() === ['tom.teacher' => 'Co-Founder', 'ayesha' => str_repeat('x', 30)]);
    $own = write(451, 'Mine');
    check('a listed person carries their tag on what they write, staff or not', $own['comment']['tag'] === str_repeat('x', 30) && $own['comment']['staff'] === false);
    $config['local_ignite_comments']['tags'] = 'Tom Teacher | Co-Founder';
    check('a tag goes by username, never by the name a person shows', thread::tags() === ['tom teacher' => 'Co-Founder'] && threads(451)[0]['tag'] === '');

    // 8. Where Sol does not check, and people who may only read.
    reset_world();
    $plain = write(470, 'Hello from a course Sol does not check.');
    check('where Sol does not check, a comment shows at once', $plain['comment']['state'] === 'visible' && work::$queued === []
        && !thread::checked(18) && thread::checked(17));
    be(9);
    check('someone who may only read cannot write or upvote', refused(static fn() => write(470, 'Hi'))
        && refused(static fn() => call(vote::class, $plain['comment']['id'], true)) && count(threads(470)) === 1 && !threads(470)[0]['canvote']
        && !threads(470)[0]['canreply']);

    // 9. Upvotes and the two orders.
    reset_world();
    [$a, $b, $c] = [shown(451, 'First'), shown(451, 'Second'), shown(451, 'Third')];
    foreach ([[$a, 300], [$b, 200], [$c, 100]] as [$comment, $age]) {
        $DB->set_field('local_ignite_comments', 'timecreated', time() - $age, ['id' => $comment]);
    }
    check('nobody upvotes their own comment', refused(static fn() => call(vote::class, $a, true)));
    be(7);
    $once = call(vote::class, $a, true);
    $twice = call(vote::class, $a, true);
    check('an upvote counts once however often it is pressed', $once === ['votes' => 1, 'voted' => true] && $twice === $once
        && $DB->count_records('local_ignite_comments_vote', ['commentid' => $a]) === 1);
    check('the database itself refuses a second upvote from one person', refused(static fn() => $DB->insert_record('local_ignite_comments_vote',
        (object)['commentid' => $a, 'userid' => 7, 'timecreated' => 1]), null));
    be(8);
    call(vote::class, $a, true);
    call(vote::class, $b, true);
    $seen = threads(451);
    check('Top puts the most upvoted first, then the newest', array_column($seen, 'id') === [$a, $b, $c] && array_column($seen, 'votes') === [2, 1, 0]);
    check('Newest goes by time', array_column(threads(451, 'new'), 'id') === [$c, $b, $a]);
    check('an order nobody offers falls back to Top', array_column(threads(451, 'zzz'), 'id') === [$a, $b, $c]);
    check('the page knows what this person upvoted', array_column($seen, 'voted') === [true, true, false]);
    check('an upvote can be taken back, once', call(vote::class, $a, false) === ['votes' => 1, 'voted' => false]
        && call(vote::class, $a, false) === ['votes' => 1, 'voted' => false]);
    check('an upvote on a comment that is gone says so', refused(static fn() => call(vote::class, 99999, true), 'gone'));

    // 10. A comment Sol kept back.
    reset_world();
    $kept = write(451, 'Text me on 0300 1234567')['comment']['id'];
    $DB->update_record('local_ignite_comments', (object)['id' => $kept, 'state' => 'hidden', 'reason' => 'Please take out your phone number.']);
    $seen = threads(451);
    check('its writer sees it with the reason', count($seen) === 1 && $seen[0]['state'] === 'hidden' && $seen[0]['reason'] === 'Please take out your phone number.'
        && $seen[0]['candelete'] && !$seen[0]['canreply']);
    check('the waiting page hears what became of it', call(states::class, at(451)->id, [$kept, 99999])
        === [['id' => $kept, 'state' => 'hidden', 'reason' => 'Please take out your phone number.']]);
    be(7);
    check('classmates get neither the comment nor the reason', threads(451) === [] && call(states::class, at(451)->id, [$kept]) === []);
    be(6);
    check('staff see it and why', threads(451)[0]['state'] === 'hidden' && threads(451)[0]['reason'] === 'Please take out your phone number.');

    // Sol's answers.
    reset_world();
    check('the page says that Sol answers only where it does', draw(451)[1]['answers'] === false && (static function (): bool {
        work::$answers = true;
        $on = draw(451)[1]['answers'];
        be(6);
        $staff = draw(451)[1]['answers'];
        be(5);
        return $on === true && $staff === false && thread::answered(17) && !thread::answered(18);
    })());
    $q = shown(451, 'What does sep do?');
    be(7);
    $other = shown(451, 'Same question here', $q);
    be(5);
    check('a page that waits hears of no answer yet', !isset(call(states::class, at(451)->id, [$q])[0]['answer']));
    check('Sol answers in the thread of the comment', thread::answer($q, "It goes between the things you print.\r\n") && thread::answer($other, 'See above.'));
    $seen = threads(451)[0]['replies'];
    check('with its own name and picture, and no writer', array_column($seen, 'author') === ['Bilal Aziz', 'Sol', 'Sol'] && $seen[1]['solto'] === $q && $seen[2]['solto'] === $other
        && $seen[1]['content'] === 'It goes between the things you print.' && str_contains($seen[1]['picture'], 'local_ignite_sol/face') && $seen[1]['staff'] === false && $seen[1]['tag'] === '');
    check('students can upvote it, and only staff can delete it', $seen[1]['canvote'] && !$seen[1]['candelete'] && !$seen[1]['canedit'] && !$seen[1]['mine']
        && call(vote::class, $seen[1]['id'], true)['votes'] === 1);
    $heard = call(states::class, at(451)->id, [$q]);
    check('the waiting page is handed the answer', $heard[0]['state'] === 'visible' && $heard[0]['answer']['id'] === $seen[1]['id'] && $heard[0]['answer']['solto'] === $q);
    check('an answer counts for nobody\'s hourly limit and is itself never answered', !thread::answer($seen[1]['id'], 'Again') && $DB->count_records('local_ignite_comments', ['userid' => 5]) === 1);
    $around = thread::around(thread::find($q));
    check('Sol is told who said what around a comment, without names and without its own answer to it', $around === [
        ['who' => 'classmate', 'content' => 'Same question here', 'after' => true], ['who' => 'sol', 'content' => 'See above.', 'after' => true]]);
    be(6);
    write(451, 'Well asked.', $q);
    $around = thread::around(thread::find($other));
    check('and whether the team has replied since', $around[0] === ['who' => 'classmate', 'content' => 'What does sep do?', 'after' => false]
        && end($around) === ['who' => 'team', 'content' => 'Well asked.', 'after' => true]);
    be(5);
    thread::answer($q, 'It is the separator.');
    $mineonly = static fn(): array => array_values(array_filter(threads(451)[0]['replies'], static fn(array $reply): bool => $reply['solto'] === $q));
    check('a second answer takes the place of the first, upvotes and all', count($mineonly()) === 1 && $mineonly()[0]['content'] === 'It is the separator.'
        && $DB->count_records('local_ignite_comments_vote') === 0);
    call(edit::class, $q, 'What does end do?');
    check('changing the comment takes the answer away until Sol has read the new words', $mineonly() === [] && !thread::answer($q, 'Too early'));
    $DB->set_field('local_ignite_comments', 'state', 'visible', ['id' => $q]);
    be(7);
    check('deleting a reply takes Sol\'s answer to it along', call(remove::class, $other) === ['kept' => false]
        && $DB->count_records('local_ignite_comments', ['solto' => $other]) === 0);
    reset_world();
    $q = shown(451, 'What does sep do?');
    thread::answer($q, 'It goes between things.');
    check('a comment only Sol answered goes entirely', call(remove::class, $q) === ['kept' => false] && $DB->count_records('local_ignite_comments') === 0);
    $q = shown(451, 'What does sep do?');
    thread::answer($q, 'It goes between things.');
    thread::erase_user(5);
    check('and so it does when its writer\'s account is deleted', $DB->count_records('local_ignite_comments') === 0);
    work::$answers = false;

    // Changing your own comment.
    reset_world();
    $mine = shown(451, 'What does sep do');
    be(7);
    call(vote::class, $mine, true);
    $answer = shown(451, 'It goes between the things you print.', $mine);
    check('nobody changes a classmate\'s comment', refused(static fn() => call(edit::class, $mine, 'Hacked')));
    be(6);
    check('not even staff, who can only delete it', refused(static fn() => call(edit::class, $mine, 'Tidied')) && threads(451)[0]['canedit'] === false
        && threads(451)[0]['candelete'] === true);
    be(5);
    work::$queued = [];
    $seen = threads(451)[0];
    check('its writer is offered the change, and it does not say edited yet', $seen['canedit'] === true && $seen['edited'] === false);
    $same = call(edit::class, $mine, "  What does sep do\r\n");
    check('saving the same words changes nothing', $same['status'] === 'ok' && $same['comment']['edited'] === false
        && $same['comment']['state'] === 'visible' && work::$queued === []);
    check('nothing at all, or too much, is refused as for a new comment', call(edit::class, $mine, " \n ")['status'] === 'empty'
        && call(edit::class, $mine, str_repeat('x', 2001))['status'] === 'toolong'
        && $DB->get_field('local_ignite_comments', 'content', ['id' => $mine]) === 'What does sep do');
    $changed = call(edit::class, $mine, "What does <b>sep</b> do?\x07");
    check('new words are saved as tidy plain text, marked as edited, and wait for Sol again', $changed['status'] === 'ok'
        && $changed['comment']['content'] === 'What does <b>sep</b> do?' && $changed['comment']['edited'] === true
        && $changed['comment']['state'] === 'held' && work::$queued === [['comment', $mine, 5, 17, 451]]);
    check('while Sol reads them the words cannot be changed again', $changed['comment']['canedit'] === false
        && refused(static fn() => call(edit::class, $mine, 'Again')) && count(work::$queued) === 1);
    check('the upvote it had stays', $changed['comment']['votes'] === 1);
    be(7);
    check('classmates do not see the new words until Sol has read them', threads(451) === []);
    $DB->set_field('local_ignite_comments', 'state', 'visible', ['id' => $mine]);
    $seen = threads(451)[0];
    check('then they do, with the word that it was edited, and the replies are where they were', $seen['content'] === 'What does <b>sep</b> do?'
        && $seen['edited'] === true && $seen['canedit'] === false && array_column($seen['replies'], 'id') === [$answer]
        && $seen['replies'][0]['edited'] === false && $seen['replies'][0]['canedit'] === true);
    be(5);
    $DB->update_record('local_ignite_comments', (object)['id' => $mine, 'state' => 'hidden', 'reason' => 'Please take out your phone number.']);
    work::$queued = [];
    check('a comment Sol kept back offers the change too', threads(451)[0]['canedit'] === true);
    $fixed = call(edit::class, $mine, 'What does sep do in print?');
    check('putting it right takes the reason away and sends it to Sol again', $fixed['comment']['state'] === 'held' && $fixed['comment']['reason'] === ''
        && work::$queued === [['comment', $mine, 5, 17, 451]]);
    $config['local_ignite_comments']['enabled'] = 0;
    $DB->set_field('local_ignite_comments', 'state', 'visible', ['id' => $mine]);
    check('with comments switched off nothing can be changed', refused(static fn() => call(edit::class, $mine, 'Late')));
    reset_world();
    $one = shown(451, 'Draft 0');
    for ($n = 1; $n <= 14; $n++) {
        $last = call(edit::class, $one, "Draft $n");
        $DB->set_field('local_ignite_comments', 'state', 'visible', ['id' => $one]);
    }
    check('a comment and fourteen changes to it in an hour are taken', $last['status'] === 'ok' && count(work::$queued) === 15);
    check('the next change is asked to wait, and so is a new comment, and Sol is not asked', call(edit::class, $one, 'Draft 15')['status'] === 'limited'
        && write(451, 'Another')['status'] === 'limited' && count(work::$queued) === 15
        && $DB->get_field('local_ignite_comments', 'content', ['id' => $one]) === 'Draft 14');
    $DB->exec('UPDATE local_ignite_comments SET timecreated = timecreated - 3601, timeedited = timeedited - 3601 WHERE id = ?', [$one]);
    check('an hour on there is room again, and the changes are counted from one', call(edit::class, $one, 'Draft 15')['status'] === 'ok'
        && (int)$DB->get_field('local_ignite_comments', 'edits', ['id' => $one]) === 1);
    reset_world();
    be(6);
    $note = write(451, 'Welcome to week 1')['comment']['id'];
    for ($n = 1; $n <= 20; $n++) {
        $edited = call(edit::class, $note, "Welcome to week 1, everyone $n");
    }
    check('staff change their own comment as often as they like, and it shows at once', $edited['status'] === 'ok' && $edited['comment']['state'] === 'visible'
        && $edited['comment']['edited'] === true && $edited['comment']['staff'] === true && $edited['comment']['canedit'] === true && work::$queued === []);
    be(5);
    $plain = write(470, 'Hello')['comment']['id'];
    $shown = call(edit::class, $plain, 'Hello all');
    check('where Sol does not check, a change shows at once', $shown['comment']['state'] === 'visible' && $shown['comment']['edited'] === true && work::$queued === []);
    $top = shown(451, 'Top');
    be(7);
    shown(451, 'Under', $top);
    be(5);
    call(remove::class, $top);
    check('a deleted comment cannot be changed, nor one that is not there', refused(static fn() => call(edit::class, $top, 'Back'))
        && refused(static fn() => call(edit::class, 99999, 'Back'), 'gone') && threads(451)[0]['edited'] === false && threads(451)[0]['canedit'] === false);
    be(9);
    check('someone who may only read cannot change anything', refused(static fn() => call(edit::class, $plain, 'Hi')));

    // Course developers.
    reset_world();
    be(10);
    $dev = write(451, 'I wrote this lesson. Ask me anything.');
    check('a course developer carries the team tag, and Sol still reads what they write', $dev['comment']['staff'] === true && $dev['comment']['state'] === 'held'
        && (int)$DB->get_field('local_ignite_comments', 'staff', ['id' => $dev['comment']['id']]) === 0 && work::$queued === [['comment', $dev['comment']['id'], 10, 17, 451]]);
    check('that goes by the kind of role, for the people asked about only', array_map('intval', array_keys(thread::developers([5, 6, 10]))) === [10]
        && thread::developers([5, 6]) === [] && thread::developers([]) === []);
    $DB->set_field('local_ignite_comments', 'state', 'visible', ['id' => $dev['comment']['id']]);
    be(5);
    check('classmates see the team tag on it, and none on a classmate', threads(451)[0]['staff'] === true && threads(451)[0]['tag'] === ''
        && write(451, 'Thanks')['comment']['staff'] === false);
    $config['local_ignite_comments']['tags'] = 'dev | Lead Developer';
    check('a tag of their own comes with it', threads(451, 'new')[1]['tag'] === 'Lead Developer' && threads(451, 'new')[1]['staff'] === true);

    // 11. Deleting.
    reset_world();
    $question = shown(451, 'A question');
    be(7);
    check('nobody deletes a classmate\'s comment', refused(static fn() => call(remove::class, $question)));
    $answer = shown(451, 'An answer', $question);
    be(8);
    call(vote::class, $question, true);
    be(5);
    check('deleting a comment that has replies leaves an empty place', call(remove::class, $question) === ['kept' => true]);
    $row = $DB->get_record('local_ignite_comments', ['id' => $question]);
    check('with no name, no words and no upvotes', $row->state === 'deleted' && (int)$row->userid === 0 && $row->content === null && (int)$row->votes === 0
        && !$DB->record_exists('local_ignite_comments_vote', ['commentid' => $question]));
    be(8);
    $seen = threads(451);
    check('the replies keep their place', count($seen) === 1 && $seen[0]['state'] === 'deleted' && $seen[0]['author'] === '' && $seen[0]['content'] === ''
        && !$seen[0]['candelete'] && !$seen[0]['canreply'] && !$seen[0]['canvote'] && array_column($seen[0]['replies'], 'id') === [$answer]);
    check('an empty place takes no new replies', write(451, 'Late', $question)['status'] === 'gone');
    be(6);
    check('and cannot be deleted again, by anyone', refused(static fn() => call(remove::class, $question)));
    be(7);
    check('when its last reply goes, the empty place goes too', call(remove::class, $answer) === ['kept' => false]
        && $DB->count_records('local_ignite_comments') === 0);
    check('deleting a comment that is gone says so', refused(static fn() => call(remove::class, $question), 'gone'));
    reset_world();
    $question = shown(451, 'A question');
    be(7);
    $waiting = write(451, 'An answer Sol has not read yet', $question)['comment']['id'];
    be(5);
    call(remove::class, $question);
    be(8);
    check('an empty place is not shown to someone who can see none of its replies', threads(451) === []);
    be(7);
    check('but is to the one whose reply waits under it', count(threads(451)) === 1 && array_column(threads(451)[0]['replies'], 'id') === [$waiting]);
    be(6);
    check('staff can delete anyone\'s comment', call(remove::class, $waiting) === ['kept' => false] && $DB->count_records('local_ignite_comments') === 0);

    // 12. When a person, an activity or a course goes.
    reset_world();
    $mine = shown(451, 'Ayesha asks');
    $alone = shown(454, 'Ayesha, elsewhere');
    be(7);
    $under = shown(451, 'Bilal answers', $mine);
    $other = shown(451, 'Bilal asks');
    call(vote::class, $alone, true);
    be(5);
    call(vote::class, $other, true);
    $gone = new \core\event\user_deleted();
    $gone->objectid = 5;
    thread::user_deleted($gone);
    check('a deleted account takes its comments and upvotes with it', $DB->count_records('local_ignite_comments', ['userid' => 5]) === 0
        && $DB->count_records('local_ignite_comments_vote', ['userid' => 5]) === 0 && !$DB->record_exists('local_ignite_comments', ['id' => $alone])
        && !$DB->record_exists('local_ignite_comments_vote', ['commentid' => $alone]));
    check('the upvotes it gave no longer count', (int)$DB->get_field('local_ignite_comments', 'votes', ['id' => $other]) === 0);
    check('what others wrote under its comments stays', $DB->get_field('local_ignite_comments', 'state', ['id' => $mine]) === 'deleted'
        && $DB->record_exists('local_ignite_comments', ['id' => $under]));
    thread::erase_user(7, 454);
    check('one person\'s comments can be removed from one activity only', $DB->count_records('local_ignite_comments', ['userid' => 7]) === 2);
    thread::erase_user(7, 451);
    check('and then nothing of theirs is left there, nor the empty place above it', $DB->count_records('local_ignite_comments') === 0);
    reset_world();
    shown(451, 'One');
    $two = shown(454, 'Two');
    shown(470, 'Three');
    be(7);
    call(vote::class, $two, true);
    $event = new \core\event\course_module_deleted();
    $event->objectid = 454;
    thread::module_deleted($event);
    check('a deleted activity takes its comments and their upvotes', $DB->count_records('local_ignite_comments', ['cmid' => 454]) === 0
        && $DB->count_records('local_ignite_comments_vote') === 0 && $DB->count_records('local_ignite_comments') === 2);
    $event = new \core\event\course_deleted();
    $event->objectid = 17;
    thread::course_deleted($event);
    check('a deleted course takes all of its comments', $DB->count_records('local_ignite_comments', ['courseid' => 17]) === 0
        && $DB->count_records('local_ignite_comments', ['courseid' => 18]) === 1);
    check('nothing else can be swept away by that route', refused(static fn() => thread::purge('userid', 5), null));

    // 13. What the activity page is given.
    reset_world();
    $risky = 'Is </script><script>alert(1)</script> safe & sound?';
    write(451, $risky);
    [$html, $data] = draw(451);
    $rev = max(filemtime($dir . '/comments.js'), filemtime($dir . '/comments.css'));
    check('the page gets the section, its styles and its script, named by the files\' own time', str_contains($html, '<section id="ignite-comments" class="ignite-comments"')
        && str_contains($html, '/local/ignite_comments/comments.css?v=' . $rev . '">') && str_contains($html, '/local/ignite_comments/comments.js?v=' . $rev . '" defer') && $rev > 1700000000
        && substr_count($html, '<script') === 2 && substr_count($html, '</script>') === 2);
    check('a comment cannot break out of the page\'s data', $data['first']['threads'][0]['content'] === $risky);
    check('the first comments have the shape the page script loads later', fit(load::execute_returns(), $data['first'], 'first') === $data['first']);
    check('a student is told that Sol reads comments first', $data['checked'] === true && $data['canpost'] === true && $data['manage'] === false
        && $data['queue'] === '' && str_contains($data['sol'], 'local_ignite_sol/face') && $data['contextid'] === 7451 && $data['max'] === 2000
        && $data['me'] === ['picture' => '', 'initials' => 'AK'] && $data['sesskey'] === 'testsesskey' && abs($data['now'] - time()) < 5);
    check('every word arrives filled in', array_keys($data['text']) === panel::TEXT && !str_contains(implode(' ', $data['text']), '{$a}')
        && str_contains($data['text']['error_toolong'], '2000'));
    be(6);
    $data = draw(451)[1];
    check('staff are not told so, and are shown what waits', $data['checked'] === false && $data['manage'] === true && $data['queue'] === ''
        && $data['first']['threads'][0]['state'] === 'held');
    be(2);
    check('whoever may open Sol\'s work queue gets a link to it', str_ends_with(draw(451)[1]['queue'], '/local/ignite_sol/queue.php'));
    be(5);
    check('in a course Sol does not check, nobody is told it does', draw(470)[1]['checked'] === false && draw(470)[1]['sol'] === '');
    be(9);
    check('someone who may only read gets the comments and no box', draw(470)[1]['canpost'] === false);
    be(1);
    check('a guest gets nothing', draw(451)[0] === '');

    if ($failures) {
        echo "FAILED " . count($failures) . " of $checks checks:\n - " . implode("\n - ", $failures) . "\n";
        exit(1);
    }
    echo "ok: $checks checks\n";
}
