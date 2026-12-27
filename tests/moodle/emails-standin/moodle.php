<?php
// Stand-ins for the parts of Moodle that local_ignite_emails calls, so the plugin's own code runs without a Moodle
// site: in `php tests/ignite-emails.php`, and behind `node scripts/preview-moodle-emails.mjs` for the browser checks.
// Templates and pictures are kept as plain files in the folder named by IGNITE_EMAILS_STANDIN_DATA.

namespace core_external {
    class external_value {
        public function __construct(public $type = null, public string $desc = '', public int $required = 1, public $default = null) {
        }
    }
    class external_function_parameters {
        public function __construct(public array $keys = []) {
        }
    }
    class external_api {
        public static function validate_parameters(external_function_parameters $description, array $params): array {
            $clean = [];
            foreach ($description->keys as $key => $value) {
                if (array_key_exists($key, $params)) {
                    $clean[$key] = $value->type === PARAM_ALPHA ? preg_replace('/[^a-zA-Z]/', '', (string)$params[$key]) : $params[$key];
                } else if ($value->required === VALUE_DEFAULT) {
                    $clean[$key] = $value->default;
                } else {
                    throw new \invalid_parameter_exception('Missing ' . $key);
                }
            }
            return $clean;
        }
        public static function validate_context($context): void {
        }
    }
}

namespace core_privacy\local\metadata {
    interface null_provider {
        public static function get_reason(): string;
    }
}

namespace {
    define('MOODLE_INTERNAL', true);
    define('CONTEXT_SYSTEM', 10);
    define('PARAM_ALPHA', 'alpha');
    define('PARAM_RAW', 'raw');
    define('PARAM_BOOL', 'bool');
    define('VALUE_REQUIRED', 1);
    define('VALUE_DEFAULT', 0);
    define('RISK_SPAM', 1);
    define('RISK_XSS', 4);
    define('CAP_ALLOW', 1);
    define('MATURITY_BETA', 100);
    define('MATURITY_STABLE', 200);

    /** The pretend site: where it keeps things, who is signed in, and what they may do. */
    final class standin {
        public static string $plugin = '';
        public static array $strings = [];
        /** In a command-line check, the picture pluginfile would have sent. */
        public static $sent = null;

        public static function data(string $path = ''): string {
            $root = rtrim((string)getenv('IGNITE_EMAILS_STANDIN_DATA'), '/');
            if ($root === '') {
                throw new RuntimeException('IGNITE_EMAILS_STANDIN_DATA is not set');
            }
            if (!is_dir($root)) {
                mkdir($root, 0700, true);
            }
            return $root . ($path === '' ? '' : '/' . $path);
        }

        /** signedin, role (manager or student) and sesskey, shared by every request to the pretend site. */
        public static function session(?array $change = null): array {
            $file = self::data('session.json');
            $session = (is_file($file) ? json_decode((string)file_get_contents($file), true) : null)
                ?: ['signedin' => true, 'role' => 'manager', 'sesskey' => 'standin' . bin2hex(random_bytes(5))];
            if ($change !== null || !is_file($file)) {
                $session = array_merge($session, $change ?? []);
                file_put_contents($file, json_encode($session), LOCK_EX);
            }
            return $session;
        }

        public static function reset(): void {
            $root = self::data();
            $items = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
            foreach ($items as $item) {
                $item->isDir() ? rmdir($item->getPathname()) : unlink($item->getPathname());
            }
        }
    }

    class moodle_exception extends Exception {
        public function __construct(public string $errorcode, public string $module = '', string $link = '', public $a = null) {
            parent::__construct(get_string($errorcode, $module, $a));
        }
    }
    class invalid_parameter_exception extends moodle_exception {
        public function __construct(string $debuginfo = '') {
            parent::__construct('invalidparameter', 'debug', '', $debuginfo);
        }
    }
    class required_capability_exception extends moodle_exception {
    }

    final class context_system {
        public int $id = 1;
        public int $contextlevel = CONTEXT_SYSTEM;
        public static function instance(): self {
            return new self();
        }
    }

    final class moodle_url {
        public function __construct(private string $path, private array $params = []) {
        }
        public function out(bool $escaped = true): string {
            global $CFG;
            $url = $CFG->wwwroot . $this->path . ($this->params ? '?' . http_build_query($this->params) : '');
            return $escaped ? htmlspecialchars($url) : $url;
        }
        public static function make_pluginfile_url($contextid, $component, $area, $itemid, $pathname, $filename): self {
            return new self("/pluginfile.php/$contextid/$component/$area/$itemid$pathname" . rawurlencode($filename));
        }
    }

