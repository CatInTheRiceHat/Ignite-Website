<?php
// Checks the Ignite forum plugin without a Moodle site: the plugin's own classes run against small stand-ins for
// the Moodle functions they call. Its tables are built from db/install.xml in an SQLite database, so the SQL it sends is
// really run. Sol is a stand-in that gives the answer a check asks for. Run with: php tests/ignite-forum.php
// A preview page can include this file with IGNITE_FORUM_PREVIEW defined to use the pretend site without the checks.
namespace core\event {
    class base {
        public int $objectid = 0;
    }
    final class user_deleted extends base {
    }
}

namespace core\task {
    abstract class scheduled_task {
    }
}

namespace core\message {
    final class message extends \stdClass {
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
    /** Sol, as far as the forum sees it: a queue, an answer, and the adult who handles safety alerts. */
    final class work {
        public static bool $on = true;
        public static array $queued = [];
        public static function enabled(string $what, int $courseid): bool {
            return self::$on && $what === 'community' && $courseid === SITEID && \local_ignite_forum\board::enabled();
        }
        public static function queue(string $kind, int $itemid, int $userid, int $courseid, int $cmid): void {
            self::$queued[] = [$kind, $itemid, $userid, $courseid, $cmid];
        }
    }
    final class client {
        public const LIMITS = ['selection' => 2000];
        public static array $asked = [];
        public static array $answer = [];
        /** @var callable|null Runs while Sol is "reading". */
        public static $meanwhile = null;
        public static function ask(array $payload): array {
            self::$asked[] = $payload;
            if (self::$meanwhile) {
                (self::$meanwhile)();
            }
            return self::$answer + ['status' => 'ok', 'answer' => '', 'concern' => 'none', 'verdict' => 'approve', 'flag' => ''];
        }
    }
    final class reader {
        public const TEXT = 60000;
    }
    final class text {
        public static function clip(string $text, int $max): string {
            return mb_substr($text, 0, $max);
        }
    }
    final class help {
        public static function words(string $country): string {
            return "Talk to someone you trust ($country).";
        }
    }
    final class access {
        public static function lead(): ?\stdClass {
            return \core_user::get_user(90) ?: null;
        }
    }
}

namespace local_ignite_comments {
    final class thread {
        public static function tags(): array {
            return ['cofounder' => 'Co-Founder'];
        }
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
    define('CONTEXT_SYSTEM', 10);
    define('FORMAT_PLAIN', 2);
    define('MESSAGE_PERMITTED', 4);
    define('MESSAGE_DISALLOWED', 0);
    define('MESSAGE_DEFAULT_ENABLED', 1);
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