    /** One table per JSON file. Only what the plugin uses: equality conditions and simple ordering. */
    final class standin_db {
        private function file(string $table): string {
            return standin::data('table-' . $table . '.json');
        }
        private function rows(string $table): array {
            $file = $this->file($table);
            return is_file($file) ? array_map(static fn($row) => (object)$row, json_decode((string)file_get_contents($file), true) ?: []) : [];
        }
        private function write(string $table, array $rows): void {
            file_put_contents($this->file($table), json_encode(array_values($rows)), LOCK_EX);
        }
        private static function matches(stdClass $row, ?array $conditions): bool {
            foreach ($conditions ?? [] as $field => $value) {
                if ((string)($row->$field ?? '') !== (string)$value) {
                    return false;
                }
            }
            return true;
        }
        public function get_records(string $table, ?array $conditions = null, string $sort = ''): array {
            $rows = array_values(array_filter($this->rows($table), static fn($row) => self::matches($row, $conditions)));
            $order = array_filter(array_map('trim', explode(',', $sort)));
            usort($rows, static function ($a, $b) use ($order) {
                foreach ($order as $part) {
                    [$field, $direction] = array_pad(preg_split('/\s+/', $part), 2, 'ASC');
                    $compared = ($a->$field ?? 0) <=> ($b->$field ?? 0);
                    if ($compared !== 0) {
                        return strtoupper($direction) === 'DESC' ? -$compared : $compared;
                    }
                }
                return 0;
            });
            $keyed = [];
            foreach ($rows as $row) {
                $keyed[$row->id] = $row;
            }
            return $keyed;
        }
        public function get_record(string $table, array $conditions) {
            $found = $this->get_records($table, $conditions);
            return $found ? reset($found) : false;
        }
        public function insert_record(string $table, stdClass $record): int {
            $rows = $this->rows($table);
            foreach ($rows as $row) {
                if ($table === 'local_ignite_emails_tpl' && $row->templateid === $record->templateid) {
                    throw new RuntimeException('Duplicate templateid: the table has a unique index on it');
                }
            }
            $record->id = $rows ? max(array_map(static fn($row) => (int)$row->id, $rows)) + 1 : 1;
            $rows[] = clone $record;
            $this->write($table, $rows);
            return $record->id;
        }
        public function update_record(string $table, stdClass $record): bool {
            $rows = $this->rows($table);
            foreach ($rows as $index => $row) {
                if ((int)$row->id === (int)$record->id) {
                    $rows[$index] = (object)array_merge((array)$row, (array)$record);
                }
            }
            $this->write($table, $rows);
            return true;
        }
        public function delete_records(string $table, ?array $conditions = null): bool {
            $this->write($table, array_filter($this->rows($table), static fn($row) => !self::matches($row, $conditions)));
            return true;
        }
    }

    final class standin_stored_file {
        public function __construct(private string $path, private int $contextid, private int $itemid) {
        }
        public function get_contextid(): int {
            return $this->contextid;
        }
        public function get_itemid(): int {
            return $this->itemid;
        }
        public function get_filename(): string {
            return basename($this->path);
        }
        public function get_filesize(): int {
            return (int)filesize($this->path);
        }
        public function get_timecreated(): int {
            return (int)filemtime($this->path);
        }
        public function get_mimetype(): string {
            return (string)(getimagesize($this->path)['mime'] ?? 'application/octet-stream');
        }
        public function get_imageinfo() {
            $size = getimagesize($this->path);
            return $size ? ['width' => $size[0], 'height' => $size[1], 'mimetype' => $size['mime']] : false;
        }
        public function get_content(): string {
            return (string)file_get_contents($this->path);
        }
        public function is_directory(): bool {
            return false;
        }
        public function delete(): bool {
            unlink($this->path);
            @rmdir(dirname($this->path));
            return true;
        }
    }

    final class standin_file_storage {
        private function area(int $contextid, string $component, string $filearea): string {
            return standin::data("files/$contextid/$component/$filearea");
        }
        public function get_area_files($contextid, $component, $filearea, $itemid = false, $sort = '', $includedirs = true): array {
            $files = [];
            foreach (glob($this->area((int)$contextid, $component, $filearea) . '/' . ($itemid === false ? '*' : (int)$itemid) . '/*') ?: [] as $path) {
                $files[] = new standin_stored_file($path, (int)$contextid, (int)basename(dirname($path)));
            }
            if (str_contains((string)$sort, 'timecreated DESC')) {
                usort($files, static fn($a, $b) => [$b->get_timecreated(), $b->get_itemid()] <=> [$a->get_timecreated(), $a->get_itemid()]);
            }
            return $files;
        }
        public function get_file($contextid, $component, $filearea, $itemid, $filepath, $filename) {
            $path = $this->area((int)$contextid, $component, $filearea) . '/' . (int)$itemid . '/' . basename((string)$filename);
            return is_file($path) ? new standin_stored_file($path, (int)$contextid, (int)$itemid) : false;
        }
        public function create_file_from_string($record, $content) {
            $record = (object)$record;
            $folder = $this->area((int)$record->contextid, $record->component, $record->filearea) . '/' . (int)$record->itemid;
            mkdir($folder, 0700, true);
            file_put_contents($folder . '/' . basename($record->filename), $content);
            return new standin_stored_file($folder . '/' . basename($record->filename), (int)$record->contextid, (int)$record->itemid);
        }
    }

    final class admin_externalpage {
        public function __construct(public string $name, public string $visiblename, public $url, public $req_capability = 'moodle/site:config') {
        }
    }
    final class admin_settingpage {
        public array $settings = [];
        public function __construct(public string $name, public string $visiblename) {
        }
        public function add(object $setting): void {
            $this->settings[] = $setting;
        }
    }
    final class admin_setting_heading {
        public function __construct(public string $name, public string $visiblename, public string $information) {
        }
    }
    final class admin_setting_configcheckbox {
        public function __construct(public string $name, public string $visiblename, public string $description, public $default) {
        }
    }
    final class html_writer {
        public static function tag(string $tag, string $text): string {
            return "<$tag>$text</$tag>";
        }
        public static function link(moodle_url $url, string $text, array $attributes = []): string {
            return '<a href="' . $url->out() . '">' . $text . '</a>';
        }
    }
    /** The settings tree, as far as a plugin adding its pages to it is concerned. */
    final class standin_admin {
        public array $added = [];
        public bool $fulltree = true;
        public function __construct(private array $categories = ['server', 'email', 'reports', 'localplugins']) {
        }
        public function locate(string $name) {
            return in_array($name, $this->categories, true) ? (object)['name' => $name] : null;
        }
        public function add(string $parent, $page): bool {
            if (!$this->locate($parent)) {
                throw new RuntimeException("Settings category '$parent' does not exist");
            }
            $this->added[] = ['parent' => $parent, 'page' => $page];
            return true;
        }
    }

    function get_file_storage(): standin_file_storage {
        return new standin_file_storage();
    }
    function get_string(string $key, string $component = '', $a = null): string {
        if ($component === 'local_ignite_emails') {
            if (!standin::$strings) {
                $string = [];
                require standin::$plugin . '/lang/en/local_ignite_emails.php';
                standin::$strings = $string;
            }
            if (!isset(standin::$strings[$key])) {
                throw new RuntimeException("Missing language string: $key");
            }
            return str_replace('{$a}', (string)$a, standin::$strings[$key]);
        }
        return $key;
    }
    function get_config(string $component, string $name) {
        return $component === 'local_ignite_emails' && $name === 'artworksite' ? (getenv('IGNITE_EMAILS_STANDIN_ARTWORK') ?: false) : false;
    }
    function sesskey(): string {
        return standin::session()['sesskey'];
    }
    function has_capability(string $capability, $context): bool {
        $session = standin::session();
        return $session['signedin'] && $session['role'] === 'manager' && $capability === 'local/ignite_emails:manage';
    }
    function require_capability(string $capability, $context): void {
        if (!has_capability($capability, $context)) {
            throw new required_capability_exception('nopermissions', 'error', '', $capability);
        }
    }
    function require_login($course = null, $autologinguest = true): void {
        if (standin::session()['signedin']) {
            return;
        }
        if (defined('AJAX_SCRIPT') || PHP_SAPI === 'cli') {
            throw new moodle_exception('servicerequireslogin', 'webservice');
        }
        header('Location: /login/index.php');
        exit;
    }
    function optional_param(string $name, $default, $type) {
        return $_GET[$name] ?? $_POST[$name] ?? $default;
    }
    function s($text): string {
        return htmlspecialchars((string)$text, ENT_QUOTES | ENT_HTML5);
    }
    function send_stored_file($file, $lifetime = null, $filter = 0, $forcedownload = false, array $options = []): void {
        if (PHP_SAPI === 'cli') {
            standin::$sent = $file;
            return;
        }
        header('Content-Type: ' . $file->get_mimetype());
        header('Cache-Control: public, max-age=' . (int)$lifetime);
        echo $file->get_content();
        exit;
    }

    spl_autoload_register(static function (string $class): void {
        if (str_starts_with($class, 'local_ignite_emails\\')) {
            require standin::$plugin . '/classes/' . str_replace('\\', '/', substr($class, strlen('local_ignite_emails\\'))) . '.php';
        }
    });

    $GLOBALS['DB'] = new standin_db();
    $GLOBALS['PAGE'] = new class {
        public function set_context($context): void {
        }
        public function set_url($url, $params = null): void {
        }
    };
}