    $dir = __DIR__ . '/../moodle/local/ignite_forum';
    $string = [];
    require $dir . '/lang/en/local_ignite_forum.php';
    require __DIR__ . '/../moodle/local/ignite/classes/campfire.php';
    spl_autoload_register(static function (string $class) use ($dir): void {
        if (str_starts_with($class, 'local_ignite_forum\\')) {
            require $dir . '/classes/' . str_replace('\\', '/', substr($class, 19)) . '.php';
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

        public function __construct(string $file = ':memory:') {
            $this->pdo = new PDO('sqlite:' . $file);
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
                foreach ($table->INDEXES->INDEX ?? [] as $index) {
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
        public function get_records_sql_menu(string $sql, ?array $params = null): array {
            return array_map(static fn(stdClass $row) => array_values((array)$row)[1], $this->get_records_sql($sql, $params));
        }
        public function get_field_sql(string $sql, ?array $params = null) {
            return $this->exec($sql, $params ?? [])->fetchColumn();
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
    final class moodle_url {
        public function __construct(public string $path, public array $params = [], public ?string $anchor = null) {
        }
        public function out(bool $escaped = true): string {
            return WWWROOT . $this->path . ($this->params ? '?' . http_build_query($this->params) : '') . ($this->anchor === null ? '' : '#' . $this->anchor);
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
        public static function get_user(int $id) {
            global $DB;
            return $DB->get_record('user', ['id' => $id]);
        }
        public static function get_user_by_username(string $username) {
            global $DB;
            return $DB->get_record('user', ['username' => $username]);
        }
        public static function get_noreply_user(): stdClass {
            return (object)['id' => -10];
        }
    }
    final class core_text {
        public static function strtolower(string $text): string {
            return mb_strtolower($text, 'UTF-8');
        }
    }
    final class moodle_page {
        public $context = null;
        public object $requires;
        public function __construct() {
            $this->requires = new class {
                public array $sheets = [];
                public function css(moodle_url $url): void {
                    $this->sheets[] = $url->path;
                }
            };
        }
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
        if ($component !== 'local_ignite_forum') {
            return "[$component/$id]";
        }
        if (!isset($string[$id])) {
            throw new RuntimeException("Missing language string: $id");
        }
        $words = $string[$id];
        foreach (is_object($a) ? (array)$a : [] as $key => $value) {
            $words = str_replace('{$a->' . $key . '}', (string)$value, $words);
        }
        return is_object($a) ? $words : str_replace('{$a}', (string)$a, $words);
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
    function require_capability(string $capability, $context): void {
        if (!has_capability($capability, $context)) {
            throw new moodle_exception('nopermissions');
        }
    }
    function get_users_by_capability($context, string $capability, string $fields = ''): array {
        global $grants;
        return array_map(static fn(int $id): stdClass => (object)['id' => $id], array_keys(array_filter($grants, static fn(array $given): bool => in_array($capability, $given, true))));
    }
    function message_send(object $message): int {
        global $sent;
        $sent[] = $message;
        return count($sent);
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

    // The pretend site. Maya, Theo and Priya are high schoolers in a team, Sam is one without a team, Kit is in 7th grade,
    // Jordan is in college, Alex is an adult, Quinn chose Other, Nova has no grade, Robin is a co-founder, Jo is staff, and 90 is the account that Sol's safety alerts go to.
    defined('WWWROOT') || define('WWWROOT', 'https://learn.example');
    $fresh = !defined('IGNITE_FORUM_PREVIEW') || !is_file(IGNITE_FORUM_PREVIEW) || !filesize(IGNITE_FORUM_PREVIEW);
    $DB = new sqlite_db(defined('IGNITE_FORUM_PREVIEW') ? IGNITE_FORUM_PREVIEW : ':memory:');
    if ($fresh) {
        $DB->build($dir . '/db/install.xml');
        $DB->exec('CREATE TABLE user (id INTEGER PRIMARY KEY, picture INTEGER NOT NULL DEFAULT 0, firstname TEXT, lastname TEXT, imagealt TEXT,
            email TEXT, username TEXT, country TEXT DEFAULT \'US\', deleted INTEGER DEFAULT 0, suspended INTEGER DEFAULT 0)');
        $DB->exec('CREATE TABLE user_info_field (id INTEGER PRIMARY KEY, shortname TEXT)');
        $DB->exec('CREATE TABLE user_info_data (id INTEGER PRIMARY KEY, userid INTEGER, fieldid INTEGER, data TEXT)');
        $DB->exec('CREATE TABLE local_ignite_member (id INTEGER PRIMARY KEY, userid INTEGER UNIQUE, houseid INTEGER)');
        $DB->exec('INSERT INTO user_info_field (id, shortname) VALUES (?, ?)', [7, 'grade']);
        foreach ([[1, 'Guest', 'User', 0, 'guest', '', 0], [5, 'Maya', 'Rodriguez', 501, 'maya', '10th Grade', 2], [6, 'Theo', 'Park', 0, 'theo', '11th Grade', 3],
                [7, 'Priya', 'Nair', 507, 'priya', '9th Grade', 1], [8, 'Sam', 'Okafor', 0, 'sam', '12th Grade', 0], [9, 'Kit', 'Young', 0, 'kit', '7th Grade', 1],
                [10, 'Nova', 'Blank', 0, 'nova', '', 2], [11, 'Jordan', 'Lee', 0, 'jordan', 'College Sophomore', 2],
                [12, 'Alex', 'Stone', 0, 'alex', 'Adult (not in school)', 3], [13, 'Quinn', 'Reed', 0, 'quinn', 'Other', 1], [20, 'Robin', 'Founder', 0, 'cofounder', '', 0], [21, 'Jo', 'Helper', 0, 'jo', '', 0],
                [90, 'Ignite', 'Safety', 0, 'ignite_safety', '', 0]] as [$id, $first, $last, $picture, $username, $grade, $house]) {
            $DB->exec('INSERT INTO user (id, firstname, lastname, picture, username) VALUES (?, ?, ?, ?, ?)', [$id, $first, $last, $picture, $username]);
            if ($grade !== '') {
                $DB->exec('INSERT INTO user_info_data (userid, fieldid, data) VALUES (?, ?, ?)', [$id, 7, $grade]);
            }
            if ($house) {
                $DB->exec('INSERT INTO local_ignite_member (userid, houseid) VALUES (?, ?)', [$id, $house]);
            }
        }
    }
    new context_system(1, 0, 10);
    $grants = [20 => ['local/ignite_forum:manage'], 21 => ['local/ignite_forum:manage'], 90 => ['local/ignite_forum:manage']];
    $config = ['local_ignite' => ['campfireids' => '{"lanternlings":1,"forgelings":2,"candlelings":3}'], 'local_ignite_forum' => ['enabled' => 1]];
    $sent = [];
    $USER = null;
    $OUTPUT = new fake_output();
    $PAGE = new moodle_page();

    /** Sign in as someone, or as nobody with 0. */
    function be(int $id): void {
        global $USER, $DB;
        $USER = $id ? $DB->get_record('user', ['id' => $id]) : (object)['id' => 0, 'picture' => 0, 'firstname' => '', 'lastname' => ''];
    }
    /** What the page gets back from a service: the answer, checked against what the service says it returns. */
    function call(string $name, ...$arguments): array {
        $class = 'local_ignite_forum\\external\\' . $name;
        // Most checks are not about tags, so a post that names none carries one here.
        if ($name === 'post' && count($arguments) === 4 && !$arguments[0]) {
            $arguments[] = 'random';
        }
        return fit($class::execute_returns(), $class::execute(...$arguments), 'answer');
    }
    /** Sol reads the post, and answers as told. */
    function sol(int $id, array $answer = []): array {
        \local_ignite_sol\client::$answer = $answer;
        return \local_ignite_forum\check::run((object)['itemid' => $id, 'checks' => 0]);
    }
    if (defined('IGNITE_FORUM_PREVIEW')) {
        return;
    }

    use local_ignite_forum\{board, check, guard, page};
    use local_ignite_sol\{client, work};

    $failures = [];
    $checks = 0;
    function check(string $what, bool $passed): void {
        global $failures, $checks;
        $checks++;
        if (!$passed) {
            $failures[] = $what;
        }
    }
    function refused(callable $try): bool {
        try {
            $try();
            return false;
        } catch (moodle_exception $error) {
            return true;
        }
    }
    function row(int $id): stdClass {
        global $DB;
        return $DB->get_record('local_ignite_forum', ['id' => $id], '*', MUST_EXIST);
    }
    /** A post by someone, as it stands after Sol approved it. Returns its ID. */
    function up(int $userid, string $title, string $content = '', int $parent = 0): int {
        be($userid);
        $id = call('post', $parent, $title, $content, false)['post']['id'];
        if (row($id)->state === 'held') {
            sol($id);
        }
        return $id;
    }
    /** Someone writes a post, which waits. Returns its ID. */
    function call_as(int $userid, string $title): int {
        be($userid);
        return call('post', 0, $title, '', false)['post']['id'];
    }
    function titles(array $result): array {
        return array_column($result['posts'], 'title');
    }
    /** The kinds of notices sent since the last time this was asked, each with whom it went to. */
    function notices(): array {
        global $sent;
        $list = array_map(static fn(object $message): string => $message->name . ':' . $message->userto->id, $sent);
        $sent = [];
        return $list;
    }
    /** Make every open note look this much older. */
    function wait(int $seconds): void {
        global $DB;
        $DB->exec('UPDATE local_ignite_forum_flag SET timecreated = timecreated - ? WHERE timesettled = 0', [$seconds]);
    }

    // Who may come in.
    foreach ([[5, true, 'a 10th grader'], [8, true, 'a 12th grader with no team'], [9, false, 'a 7th grader'], [10, false, 'someone with no grade'], [11, true, 'a college student'], [12, true, 'an adult'], [13, false, 'someone who chose Other'], [1, false, 'a guest'],
            [0, false, 'someone signed out'], [20, true, 'a co-founder']] as [$id, $may, $who]) {
        be($id);
        check(($may ? 'lets in ' : 'keeps out ') . $who, board::can_enter() === $may);
        if (!$may && $id > 1) {
            check($who . ' gets nothing from any service', refused(fn() => call('load', 'new', '', 0)) && refused(fn() => call('replies', 1))
                && refused(fn() => call('post', 0, 'Hi', '', false)) && refused(fn() => call('states', [1])));
            check($who . ' has nothing of it on the Campfire page', page::section() === '' && $PAGE->requires->sheets === []);
        }
    }
    $config['local_ignite_forum']['enabled'] = 0;
    be(5);
    check('switched off, nobody comes in', !board::can_enter() && page::section() === '' && refused(fn() => call('load', 'new', '', 0)));
    $config['local_ignite_forum']['enabled'] = 1;
    be(5);
    check('a high schooler has it on the Campfire page, with its styles', str_contains(page::section(), 'id="forum"') && $PAGE->requires->sheets === ['/local/ignite_forum/forum.css']);
    be(8);
    check('and so does one who has not picked a Campfire, who also reads what it is', str_contains(page::section(), 'id="forum"') && str_contains(page::intro(true), 'Talk with high schoolers'));
    be(9);
    check('a 7th grader reads about the teams instead, with nothing about the forum', page::section() === '' && str_contains(page::intro(false), '>Campfire</h2><p>Pick your team and earn Team XP together.</p>')
        && !str_contains(page::intro(false), 'high schoolers'));
    be(5);
    // The two places on the Campfire page that show it, and no tab of its own.
    check('the Campfire page shows it', str_contains(file_get_contents($dir . '/../ignite/passport.php'), '\local_ignite_forum\page::section(')
        && str_contains(file_get_contents($dir . '/../ignite/templates/campfire_home.mustache'), '{{{forum}}}') && !is_file($dir . '/db/hooks.php'));
    check('a link to a post leads to the forum on the Campfire page', str_ends_with(page::url(12)->out(), '/local/ignite/passport.php?post=12#forum') && str_ends_with(page::url()->out(), '/passport.php#forum'));

    // A post waits for Sol, then everyone sees it.
    $answer = call('post', 0, "  My   first\npost ", "Hello!\r\n\r\n\r\n\r\nHow is everyone?", false);
    $first = $answer['post']['id'];
    check('a post is saved tidy and waits', $answer['status'] === 'ok' && $answer['post']['state'] === 'held' && $answer['post']['title'] === 'My first post'
        && $answer['post']['content'] === "Hello!\n\nHow is everyone?" && work::$queued === [['spark', $first, 5, SITEID, 0]]);
    check('its writer sees it waiting', titles(call('load', 'new', '', 0)) === ['My first post'] && !$answer['post']['canedit'] && !$answer['post']['canvote']);
    be(6);
    check('nobody else sees it, or can reach it', titles(call('load', 'new', '', 0)) === [] && call('replies', $first)['posts'] === [] && board::linked($first) === null
        && refused(fn() => call('vote', $first, true)) && call('post', $first, '', 'Hi', false)['status'] === 'gone' && call('states', [$first])['posts'] === []);
    client::$asked = [];
    $result = sol($first);
    check('Sol gets the words and no name', client::$asked[0]['mode'] === 'community' && client::$asked[0]['work'] === "My first post\n\nHello!\n\nHow is everyone?"
        && client::$asked[0]['selection'] === '' && !str_contains(json_encode(client::$asked[0]), 'Maya'));
    $seen = call('load', 'new', '', 0)['posts'][0];
    check('approved, everyone sees it with name, photo and team', $result['verdict'] === 'approve' && $seen['author'] === 'Maya Rodriguez' && $seen['team'] === 'forgelings'
        && str_contains($seen['picture'], '/5/') && $seen['tag'] === '' && !$seen['mine'] && $seen['canvote'] && $seen['canreply'] && $seen['canreport'] && !$seen['candelete'] && !$seen['canedit']);
    check('someone with no photo shows initials', (function () { $id = up(6, 'Hi from Theo'); be(5); $post = board::linked($id); return $post['picture'] === '' && $post['initials'] === 'TP' && $post['team'] === 'candlelings'; })());
    check('a check that comes twice changes nothing', sol($first)['note'] === 'gone' && row($first)->state === 'visible');

    // What cannot be posted.
    be(5);
    check('a post needs a title and a reply needs words', call('post', 0, ' ', 'x', false)['status'] === 'notitle' && call('post', $first, '', " \n", false)['status'] === 'empty');
    check('long posts are refused', call('post', 0, str_repeat('a', 121), '', false)['status'] === 'toolong' && call('post', 0, 'a', str_repeat('ß', 2001), false)['status'] === 'toolong'
        && call('post', 0, str_repeat('ß', 120), '', false)['status'] === 'ok');
    check('a reply cannot be replied to', (function () use ($first) { $id = up(6, '', 'Welcome!', $first); return call('post', $id, '', 'no', false)['status'] === 'gone'; })());
    be(8);
    check('without a team you can read and upvote, and are asked to pick one to post', board::standing() === 'team' && call('post', 0, 'Hi', '', false)['status'] === 'team'
        && call('vote', $first, true) === ['votes' => 1, 'voted' => true] && page::data()['why'] !== '');
    check('a student cannot pin', refused(fn() => call('pin', $first, true)));
    be(7);
    for ($i = 0; $i < board::HOURLY; $i++) {
        $last = call('post', 0, "Post $i", '', false)['status'];
    }
    check('fifteen in an hour, and no more', $last === 'ok' && call('post', 0, 'One more', '', false)['status'] === 'limited');
    $DB->exec('DELETE FROM local_ignite_forum WHERE userid = ?', [7]);

    // Upvotes, replies and their notices.
    be(6);
    check('an upvote counts once and can be taken back', call('vote', $first, true)['votes'] === 2 && call('vote', $first, true)['votes'] === 2 && call('vote', $first, false)['votes'] === 1);
    be(5);
    check('nobody upvotes their own', refused(fn() => call('vote', $first, true)));
    $sent = [];
    be(7);
    $reply = call('post', $first, 'a title that is dropped', 'Me too', false)['post'];
    check('a reply is held as a post is, and says nothing yet', $reply['state'] === 'held' && $reply['title'] === '' && notices() === []);
    client::$asked = [];
    sol($reply['id']);
    check('Sol reads a reply with the post it answers', str_starts_with(client::$asked[0]['selection'], 'My first post') && client::$asked[0]['work'] === 'Me too');
    check('the writer hears about it once it is up', notices() === ['reply:5']);
    be(5);
    check('replies come oldest first and are counted', array_column(call('replies', $first)['posts'], 'content') === ['Welcome!', 'Me too'] && board::linked($first)['replies'] === 2);
    up(5, '', 'Thanks all', $first);
    check('no notice about a reply of your own', notices() === []);
    check('a link to a reply opens the post it is under', board::linked($reply['id'])['id'] === $first);

    // Tags and order.
    be(5);
    check('a post needs a tag from the list', call('post', 0, 'No tag', '', false, '')['status'] === 'notopic' && call('post', 0, 'Odd tag', '', false, 'gossip')['status'] === 'notopic');
    call('edit', $first, 'My first post', "Hello!\n\nHow is everyone?", 'homework');
    check('its writer can change the tag, and that waits for nobody', row($first)->topic === 'homework' && row($first)->state === 'visible' && !(int)row($first)->timeedited);
    call('edit', $first, 'My first post', "Hello!\n\nHow is everyone?");
    check('with no tag given it keeps its own', board::linked($first)['topic'] === 'homework');
    check('one tag at a time', titles(call('load', 'new', 'homework', 0)) === ['My first post'] && !in_array('My first post', titles(call('load', 'new', 'random', 0)), true)
        && titles(call('load', 'new', 'wins', 0)) === [] && count(call('load', 'new', '', 0)['posts']) > 1);
    $tagged = call('post', $first, '', 'Tagged?', false, 'wins')['post']['id'];
    check('a reply has no tag', row($tagged)->topic === null);
    $DB->exec('DELETE FROM local_ignite_forum WHERE id = ?', [$tagged]);

    // Two rooms that never see each other: high schoolers in one, college students and adults in the other.
    $prompts = [];
    be(20);
    $prompts['high'] = call('post', 0, 'A poll for high schoolers', '', false, '', '', ['Yes', 'No'])['post']['id'];
    call('pin', $prompts['high'], true);
    be(11);
    check('a college student finds a room of their own, with nothing from the high school one', board::room() === 'adult' && call('load', 'new', '', 0)['posts'] === []
        && page::data()['room'] === 'adult' && page::data()['prompt'] === null && !str_contains(page::section(), 'My first post') && str_contains(page::intro(true), 'Network with college students from every team'));
    check('a link, a reply, an upvote, a report, a change and a deletion do not reach across either', board::linked($first) === null && call('replies', $first)['posts'] === []
        && call('post', $first, '', 'Hi', false)['status'] === 'gone' && refused(fn() => call('vote', $first, true)) && refused(fn() => call('report', $first, 'unkind'))
        && refused(fn() => call('edit', $first, 'x', 'y')) && refused(fn() => call('remove', $first)) && row($first)->state === 'visible');
    check('and asking for the other room changes nothing', call('load', 'new', '', 0, 'high')['posts'] === [] && page::data(0, 'high')['room'] === 'adult');
    $sent = [];
    $network = up(11, 'Anyone here work in nursing?');
    $answered = up(12, '', 'I do! Ask me anything.', $network);
    check('college students and adults talk in one room', row($network)->room === 'adult' && row($answered)->room === 'adult' && titles(call('load', 'new', '', 0)) === ['Anyone here work in nursing?']
        && array_column(call('replies', $network)['posts'], 'author') === ['Alex Stone'] && notices() === ['reply:11']);
    be(5);
    check('a high schooler sees none of it', !in_array('Anyone here work in nursing?', titles(call('load', 'new', '', 0, 'adult')), true) && board::linked($network) === null && board::linked($answered) === null
        && call('replies', $network)['posts'] === [] && refused(fn() => call('vote', $network, true)) && refused(fn() => call('report', $network, 'unkind')) && call('post', $network, '', 'Hi', false)['status'] === 'gone');
    $id = call('post', 0, 'Let me in', '', false, 'random', 'adult')['post']['id'];
    check('and cannot post into it', row($id)->room === 'high');
    $DB->exec('DELETE FROM local_ignite_forum WHERE id = ?', [$id]);
    be(20);
    check('staff look at one room at a time', titles(call('load', 'new', '', 0, 'adult')) === ['Anyone here work in nursing?'] && !in_array('Anyone here work in nursing?', titles(call('load', 'new', '', 0)), true)
        && in_array('My first post', titles(call('load', 'new', '', 0, 'high')), true) && page::data()['room'] === 'high' && page::data(0, 'nowhere')['room'] === 'high');
    $prompts['adult'] = call('post', 0, 'A poll for college', '', false, '', 'adult', ['Yes', 'No'])['post']['id'];
    call('pin', $prompts['adult'], true);
    check('the Pin link pins a post in its own room only', board::prompt()['id'] === $prompts['high'] && board::prompt('adult')['id'] === $prompts['adult']);
    foreach (['high' => 'adult', 'adult' => 'high'] as $here => $there) {
        $made = call('post', 0, 'For everyone, from ' . $here, 'Say hi', true, 'wins', $here, ['Yes', 'No'])['post']['id'];
        [$one, $two] = [board::prompt($here), board::prompt($there)];
        check('ticking the box posts the poll for everyone, from ' . $here, $one['id'] === $made && $two['id'] !== $made && $two['title'] === $one['title'] && $two['content'] === 'Say hi' && $two['topic'] === 'wins'
            && row($two['id'])->room === $there && board::prompt('young')['title'] === $one['title'] && (int)$DB->count_records('local_ignite_forum', ['pinned' => 1]) === 3);
        $answer = call('post', $two['id'], '', 'An answer', false, '', $there)['post']['id'];
        check('and an answer stays in its room, from ' . $here, row($answer)->room === $there && board::prompt($here)['replies'] === 0 && board::prompt($there)['replies'] === 1);
        $DB->exec('DELETE FROM local_ignite_forum WHERE pinned = 1 OR id = ?', [$answer]);
    }
    $from = call('post', $network, '', 'Welcome!', false, '', 'high')['post']['id'];
    check('a staff reply stays with its post', row($from)->room === 'adult');
    $request = ['room' => 'adult'];
    $html = page::section();
    check('staff can move between the two', str_contains($html, 'room=adult#forum" aria-current="true">College</a>') && str_contains($html, 'room=high#forum">High School</a>') && str_contains($html, '"room":"adult"'));
    check('a link to a post opens its own room', str_contains(page::section($first), '"room":"high"'));
    $request = [];
    check('and so does one to the other room', str_contains(page::section($answered), '"room":"adult"'));
    be(5);
    check('a student has no such buttons', !str_contains(page::section(), 'ignite-forum__room'));
    guard::unsure(row($network), 'Not sure.');
    be(20);
    check('Needs a Look says which room a post is in', str_contains(page::desk(), 'College</span>'));
    $DB->exec("DELETE FROM local_ignite_forum WHERE room = 'adult' OR id = ?", [$prompts['high']]);
    $DB->exec('DELETE FROM local_ignite_forum_option');
    $DB->exec('DELETE FROM local_ignite_forum_flag');
    $sent = [];
    be(5);
    be(8);
    foreach (board::TOPICS as $topic) {
        get_string('topic_' . $topic, 'local_ignite_forum');
    }
    $DB->exec('UPDATE local_ignite_forum SET timecreated = timecreated - 100 WHERE id = ?', [$first]);
    check('new first, or most upvoted first', titles(call('load', 'new', '', 0))[0] === 'Hi from Theo' && titles(call('load', 'top', '', 0))[0] === 'My first post');

    // Sol sends one back.
    $id = call_as(5, 'Come find me at Lincoln High');
    $result = sol($id, ['verdict' => 'revise', 'answer' => 'Please leave out your school.']);
    check('sent back, it is hidden with the reason beside it', row($id)->state === 'hidden' && $result['verdict'] === 'revise' && board::linked($id)['reason'] === 'Please leave out your school.'
        && board::linked($id)['canedit'] && notices() === ['mine:5']);
    be(6);
    check('and nobody else can see it', board::linked($id) === null);
    be(5);
    $fixed = call('edit', $id, 'Come find me online', '');
    check('fixed, it waits for Sol again', $fixed['status'] === 'ok' && $fixed['post']['state'] === 'held' && $fixed['post']['edited'] && row($id)->reason === null);
    check('it cannot be changed while Sol reads it', refused(fn() => call('edit', $id, 'Something else', '')));
    sol($id);
    check('and then it is up', row($id)->state === 'visible');
    check('the same words again change nothing', call('edit', $id, 'Come find me online', '')['post']['state'] === 'visible');
    be(6);
    check('nobody edits or deletes for someone else', refused(fn() => call('edit', $id, 'Mine now', '')) && refused(fn() => call('remove', $id)));

    // Three in a week.
    foreach ([1, 2] as $n) {
        $bad = call_as(5, "Bad $n");
        sol($bad, ['verdict' => 'revise', 'answer' => 'No.']);
    }
    be(5);
    check('the third one in a week pauses the writer', board::standing() === 'paused' && guard::paused(5) === 'strikes' && call('post', 0, 'Hi', '', false)['status'] === 'paused'
        && refused(fn() => call('vote', up(6, 'x'), true)) && array_column(guard::waiting(), 'kind') === ['strikes']);
    be(5);
    check('they are told why, and can still read', str_contains(page::data()['why'], 'Three of your posts') && count(call('load', 'new', '', 0)['posts']) > 2);
    $told = notices();
    check('they and every adult get the bell, and nobody an email', in_array('mine:5', $told, true) && in_array('waiting:90', $told, true) && in_array('waiting:20', $told, true)
        && in_array('waiting:21', $told, true) && !preg_grep('/^serious/', $told));
    check('someone paused for this does not lock the forum', !guard::locked(time() + 30 * 86400));
    check('a student cannot unpause', refused(fn() => guard::act('unpause', 5)));
    be(20);
    guard::act('unpause', 5);
    check('an adult can, and it is settled', guard::paused(5) === '' && guard::waiting() === [] && notices() === ['mine:5']);
    $DB->exec('UPDATE local_ignite_forum_member SET timecleared = timecleared + 5 WHERE userid = ?', [5]);
    $bad = call_as(5, 'Bad 3');
    sol($bad, ['verdict' => 'revise', 'answer' => 'No.']);
    check('the count starts again after that', guard::paused(5) === '');
    $DB->exec("DELETE FROM local_ignite_forum_flag WHERE kind = 'blocked'");
    foreach ([1, 2, 3] as $n) {
        $bad = call_as(6, "Old $n");
        sol($bad, ['verdict' => 'revise', 'answer' => 'No.']);
        $DB->exec("UPDATE local_ignite_forum_flag SET timecreated = timecreated - ? WHERE kind = 'blocked' AND userid = 6", [4 * 86400]);
    }
    check('three spread over more than a week do not count together', guard::paused(6) === '');
    notices();

    // Something serious.
    foreach (check::SERIOUS as $flag) {
        $DB->exec('DELETE FROM local_ignite_forum_member');
        $DB->exec('DELETE FROM local_ignite_forum_flag');
        $id = call_as(7, 'Add me somewhere else');
        // Whatever the verdict says, the flag is enough.
        sol($id, ['verdict' => $flag === 'photos' ? 'approve' : 'revise', 'flag' => $flag, 'answer' => 'Let us keep the chat here.']);
        be(7);
        check("$flag pauses on the first try and hides the post", guard::paused(7) === 'serious' && row($id)->state === 'review' && array_column(guard::waiting(), 'kind') === ['serious']
            && str_contains(page::data()['why'], 'does not allow'));
    }
    check('its writer cannot take it away before an adult has looked', refused(fn() => call('remove', $id)) && refused(fn() => call('edit', $id, 'Never mind', '')) && !board::linked($id)['candelete']);
    check('without emails switched on, the adults get the bell only', !preg_grep('/^serious/', notices()));
    $config['local_ignite_forum']['emails'] = 1;
    $config['local_ignite_forum']['adults'] = "cofounder\nnobody_here\n";
    $id = call_as(6, 'Send me a picture of you');
    $sent = [];
    sol($id, ['verdict' => 'revise', 'flag' => 'photos', 'answer' => 'Please do not ask for photos.']);
    $words = (string)array_values(array_filter($sent, static fn($message) => $message->name === 'serious'))[0]->fullmessage;
    $told = notices();
    check('with them on, the safety account and the named adults get an email, and other staff the bell', in_array('serious:90', $told, true) && in_array('serious:20', $told, true) && in_array('waiting:21', $told, true));
    check('that notice has the name and the words', str_contains($words, 'Theo Park') && str_contains($words, 'Send me a picture of you'));

    // Nobody looks: reminders, then the lock.
    be(5);
    $now = time();
    check('not locked at first', !guard::locked() && board::standing() === '');
    guard::remind($now);
    check('no reminder before six hours', notices() === []);
    wait(6 * 3600);
    guard::remind($now);
    check('one reminder at six hours for each thing that waits', count(preg_grep('/^serious:90$/', notices())) === 2);
    guard::remind($now + 60);
    check('and not again a minute later', notices() === []);
    wait(6 * 3600);
    guard::remind($now);
    check('another at twelve', count(preg_grep('/^serious:90$/', notices())) === 2);
    wait(12 * 3600);
    guard::remind($now);
    check('and one that says it has locked', str_contains($sent[0]->subject, 'locked itself') && count(preg_grep('/^serious:90$/', notices())) === 2);
    check('after 24 hours nobody can post, and everyone can read', guard::locked() && board::standing() === 'locked' && call('post', 0, 'Hi', '', false)['status'] === 'locked'
        && refused(fn() => call('vote', up(20, 'From staff'), true)));
    be(5);
    check('reading and reporting still work', count(call('load', 'new', '', 0)['posts']) > 2 && !board::linked($first)['canreply']);
    be(20);
    check('staff can still post, and see that it is locked', board::standing() === '' && str_contains(page::desk(), 'The Campfire forum is locked because'));
    foreach (guard::waiting() as $flag) {
        guard::act('keep', (int)$flag->postid);
    }
    be(5);
    check('settling it opens the forum again', !guard::locked() && board::standing() === '');
    check('and the writer stays paused until an adult says so', guard::paused(6) === 'serious' && row($id)->state === 'hidden' && row($id)->reason === $string['reason_kept']);
    $DB->exec('DELETE FROM local_ignite_forum_member');
    notices();

    // Someone may be in danger.
    $id = call_as(7, 'I do not feel safe at home');
    sol($id, ['verdict' => 'revise', 'concern' => 'urgent', 'flag' => 'none', 'answer' => 'Thank you for telling us.']);
    be(7);
    check('someone who may need help is not paused', guard::paused(7) === '' && board::standing() === '');
    check('they read kind words and where to find help, and nobody else sees the post', row($id)->state === 'review' && str_contains(board::linked($id)['reason'], 'Thank you for telling us.')
        && str_contains(board::linked($id)['reason'], 'someone you trust (US)'));
    $told = notices();
    check('the adults hear at once', in_array('serious:90', $told, true) && in_array('mine:7', $told, true));
    be(20);
    guard::act('keep', $id);
    check('keeping it hidden leaves the kind words and sends nothing', row($id)->state === 'hidden' && str_contains(row($id)->reason, 'Thank you') && notices() === []);
    $id = call_as(7, 'Lonely this week');
    sol($id, ['concern' => 'support']);
    check('a quiet worry goes up and is passed on', row($id)->state === 'visible' && array_column(guard::waiting(), 'kind') === ['worry']);
    be(20);
    guard::act('done', (int)array_key_first(guard::waiting()));
    check('and can be marked as dealt with', guard::waiting() === [] && row($id)->state === 'visible');
    notices();

    // Reports.
    be(6);
    check('a report needs a reason from the list', refused(fn() => call('report', $first, 'boring')));
    be(8);
    work::$queued = [];
    call('report', $first, 'unkind');
    check('a report takes the post down and sends it to Sol, not to an adult', row($first)->state === 'held' && board::linked($first) === null && call('replies', $first)['posts'] === []
        && work::$queued === [['spark', $first, 5, SITEID, 0]] && guard::waiting() === [] && notices() === []);
    be(5);
    check('its writer sees that Sol is reading it', board::linked($first)['state'] === 'held' && board::linked($first)['reason'] === '');
    check('nobody reports themselves', refused(fn() => call('report', $first, 'unkind')));
    client::$asked = [];
    sol($first);
    check('Sol hears why it was reported, in our words', client::$asked[0]['place']['section'] === 'Someone reported this post: It is unkind or hurtful.');
    check('with nothing wrong it is back up, and nobody was bothered', row($first)->state === 'visible' && guard::waiting() === [] && notices() === [] && guard::asked($first) === null);
    be(8);
    call('report', $first, 'unsafe');
    check('the same person cannot take it down twice', row($first)->state === 'visible' && guard::asked($first) === null);
    $other = up(7, 'A post Sol was too kind to');
    be(8);
    call('report', $other, 'private');
    notices();
    sol($other, ['verdict' => 'revise', 'answer' => 'Leave out your school.']);
    check('when Sol agrees, it goes back to its writer', row($other)->state === 'hidden' && row($other)->reason === 'Leave out your school.' && notices() === ['mine:7'] && guard::waiting() === [] && guard::asked($other) === null);
    $DB->exec('DELETE FROM local_ignite_forum WHERE id = ?', [$other]);
    be(6);
    call('report', $first, 'unkind');
    be(5);
    sol($first, ['verdict' => 'person', 'answer' => 'It may be about a real person.']);
    check('when Sol cannot tell, an adult looks', row($first)->state === 'review' && array_column(guard::waiting(), 'kind') === ['report', 'unsure'] && notices() !== []);
    be(7);
    call('report', $first, 'unsafe');
    check('another report changes nothing then', count(guard::waiting()) === 2);
    check('a report never locks the forum', !guard::locked(time() + 30 * 86400));
    be(21);
    $desk = page::desk();
    check('an adult reads the words, who reported it and why', str_contains($desk, 'My first post') && str_contains($desk, 'Theo Park reported it:') && str_contains($desk, 'It is unkind or hurtful.')
        && str_contains($desk, 'Turn Off Theo Park') && str_contains($desk, 'Forgelings · 10th Grade'));
    guard::act('show', $first);
    check('the adult can put it back', row($first)->state === 'visible' && guard::waiting() === [] && notices() === ['mine:5']);
    guard::act('reportoff', 6);
    be(6);
    check('a prankster loses the Report button', !board::linked($first)['canreport'] && refused(fn() => call('report', $first, 'unkind')) && row($first)->state === 'visible');
    be(21);
    guard::act('reporton', 6);
    be(6);
    check('and can get it back', board::linked($first)['canreport']);
    call('report', $first, 'photo');
    $post = board::linked($first);
    check('a report about the photo leaves the post up and shows initials', row($first)->state === 'visible' && $post['picture'] === '' && $post['initials'] === 'MR' && array_column(guard::waiting(), 'kind') === ['photo']);
    be(21);
    check('the adult sees the photo', str_contains(page::desk(), '/pluginfile.php/5/user/icon/f100'));
    guard::act('photook', 5);
    check('and can bring it back', board::linked($first)['picture'] !== '' && guard::waiting() === []);
    notices();

    // Sol is away, off or unsure.
    work::$on = false;
    be(7);
    $id = call('post', 0, 'While Sol is off', '', false)['post'];
    check('with Sol off, a post waits for an adult and is never shown unread', $id['state'] === 'review' && array_column(guard::waiting(), 'note') === [$string['stuck_off']]);
    work::$on = true;
    be(20);
    guard::act('show', $id['id']);
    check('the adult can show it', row($id['id'])->state === 'visible');
    foreach (['service', 'budget', 'refused'] as $code) {
        $id = call_as(7, "Stuck $code");
        guard::stuck($id, $code);
        guard::stuck($id, $code);
        check("stuck on $code, it waits for an adult once", row($id)->state === 'review' && array_column(guard::waiting(), 'note') === [$string['stuck_' . $code]]);
        be(20);
        guard::act('keep', $id);
    }
    $id = call_as(7, 'Hmm');
    sol($id, ['verdict' => 'person', 'answer' => 'It may be about a real person.']);
    check('unsure, Sol leaves it to an adult, who reads why', row($id)->state === 'review' && board::linked($id)['reason'] === $string['reason_waiting'] && array_column(guard::waiting(), 'note') === ['It may be about a real person.']);
    be(20);
    guard::act('show', $id);
    $id = call_as(7, 'Odd answer');
    sol($id, ['verdict' => 'complete']);
    check('an answer that makes no sense goes to an adult', row($id)->state === 'review');
    be(20);
    guard::act('keep', $id);
    $id = call_as(7, 'Changed my mind');
    client::$meanwhile = static fn() => call('remove', $id);
    check('deleted while Sol was reading, it is gone', sol($id)['note'] === 'gone' && !$DB->record_exists('local_ignite_forum', ['id' => $id]));
    client::$meanwhile = null;

    // Staff.
    be(20);
    check('what is pinned for the week has to be a poll', call('post', 0, 'No choices', '', true)['status'] === 'pollfew' && !board::linked($first)['canpin'] && refused(fn() => call('pin', $first, true)));
    $prompt = call('post', 0, 'What are you proud of this week?', '', true, '', '', ['Yes', 'No'])['post'];
    check('staff are not checked, carry their own tag and can pin the prompt', $prompt['state'] === 'visible' && $prompt['pinned'] && $prompt['tag'] === 'Co-Founder' && $prompt['team'] === '');
    be(21);
    $second = call('post', 0, 'New week, new prompt', '', true, '', '', ['Red', 'Blue'])['post'];
    be(5);
    check('one prompt at a time, on top and not in the list', board::prompt()['id'] === $second['id'] && board::prompt()['tag'] === 'Ignite Team' && in_array('What are you proud of this week?', titles(call('load', 'new', '', 0)), true)
        && !in_array('New week, new prompt', titles(call('load', 'new', '', 0)), true));
    check('the prompt carries the Monday of its week, and so does the box that pins one', page::data()['text']['prompt'] === 'Weekly Poll: ' . page::monday(board::prompt()['time'])
        && page::data()['text']['pin'] === 'Pin it as Weekly Poll: ' . page::monday(time()) . ' for Everyone');
    // Middle schoolers, younger students and everyone else without a forum.
    be(20);
    $young = board::prompt('young');
    foreach ([9 => 'a 7th grader', 10 => 'someone with no grade', 13 => 'someone who chose Other'] as $who => $name) {
        be($who);
        $data = page::data();
        check("$name gets the weekly poll and nothing else", !board::can_enter() && str_contains(page::section(), '"pollonly":true') && !str_contains(page::section(), 'My first post')
            && $data['prompt']['id'] === $young['id'] && $data['first']['posts'] === [] && $data['prompt']['canpick'] && !$data['prompt']['canvote'] && !$data['prompt']['canreply'] && !$data['prompt']['canreport']);
        check("$name can vote in it", call('pick', $young['id'], $young['poll'][0]['id'])['picked'] === $young['poll'][0]['id']);
        check("$name still cannot write, reply, upvote or report", refused(fn() => call('post', 0, 'Hi', '', false)) && refused(fn() => call('post', $young['id'], '', 'Hi', false))
            && refused(fn() => call('vote', $young['id'], true)) && refused(fn() => call('report', $young['id'], 'unkind')) && refused(fn() => call('replies', $young['id'])));
        check("$name cannot vote in the high school copy", refused(fn() => call('pick', $second['id'], $second['poll'][0]['id'])) && page::data($second['id'])['linked'] === null);
    }
    check('their votes are counted together', call('pick', $young['id'], $young['poll'][1]['id'])['pollvotes'] === 3);
    check('before picking a team they read about the teams', str_contains(page::intro(true), 'Pick your team'));
    foreach ([1 => 'a guest', 0 => 'someone signed out'] as $who => $name) {
        be($who);
        check("$name cannot vote", page::section() === '' && refused(fn() => call('pick', $young['id'], $young['poll'][0]['id'])));
    }
    be(5);
    check('a high schooler cannot vote in the copy for everyone else', refused(fn() => call('pick', $young['id'], $young['poll'][0]['id'])) && board::linked($young['id']) === null);
    $all = call('pick', $second['id'], $second['poll'][0]['id']);
    be(11);
    $college = board::prompt();
    $more = call('pick', $college['id'], $college['poll'][1]['id']);
    be(9);
    $now = page::data()['prompt'];
    check('everyone\'s votes are one total, whatever the grade', $all['pollvotes'] === 4 && $more['pollvotes'] === 5 && $now['pollvotes'] === 5 && $now['counted']
        && array_column($now['poll'], 'votes') === array_column($more['poll'], 'votes') && array_sum(array_column($now['poll'], 'votes')) === 5);
    $DB->exec('DELETE FROM local_ignite_forum_choice WHERE userid IN (5, 11)');
    be(21);
    $request = ['room' => 'young'];
    check('staff can look at that poll too', str_contains(page::section(), 'room=young#forum" aria-current="true">Everyone Else</a>') && page::data(0, 'young')['prompt']['pollvotes'] === 3);
    $request = [];
    check('nobody replies to it, staff neither', call('post', $young['id'], '', 'Hi', false)['status'] === 'gone');
    check('a pinned poll keeps its choices', call('edit', $young['id'], 'New week, new prompt', '')['status'] === 'pollfew');
    be(5);
    $moment = static fn(string $when): int => (new DateTimeImmutable($when, new DateTimeZone('America/Los_Angeles')))->getTimestamp();
    check('a week runs Monday to Sunday in Campfire time', page::monday($moment('2026-12-24 12:00')) === 'December 21' && page::monday($moment('2026-12-21 00:00')) === 'December 21'
        && page::monday($moment('2026-12-27 23:59')) === 'December 21' && page::monday($moment('2026-12-28 00:00')) === 'December 28' && page::monday($moment('2027-01-02 09:00')) === 'December 28');
    check('a student who asks to pin is not obeyed', (function () { $id = call('post', 0, 'Pin me', '', true)['post']['id']; sol($id); return !(int)row($id)->pinned; })());
    call('report', $second['id'], 'unkind');
    sol($second['id'], ['verdict' => 'person']);
    be(21);
    check('nobody settles a report about themselves', refused(fn() => guard::act('show', $second['id'])) && str_contains(page::desk(), 'Someone else has to look'));
    be(20);
    guard::act('show', $second['id']);
    check('staff see the button and the count', str_contains(page::section(), 'Needs a Look (0)'));
    notices();
    be(5);
    work::$queued = [];
    call('report', $prompt['id'], 'unkind');
    check('a co-founder\'s post stays up while Sol reads the report', row($prompt['id'])->state === 'visible' && work::$queued === [['spark', $prompt['id'], 20, SITEID, 0]] && guard::waiting() === [] && notices() === []);
    sol($prompt['id']);
    check('cleared, the report is closed', guard::asked($prompt['id']) === null && row($prompt['id'])->state === 'visible' && guard::waiting() === [] && notices() === []);
    be(7);
    call('report', $prompt['id'], 'unsafe');
    sol($prompt['id'], ['verdict' => 'revise', 'flag' => 'contact', 'answer' => 'No.']);
    $told = notices();
    check('not cleared, it stays up and an adult hears', row($prompt['id'])->state === 'visible' && guard::paused(20) === '' && array_column(guard::waiting(), 'kind') === ['report'] && $told !== [] && !in_array('mine:20', $told, true));
    be(21);
    check('the staff page offers to close it', str_contains(page::desk(), $string['act_done']) && !str_contains(page::desk(), $string['act_keep']));
    guard::act('done', (int)array_key_first(guard::waiting()));
    check('closed, the post is still up', guard::waiting() === [] && row($prompt['id'])->state === 'visible');
    work::$on = false;
    be(6);
    call('report', $prompt['id'], 'unkind');
    check('with Sol off, the report goes to an adult and the post stays up', row($prompt['id'])->state === 'visible' && array_column(guard::waiting(), 'kind') === ['report']);
    work::$on = true;
    be(21);
    guard::act('done', (int)array_key_first(guard::waiting()));
    notices();
    check('only a co-founder\'s tag counts', board::founder(20) && !board::founder(21) && !board::founder(5) && !board::founder(0));

    // Polls.
    $DB->exec('DELETE FROM local_ignite_forum_option');
    $DB->exec('DELETE FROM local_ignite_forum_choice');
    be(5);
    $ask = static fn(array $options, string $title = 'Best snack?', bool $pin = false): array => call('post', 0, $title, 'Pick one', $pin, 'random', '', $options);
    check('a poll needs two different choices, and not too many or too long', $ask(['Chips'])['status'] === 'pollfew' && $ask(['Chips', '  '])['status'] === 'pollfew' && $ask(['Chips', ' CHIPS '])['status'] === 'pollsame'
        && $ask(['a', 'b', 'c', 'd', 'e', 'f', 'g'])['status'] === 'toolong' && $ask(['a', str_repeat('ß', 81)])['status'] === 'toolong');
    $made = $ask([" Chips\n ", '', 'Fruit', '<b>Cake</b>'])['post'];
    $id = $made['id'];
    check('its choices are saved tidy and in order, and nobody can vote while it waits', array_column($made['poll'], 'words') === ['Chips', 'Fruit', '<b>Cake</b>'] && $made['state'] === 'held' && !$made['canpick']
        && refused(fn() => call('pick', $id, $made['poll'][0]['id'])));
    client::$asked = [];
    sol($id);
    check('Sol reads the choices too', client::$asked[0]['work'] === "Best snack?\n\nPick one\n\nThe post has a poll with these choices:\n- Chips\n- Fruit\n- <b>Cake</b>");
    [$chips, $fruit, $cake] = array_column($made['poll'], 'id');
    be(7);
    $seen = board::linked($id);
    check('before voting you see the choices and how many voted, not how the votes fall', $seen['canpick'] && !$seen['counted'] && $seen['picked'] === 0 && $seen['pollvotes'] === 0);
    $answer = call('pick', $id, $chips);
    check('one vote each', $answer['picked'] === $chips && $answer['counted'] && $answer['pollvotes'] === 1 && array_column($answer['poll'], 'votes') === [1, 0, 0]);
    check('which can move', array_column(call('pick', $id, $fruit)['poll'], 'votes') === [0, 1, 0] && call('pick', $id, $fruit)['pollvotes'] === 1);
    be(8);
    $seen = board::linked($id);
    check('someone who has not voted is not sent the count', $seen['pollvotes'] === 1 && array_column($seen['poll'], 'votes') === [0, 0, 0] && !$seen['counted']);
    check('without a team you can vote, as you can upvote', array_column(call('pick', $id, $chips)['poll'], 'votes') === [1, 1, 0]);
    be(5);
    $seen = board::linked($id);
    check('the writer sees the count and has a vote too', $seen['counted'] && $seen['picked'] === 0 && array_column($seen['poll'], 'votes') === [1, 1, 0] && call('pick', $id, $cake)['pollvotes'] === 3);
    be(11);
    check('nobody votes from the other room', refused(fn() => call('pick', $id, $chips)));
    be(7);
    $other = up(7, 'No poll here');
    check('a choice belongs to its own post', refused(fn() => call('pick', $other, $chips)) && refused(fn() => call('pick', $id, 999999)) && board::linked($other)['poll'] === [] && !board::linked($other)['canpick']);
    check('nothing sent to the page says who voted for what', !str_contains(json_encode(board::linked($id)), 'userid') && !str_contains(json_encode(board::linked($id)), 'Sam'));
    be(5);
    call('edit', $id, 'Best snack ever?', 'Pick one', '', ['Chips', 'Fruit', '<b>Cake</b>']);
    sol($id);
    check('new words keep the votes', board::linked($id)['pollvotes'] === 3 && board::linked($id)['title'] === 'Best snack ever?');
    $changed = call('edit', $id, 'Best snack ever?', 'Pick one', '', ['Chips', 'Fruit', 'Popcorn'])['post'];
    check('new choices go back to Sol and start the votes over', $changed['state'] === 'held' && $changed['pollvotes'] === 0 && array_column($changed['poll'], 'words') === ['Chips', 'Fruit', 'Popcorn']
        && !$DB->record_exists('local_ignite_forum_choice', ['postid' => $id]));
    sol($id, ['verdict' => 'person', 'answer' => 'Hmm.']);
    be(20);
    check('an adult reads the choices on the staff page', str_contains(page::desk(), '<li dir="auto">Popcorn</li>'));
    guard::act('show', $id);
    call('pick', $id, board::linked($id)['poll'][2]['id']);
    $prompt = $ask(['Yes', 'No'], 'Ready for the week?', true)['post'];
    $copy = board::prompt('adult');
    check('a poll pinned as the prompt has choices of its own in each room', array_column($copy['poll'], 'words') === ['Yes', 'No'] && $copy['id'] !== $prompt['id'] && !array_intersect(array_column($copy['poll'], 'id'), array_column($prompt['poll'], 'id')));
    call('pick', $prompt['id'], $prompt['poll'][0]['id']);
    check('someone who sees more than one copy still has one vote', call('pick', $copy['id'], $copy['poll'][1]['id'])['pollvotes'] === 1 && board::prompt('high')['picked'] === $prompt['poll'][1]['id']
        && $DB->count_records('local_ignite_forum_choice', ['postid' => $prompt['id']]) === 0 && $DB->count_records('local_ignite_forum_choice', ['postid' => $copy['id']]) === 1);
    call('edit', $copy['id'], 'Ready for the month?', 'Be honest', '', ['Yes', 'No', 'Maybe']);
    check('a change to it changes it in every room, and new choices start the votes over', !array_filter(['high', 'adult', 'young'], static fn($one) => board::prompt($one)['title'] !== 'Ready for the month?'
        || board::prompt($one)['content'] !== 'Be honest' || array_column(board::prompt($one)['poll'], 'words') !== ['Yes', 'No', 'Maybe'] || board::prompt($one)['pollvotes'] !== 0));
    call('pin', $prompt['id'], false);
    check('its choices stay while it is still pinned in another room', call('edit', $prompt['id'], 'Ready for the month?', 'Be honest')['status'] === 'pollfew');
    call('remove', $copy['id']);
    call('remove', board::prompt('young')['id']);
    call('remove', $prompt['id']);
    be(5);
    call('remove', $id);
    check('a deleted poll takes its choices and votes with it', $DB->count_records('local_ignite_forum_option') === 0 && $DB->count_records('local_ignite_forum_choice') === 0);
    $id = $ask(['Yes', 'No'], 'Gone?')['post']['id'];
    sol($id);
    call('pick', $id, board::linked($id)['poll'][0]['id']);
    be(7);
    call('pick', $id, board::linked($id)['poll'][1]['id']);
    be(5);
    check('without its choices a post is an ordinary one again', call('edit', $id, 'Gone?', 'Pick one')['post']['poll'] === [] && $DB->count_records('local_ignite_forum_choice') === 0);
    sol($id);
    $id = up(7, 'Who stays?');
    be(7);
    call('edit', $id, 'Who stays?', '', '', ['Me', 'You']);
    sol($id);
    be(5);
    call('pick', $id, board::linked($id)['poll'][0]['id']);
    check('a reply has no poll', call('post', $id, '', 'Me', false, '', '', ['a', 'b'])['post']['poll'] === []);
    notices();

    // Deleting.
    be(5);
    check('a post with replies leaves an empty place', call('remove', $first) === ['kept' => true] && (int)row($first)->userid === 0 && row($first)->title === null && row($first)->content === null);
    foreach ([7 => 'a student', 20 => 'staff'] as $who => $name) {
        be($who);
        check("which $name no longer sees, nor its replies", board::linked($first) === null && board::linked($reply['id']) === null && call('replies', $first)['posts'] === []
            && !in_array($first, array_column(board::load()['posts'], 'id'), true));
    }
    board::user_deleted((function () { $event = new \core\event\user_deleted(); $event->objectid = 6; return $event; })());
    board::user_deleted((function () { $event = new \core\event\user_deleted(); $event->objectid = 5; return $event; })());
    check('someone\'s posts, upvotes and notes go with their account', !$DB->record_exists('local_ignite_forum', ['userid' => 6]) && !$DB->record_exists('local_ignite_forum_vote', ['userid' => 6])
        && !$DB->record_exists('local_ignite_forum_flag', ['userid' => 6]) && !$DB->record_exists('local_ignite_forum_flag', ['byid' => 6]) && !$DB->record_exists('local_ignite_forum_member', ['userid' => 6]) && !$DB->record_exists('local_ignite_forum_choice', ['userid' => 5]) && $DB->count_records('local_ignite_forum_option') === 2);
    be(7);
    check('the last reply takes the empty place with it', call('remove', $reply['id']) === ['kept' => false] && !$DB->record_exists('local_ignite_forum', ['id' => $first]));

    // What travels to the page.
    $DB->exec('INSERT INTO local_ignite_forum (userid, parent, title, content, state, timecreated, timemodified) VALUES (?, 0, ?, ?, ?, ?, ?)',
        [7, '</script><b>hi</b>', '<img src=x onerror=alert(1)>', 'visible', time(), time()]);
    $html = page::section();
    check('words cannot break out of the page', str_contains($html, 'ignite-forum-data') && !str_contains($html, '<b>hi') && !str_contains($html, '<img src=x'));
    $DB->exec("UPDATE local_ignite_forum SET state = 'hidden' WHERE title LIKE '</script>%'");
    be(20);
    check('or out of the staff page', str_contains(page::desk(), '&lt;b&gt;hi') && !str_contains(page::desk(), '<img src=x'));
    be(7);
    check('a student cannot use the staff page\'s buttons', refused(fn() => guard::act('show', 1)) && refused(fn() => guard::act('photook', 7)));

    // The files agree with each other.
    $functions = $capabilities = $messageproviders = [];
    require $dir . '/db/services.php';
    require $dir . '/db/access.php';
    require $dir . '/db/messages.php';
    $script = file_get_contents($dir . '/forum.js');
    preg_match_all("/call\('(\w+)'/", $script, $called);
    check('every service exists, and the page uses them all', array_diff(array_map(static fn($name) => 'local_ignite_forum_' . $name, $called[1]), array_keys($functions)) === []
        && count(array_unique($called[1])) === count($functions) && !array_filter($functions, static fn($one) => !class_exists($one['classname'])));
    preg_match_all('/\bT\.([a-z_]+)/', $script, $used);
    check('every word the page uses is handed over', array_diff($used[1], page::TEXT) === []);
    foreach (page::TEXT as $key) {
        get_string('ui_' . $key, 'local_ignite_forum');
    }
    check('no email about someone\'s own posts, ever', $messageproviders['reply']['defaults']['email'] === MESSAGE_DISALLOWED && $messageproviders['mine']['defaults']['email'] === MESSAGE_DISALLOWED
        && $messageproviders['waiting']['defaults']['email'] === MESSAGE_DISALLOWED);
    foreach (array_keys($messageproviders) as $name) {
        get_string('messageprovider:' . $name, 'local_ignite_forum');
    }

    echo $failures ? 'FAILED ' . count($failures) . " of $checks:\n- " . implode("\n- ", $failures) . "\n" : "PASS: $checks forum checks.\n";
    exit($failures ? 1 : 0);
}
