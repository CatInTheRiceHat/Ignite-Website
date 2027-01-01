<?php
// Checks the sign-up plugin without a Moodle site: its own code runs against the small stand-ins below.
// Run with: php tests/ignite-signup.php
namespace core\event {
    final class user_created {
        private function __construct(private int $id) {}
        public static function create_from_userid(int $id): self { return new self($id); }
        public function trigger(): void { \world::$steps[] = 'event ' . $this->id; }
    }
    final class user_updated {
        private function __construct(private int $id) {}
        public static function create_from_userid(int $id): self { return new self($id); }
        public function trigger(): void { \world::$steps[] = 'updated ' . $this->id; }
    }
}
namespace core\session {
    final class manager {
        public static bool $loggedinas = false;
        public static function is_loggedinas(): bool { return self::$loggedinas; }
    }
}
namespace core_privacy\local\sitepolicy {
    final class manager {
        public function get_redirect_url(bool $forguests): ?string { return \world::$policyurl; }
    }
}
namespace core_user\hook { final class after_login_completed {} }
namespace core\hook { final class after_config {} }
namespace core\hook\output {
    final class before_footer_html_generation {
        public string $html = '';
        public function add_html(string $html): void { $this->html .= $html; }
    }
}
namespace local_ignite_signup {
    // The launch gate and the repeat sign-up check have tests of their own.
    final class gate {
        public const NOTICE = 'ignitelaunch';
        public static bool $applies = false;
        public static function applies(): bool { return self::$applies; }
        public static function allowed(): bool { global $USER; return !empty($USER->staff); }
        /** Asked on every page through lib.php, and once more, with nothing given, by the page with the questions. Only that one is noted. */
        public static function enforce(bool $noredirect = false): void { if (!func_num_args()) { \world::$steps[] = 'gate asked'; } }
        public static function status(): string { return 'open'; }
        public static function after_login(object $hook): void {}
        public static function login_notice(object $hook): void {}
    }
    final class signup_merge {
        public static function handle(\stdClass $data): void {
            if (\world::$merges === null) { return; }
            \world::$steps[] = 'merge asked';
            if (\world::$merges) { throw new \page_ended('connected'); }
        }
    }
}
namespace tool_policy {
    final class policy_version { public const AUDIENCE_LOGGEDIN = 1; }
    final class api {
        public static function list_current_versions(int $audience): array {
            return array_map(static fn(int $id): \stdClass => (object)['id' => $id], \world::$policies);
        }
        public static function get_current_versions_ids(int $audience): array { return \world::$policies; }
        public static function accept_policies(array $versions, int $userid): void {
            \world::$steps[] = 'agreed ' . implode(',', $versions) . " for $userid";
        }
    }
}
namespace core_privacy\local\metadata { interface null_provider { public static function get_reason(): string; } }

namespace {
    define('MOODLE_INTERNAL', true);
    define('MATURITY_STABLE', 200);
    const PLUGIN = __DIR__ . '/../moodle/local/ignite_signup';

    /** Everything the stand-ins answer from, and everything they record. */
    final class world {
        public static array $config = ['confirmemail' => 0];
        /** @var string[] what happened, in order */
        public static array $steps = [];
        /** @var stdClass[] accounts as they were handed to Moodle */
        public static array $accounts = [];
        public static bool $createfails = false;
        /** null: the repeat sign-up check is off; true or false: whether it connects this sign-up */
        public static ?bool $merges = null;
        /** @var int[] accounts with a required sign-up question left empty */
        public static array $owing = [];
        /** The answer to Grade on an account, by its id. */
        public static array $grades = [];
        public static string $sql = '';
        public static array $preferences = [];
        /** where Moodle would send someone with policies still to agree to; null when there are none */
        public static ?string $policyurl = null;
        /** @var standin_field[] every profile field of the site */
        public static array $profilefields = [];
        /** @var array[] the outside sign-ins the login page offers; null while that sign-in method is off */
        public static ?array $providers = null;
        /** @var array<int, int> when an outside account was joined to an account, by account id */
        public static array $links = [];
        /** how many accounts have the address asked about */
        public static int $sameaddress = 1;
        /** @var int[] accounts whose email was never confirmed */
        public static array $unconfirmed = [];
        /** @var int[] policy versions in force, and what the visitor's session holds before signing up */
        public static array $policies = [];
        public static array $presignup = [];
        /** what was saved, by profile field short name */
        public static array $saved = [];
        public static function reset(): void {
            global $CFG, $SCRIPT, $PAGE, $OUTPUT, $USER, $SESSION, $DB;
            self::$config = ['confirmemail' => 0];
            self::$owing = [];
            self::$grades = [];
            self::$sql = '';
            self::$preferences = [];
            self::$policyurl = null;
            self::$profilefields = [];
            self::$saved = [];
            self::$providers = null;
            self::$links = [];
            self::$sameaddress = 1;
            self::$unconfirmed = [];
            self::$policies = [];
            self::$presignup = [];
            $CFG->sitepolicyhandler = 'tool_policy';
            $_SERVER['REQUEST_TIME'] = 1000;
            $_GET = [];
            $CFG->mnet_localhost_id = 1;
            \core\session\manager::$loggedinas = false;
            $USER = new stdClass();
            $SESSION = new stdClass();
            $DB = new standin_db();
            self::$steps = [];
            self::$accounts = [];
            self::$createfails = false;
            $CFG->registerauth = 'email';
            $SCRIPT = '/login/signup.php';
            $PAGE = new standin_page();
            $OUTPUT = new standin_output();
        }
    }
    final class cache {
        public static function make(string $component, string $area): self { return new self(); }
        public function get(string $key): mixed { return world::$presignup[$key] ?? false; }
        public function set(string $key, mixed $value): void { world::$presignup[$key] = $value; }
    }
    final class page_ended extends Exception {
        public function __construct(public string $words) { parent::__construct($words); }
    }
    final class moodle_url {
        public function __construct(private string $path, private array $params = []) {}
        public function out(bool $escaped = true): string {
            return $this->path . ($this->params ? '?' . http_build_query($this->params) : '');
        }
    }
    final class standin_requires {
        public array $scripts = [];
        public function js(moodle_url $url): void { $this->scripts[] = strtok($url->out(false), '?'); }
    }
    final class standin_page {
        public stdClass $course;
        public string $pagetype = 'login-signup';
        public standin_requires $requires;
        public function __construct() { $this->course = (object)['fullname' => 'Ignite Learning']; $this->requires = new standin_requires(); }
        public function set_pagelayout(string $layout): void { world::$steps[] = "layout $layout"; }
        public function set_title(string $title): void { world::$steps[] = "title $title"; }
        public function set_heading(string $heading): void { world::$steps[] = "heading $heading"; }
        public function add_body_class(string $class): void { world::$steps[] = "class $class"; }
    }
    final class standin_output {
        private string $words = '';
        public function header(): string { world::$steps[] = 'header'; return ''; }
        public function heading(string $text, int $level, string $classes): string {
            world::$steps[] = "h$level $text";
            $this->words = $text;
            return '';
        }
        public function continue_button(moodle_url $link): string {
            world::$steps[] = 'continue ' . $link->out(false);
            return '';
        }
        public function get_logo_url(?int $maxwidth = null, int $maxheight = 200): string { return "/logo.png?h=$maxheight"; }
        /** The last thing on a page: the plugin ends the request right after it. */
        public function footer(): string { throw new page_ended($this->words); }
    }
    final class html_writer {
        public static function tag(string $tag, string $text, array $attributes = []): string {
            world::$steps[] = "$tag $text";
            if (world::$providers === null) {
                return '';
            }
            $html = "<$tag";
            foreach ($attributes as $name => $value) { $html .= " $name=\"" . s($value) . '"'; }
            return "$html>$text</$tag>";
        }
        public static function div(string $text, string $class = ''): string { return self::tag('div', $text, ['class' => $class]); }
        public static function link(moodle_url $url, string $text, array $attributes = []): string {
            return self::tag('a', $text, ['href' => $url->out(false)] + $attributes);
        }
        public static function empty_tag(string $tag, array $attributes = []): string { return "<$tag src=\"" . s($attributes['src']) . '">'; }
    }
    function fullname(stdClass $user): string { return trim($user->firstname . ' ' . $user->lastname); }
    function s($text): string { return htmlspecialchars((string)$text, ENT_QUOTES); }
    function get_config(string $component, string $name) {
        if ($component !== 'local_ignite_signup') {
            throw new RuntimeException('Unexpected settings owner: ' . $component);
        }
        return world::$config[$name] ?? false;
    }
    function hash_internal_user_password(string $password): string { return 'hashed:' . strrev($password); }
    function user_create_user(stdClass $user, bool $updatepassword = true, bool $triggerevent = true): int {
        if (world::$createfails) {
            throw new RuntimeException('The username is taken');
        }
        if ($updatepassword || $triggerevent) {
            throw new RuntimeException('The account must be made the way the email sign-up makes it');
        }
        world::$accounts[] = clone $user;
        world::$steps[] = 'account';
        return 40 + count(world::$accounts);
    }
    function user_add_password_history(int $id, string $password): void { world::$steps[] = "history $id $password"; }
    function profile_save_data(stdClass $user): void { world::$steps[] = "profile $user->id"; }
    function send_confirmation_email(...$any): bool { world::$steps[] = 'email'; return false; }
    function email_to_user(...$any): bool { world::$steps[] = 'email'; return false; }
    /** Moodle sending the browser somewhere else, which ends the request. */
    final class redirected extends Exception {
        public function __construct(public string $to) { parent::__construct($to); }
    }
    function isloggedin(): bool { global $USER; return !empty($USER->id); }
    function isguestuser($user = null): bool { global $USER; return (($user ?? $USER)->username ?? '') === 'guest'; }
    function is_siteadmin($user = null): bool { global $USER; return !empty(($user ?? $USER)->admin); }
    function get_user_preferences(string $name, $default = null) { return world::$preferences[$name] ?? $default; }
    function qualified_me(): string { global $SCRIPT; return 'https://hub.test' . $SCRIPT; }
    function redirect($url): void { throw new redirected($url instanceof moodle_url ? $url->out(false) : (string)$url); }
    function validate_email(string $address): bool { return (bool)filter_var($address, FILTER_VALIDATE_EMAIL); }
    function profile_get_user_fields_with_data(int $userid): array { return world::$profilefields; }
    function profile_load_custom_fields(stdClass $user): void { world::$steps[] = "reload $user->id"; }
    const PARAM_BOOL = 'bool';
    const PARAM_INT = 'int';
    const PARAM_RAW = 'raw';
    const PARAM_URL = 'url';
    function optional_param(string $name, $default, string $type) { return $_GET[$name] ?? $default; }
    function is_enabled_auth(string $auth): bool { return $auth === 'oauth2' && world::$providers !== null; }
    function get_auth_plugin(string $auth): object {
        return new class($auth) {
            public function __construct(private string $auth) {}
            public function loginpage_idp_list($wantsurl): array { return world::$providers; }
            /** Moodle's email sign-up: it makes the account, sends the email, and prints its own page unless told not to. */
            public function user_signup(stdClass $user, bool $notify = true): bool {
                if (world::$createfails) { throw new RuntimeException('The email could not be sent'); }
                world::$steps[] = "$this->auth sign-up of $user->username" . ($notify ? ', with a page' : '');
                return true;
            }
        };
    }
    function confirm_sesskey(string $key): bool { return $key === 'good'; }
    function sesskey(): string { return 'good'; }
    const HOURSECS = 3600;
    final class moodle_exception extends Exception {
        public function __construct(string $code, string $component = '') { parent::__construct($code); get_string($code, $component); }
    }
    function require_logout(): void { global $USER, $SESSION; world::$steps[] = 'signed out'; $USER = new stdClass(); $SESSION = new stdClass(); }
    final class standin_db {
        private function links(string $table, string $select, array $params): bool {
            if ($table !== 'auth_oauth2_linked_login' || $select !== 'userid = :userid AND timecreated >= :since') {
                throw new RuntimeException('Unexpected query: ' . $select);
            }
            return (world::$links[$params['userid']] ?? -1) >= $params['since'];
        }
        public function record_exists_select(string $table, string $select, array $params): bool { return $this->links($table, $select, $params); }
        public function delete_records_select(string $table, string $select, array $params): void {
            if ($this->links($table, $select, $params)) { unset(world::$links[$params['userid']]); }
        }
        public function count_records_select(string $table, string $select, array $params): int {
            if ($table !== 'user' || !str_contains($select, 'LOWER(email) = LOWER(:email) AND deleted = 0') || $params['email'] === '') {
                throw new RuntimeException('Unexpected count: ' . $select);
            }
            return world::$sameaddress;
        }
        public function get_field(string $table, string $field, array $where) { return in_array($where['id'], world::$unconfirmed, true) ? '0' : '1'; }
        public function set_field(string $table, string $field, $value, array $where): void { world::$steps[] = "$table $field=$value {$where['id']}"; }
        public function sql_isempty(string $table, string $field, bool $nullable, bool $text): string { return "$field = ''"; }
        public function get_field_sql(string $sql, array $params) {
            if (!str_contains($sql, "f.shortname = 'grade'")) { throw new RuntimeException('Unexpected query: ' . $sql); }
            return world::$grades[$params['userid']] ?? false;
        }
        public function record_exists_sql(string $sql, array $params): bool {
            world::$steps[] = 'looked up ' . $params['userid'];
            world::$sql = $sql;
            return in_array($params['userid'], world::$owing, true);
        }
    }
    /** A profile field, as far as the plugin looks at one. */
    final class standin_field {
        public stdClass $field;
        public string $inputname;
        public function __construct(private string $shortname, bool $signup = true, int $visible = 1, private ?string $category = 'Other fields') {
            $this->field = (object)['visible' => $visible, 'signup' => $signup];
            $this->inputname = 'profile_field_' . $shortname;
        }
        public function is_signup_field(): bool { return (bool)$this->field->signup; }
        public function get_category_name(): ?string { return $this->category; }
        public function get_shortname(): string { return $this->shortname; }
        public function edit_save_data(stdClass $data): void { world::$saved[$this->shortname] = $data->{$this->inputname} ?? null; }
    }
    function get_string(string $id, string $component = '', $a = null): string {
        static $words = null;
        if ($component === '') {
            // Moodle's own words, as its English language pack has them.
            return ['thanks' => 'Thanks', 'confirmed' => 'Your registration has been confirmed', 'choose' => 'Choose',
                'selectacountry' => 'Select a country', 'loginseparatoror' => 'or'][$id]
                ?? throw new RuntimeException("No Moodle words for $id");
        }
        if ($words === null) {
            $string = [];
            require PLUGIN . '/lang/en/local_ignite_signup.php';
            $words = $string;
        }
        if ($component !== 'local_ignite_signup' || !isset($words[$id])) {
            throw new RuntimeException("No words for $id in $component");
        }
        return is_string($a) ? str_replace('{$a}', $a, $words[$id]) : $words[$id];
    }
    final class admin_settingpage {
        public array $settings = [];
        public function __construct(public string $name, public string $visiblename) {}
        public function add(object $setting): void { $this->settings[] = $setting; }
    }
    final class admin_setting_configcheckbox {
        public function __construct(public string $name, public string $visiblename, public string $description, public $default) {}
    }
    final class admin_setting_configtext {
        public function __construct(public string $name, public string $visiblename, public string $description, public $default, public $type) {}
    }
    /** A box on the sign-up form, as far as the plugin looks at one. A drop-down keeps its answers the way Moodle's does. */
    final class standin_box {
        public array $_options = [];
        public function __construct(private string $type, private ?string $name, array $answers = []) {
            foreach ($answers as $value => $text) {
                $this->_options[] = ['text' => $text, 'attr' => ['value' => (string)$value]];
            }
        }
        public function getType(): string { return $this->type; }
        public function getName(): ?string { return $this->name; }
        /** The answers in order, as "value=text". */
        public function answers(): array {
            return array_map(static fn(array $option): string => $option['attr']['value'] . '=' . $option['text'], $this->_options);
        }
    }
    final class standin_form {
        /** @var array[] the rules added to the form, as they were given */
        public array $rules = [];
        /** @param standin_box[] $_elements @param string[] $required names of the boxes that must be filled in */
        public function __construct(public array $_elements, private array $required) {}
        public function isElementRequired(string $name): bool { return in_array($name, $this->required, true); }
        public function elementExists(string $name): bool {
            return (bool)array_filter($this->_elements, static fn(standin_box $box): bool => $box->getName() === $name);
        }
        public function addRule(string $name, string $message, string $type, $format = null, string $validation = 'server'): void {
            $this->rules[] = [$name, $message, $type, $format, $validation];
            if ($type === 'required') {
                $this->required[] = $name;
            }
        }
        /** @var string[] markup added to the form */
        public array $html = [];
        public function addElement(string $type, string $markup): void { $this->html[] = "$type:$markup"; }
    }
    final class admin_setting_heading {
        public $default = null;
        public function __construct(public string $name, public string $visiblename, public string $description) {}
    }
    final class standin_admin {
        public bool $fulltree = true;
        public array $added = [];
        public function add(string $parent, object $page): void { $this->added[] = [$parent, $page]; }
    }

    spl_autoload_register(static function (string $class): void {
        if (str_starts_with($class, 'local_ignite_signup\\')) {
            require PLUGIN . '/classes/' . str_replace('\\', '/', substr($class, strlen('local_ignite_signup\\'))) . '.php';
        }
    });

    // The two Moodle files the plugin loads before making an account.
    $CFG = new stdClass();
    $CFG->dirroot = sys_get_temp_dir() . '/ignite-signup-' . bin2hex(random_bytes(4));
    mkdir($CFG->dirroot . '/user/profile', 0700, true);
    file_put_contents($CFG->dirroot . '/user/lib.php', "<?php\n");
    file_put_contents($CFG->dirroot . '/user/profile/lib.php', "<?php\n");
    register_shutdown_function(static function () use ($CFG): void {
        @unlink($CFG->dirroot . '/user/profile/lib.php');
        @unlink($CFG->dirroot . '/user/lib.php');
        @rmdir($CFG->dirroot . '/user/profile');
        @rmdir($CFG->dirroot . '/user');
        @rmdir($CFG->dirroot);
    });
    $CFG->calendartype = 'gregorian';
    require PLUGIN . '/lib.php';

    $checks = 0;
    function check(bool $ok, string $message): void {
        global $checks;
        if (!$ok) {
            throw new RuntimeException('FAILED: ' . $message);
        }
        $checks++;
        echo "PASS $message\n";
    }
    /** What the sign-up form hands over once it is valid. */
    function form(): stdClass {
        return (object)['username' => 'newstudent', 'password' => 'Plain!word9', 'email' => 'new@example.test',
            'email2' => 'new@example.test', 'firstname' => 'New', 'lastname' => 'Student', 'city' => 'Leeds', 'country' => 'GB',
            'policyagreed' => 1, 'confirmed' => 0, 'auth' => 'email', 'secret' => 'abcdefghijklmno', 'mnethostid' => 1];
    }
    /** Send a valid sign-up through Moodle's callback; the page that ended the request, or null when Moodle carries on. */
    function signup(?stdClass $data = null): ?page_ended {
        try {
            local_ignite_signup_post_signup_requests($data ?? form());
        } catch (page_ended $page) {
            return $page;
        }
        return null;
    }

    // A sign-up on the sign-up page.
    world::reset();
    $page = signup();
    check($page !== null, 'a sign-up ends on the plugin\'s own page, so Moodle\'s email sign-up never runs');
    check(count(world::$accounts) === 1, 'one account is made');
    $account = world::$accounts[0];
    check($account->confirmed === 1, 'the account is already confirmed');
    check($account->password === 'hashed:9drow!nialP', 'the password is stored hashed, never as typed');
    check($account->calendartype === 'gregorian', 'the account takes the site\'s calendar');
    check($account->username === 'newstudent' && $account->email === 'new@example.test' && $account->auth === 'email' &&
        $account->policyagreed === 1 && $account->city === 'Leeds' && $account->country === 'GB' && $account->mnethostid === 1,
        'everything else from the form reaches the account unchanged');
    check(!in_array('email', world::$steps, true), 'no email is sent');
    check(world::$steps === ['account', 'history 41 Plain!word9', 'profile 41', 'event 41', 'layout login',
        'title Your registration has been confirmed', 'heading Ignite Learning', 'header', 'h1 Thanks, New Student',
        'p Your registration has been confirmed', 'continue /login/index.php'],
        'the account, its password history, its profile fields and the "account made" event come before the page, '
        . 'which uses the login layout, says "Thanks, New Student" and "Your registration has been confirmed" in '
        . 'Moodle\'s own words, and has a Continue button to the login page');

    world::reset();
    $data = form();
    $data->firstname = 'A<b>nn';
    signup($data);
    check(in_array('h1 Thanks, A&lt;b&gt;nn Student', world::$steps, true), 'a name is shown as text, never as markup');

    world::reset();
    $data = form();
    $data->calendartype = 'hijri';
    signup($data);
    check(world::$accounts[0]->calendartype === 'hijri', 'a calendar chosen on the form is kept');

    // When it steps aside, Moodle's own sign-up carries on untouched.
    world::reset();
    world::$config['confirmemail'] = 1;
    $page = signup();
    check($page !== null && world::$accounts === [] && world::$steps[0] === 'email sign-up of newstudent',
        'with the confirmation email on, Moodle makes the account and sends the email itself, once');
    check(array_slice(world::$steps, 1) === ['layout login', 'title Check Your Email', 'heading Ignite Learning', 'header', 'h1 Check Your Email',
        'p We sent a link to <strong>new@example.test</strong>. Open it to finish making your account.',
        'p Can\'t find it? Look in your spam folder, or write to <a href="mailto:contact@ignitefindyourfire.org">contact@ignitefindyourfire.org</a>.',
        'a Back to Log In', 'div <img src="/logo.png?h=200">'], 'then a card like the login page\'s says to look for it');
    world::reset();
    world::$config['confirmemail'] = 1;
    $data = form();
    $data->email = '"<b>"@example.test';
    signup($data);
    check(in_array('p We sent a link to <strong>&quot;&lt;b&gt;&quot;@example.test</strong>. Open it to finish making your account.', world::$steps, true),
        'where the address is shown as text, never as markup');
    world::reset();
    world::$config['confirmemail'] = 1;
    world::$createfails = true;
    $error = null;
    try {
        signup();
    } catch (RuntimeException $caught) {
        $error = $caught;
    }
    check($error !== null && world::$steps === [], 'an email that cannot be sent shows the error, and nothing says to look for it');
    world::reset();
    $SCRIPT = '/lib/ajax/service.php';
    check(signup() === null && world::$steps === [], 'a sign-up from the app or a web service is left to Moodle');
    world::reset();
    unset($SCRIPT);
    check(signup() === null && world::$steps === [], 'with no page address it does nothing');
    world::reset();
    $CFG->registerauth = 'oauth2';
    check(signup() === null && world::$steps === [], 'it stands in for the email sign-up method only');
    world::reset();
    $CFG->registerauth = '';
    check(signup() === null && world::$steps === [], 'with sign-up closed it does nothing');

    // A failure must not look like success.
    world::reset();
    world::$createfails = true;
    $error = null;
    try {
        signup();
    } catch (RuntimeException $caught) {
        $error = $caught;
    }
    check($error !== null && world::$steps === [], 'when Moodle refuses the account, the error is shown and nothing claims success');

    // The repeat sign-up check is asked first.
    world::reset();
    world::$merges = false;
    $page = signup();
    check(world::$steps[0] === 'merge asked' && count(world::$accounts) === 1 && $page?->words === 'Thanks, New Student',
        'a sign-up the check does not connect becomes a new account');
    world::reset();
    world::$merges = true;
    $page = signup();
    check($page?->words === 'connected' && world::$accounts === [] && world::$steps === ['merge asked'],
        'a sign-up connected to a staff-made account makes no second account');
    world::reset();
    world::$merges = true;
    world::$config['confirmemail'] = 1;
    check(signup()?->words === 'connected' && world::$steps === ['merge asked'], 'with the confirmation email on, a repeat sign-up is still connected');
    world::reset();
    world::$merges = false;
    world::$config['confirmemail'] = 1;
    check(signup() !== null && array_slice(world::$steps, 0, 2) === ['merge asked', 'email sign-up of newstudent'],
        'and any other sign-up goes on to Moodle\'s own, which sends the email');
    world::reset();
    world::$merges = null;
    world::$config = [];
    check(signup() !== null && world::$steps[0] === 'email sign-up of newstudent', 'a switch that was never set counts as on, so nobody skips the email by accident');

    // A required drop-down profile field starts on "Choose..." on the sign-up form, where Moodle drops that choice.
    $grades = ['Kindergarten' => 'Kindergarten', '1st grade' => '1st grade', 'Other' => 'Other'];
    $boxes = static fn(): array => [
        'heading' => new standin_box('header', 'category_1'),
        'words' => new standin_box('html', null),
        'country' => new standin_box('select', 'country', ['US' => 'United States', 'GB' => 'United Kingdom']),
        'grade' => new standin_box('select', 'profile_field_grade', $grades),
        'school' => new standin_box('text', 'profile_field_school'),
        'kept' => new standin_box('select', 'profile_field_kept', ['' => 'Choose...', 'a' => 'A']),
        'optional' => new standin_box('select', 'profile_field_optional', ['a' => 'A', 'b' => 'B']),
    ];
    world::reset();
    $made = $boxes();
    $signupform = new standin_form($made, ['profile_field_grade', 'profile_field_school', 'profile_field_kept']);
    local_ignite_signup_extend_signup_form($signupform);
    check($PAGE->requires->scripts === ['/local/ignite_signup/email-typo.js'], 'the sign-up page gets the script that points out a mistyped email address');
    check($signupform->rules === [['country', 'Select a country', 'required', null, 'client']] && $signupform->isElementRequired('country'),
        'Country must be chosen: it gets one "required" rule, checked in the browser and by Moodle, that says "Select a country"');
    local_ignite_signup_extend_signup_form($signupform);
    check(count($signupform->rules) === 1, 'a Country box that is already required gets no second rule');
    $nocountry = new standin_form(['school' => new standin_box('text', 'profile_field_school')], []);
    local_ignite_signup_extend_signup_form($nocountry);
    check($nocountry->rules === [], 'a form with no Country box is given no rule');
    check($made['grade']->answers() === ['=Choose...', 'Kindergarten=Kindergarten', '1st grade=1st grade', 'Other=Other'],
        'a required drop-down profile field gets "Choose..." back as its first answer, with an empty value');
    check($made['kept']->answers() === ['=Choose...', 'a=A'], 'a drop-down that still has its empty answer is left alone');
    check($made['optional']->answers() === ['a=A', 'b=B'], 'a drop-down that may be left alone is not given one');
    check($made['country']->answers() === ['US=United States', 'GB=United Kingdom'] && $made['school']->_options === [],
        'Moodle\'s own boxes and boxes that are not drop-downs are untouched');
    world::reset();
    world::$config['confirmemail'] = 1;
    $made = $boxes();
    $switchedoff = new standin_form($made, ['profile_field_grade']);
    local_ignite_signup_extend_signup_form($switchedoff);
    check($made['grade']->answers()[0] === '=Choose...' && count($switchedoff->rules) === 1 && world::$steps === [],
        'it does both with the confirmation email switch off too');

    // An account made before the sign-up page asked for Grade, School and the rest is sent to answer them.
    $details = \local_ignite_signup\details::class;
    $page = '/local/ignite_signup/details.php';
    /** Open a page that needs a sign-in: where the person is sent, or null when they are let through. */
    function visit(string $script, bool $noredirect = false, bool $setwantsurl = true): ?string {
        global $SCRIPT;
        $SCRIPT = $script;
        try {
            local_ignite_signup_after_require_login(null, true, null, $setwantsurl, $noredirect);
        } catch (redirected $sent) {
            return $sent->to;
        }
        return null;
    }
    /** An earlier sign-up, signed in, with a required answer missing. */
    $asking = static function (array $account = []): void {
        global $USER;
        world::reset();
        world::$config['askdetails'] = 1;
        world::$owing = [251];
        $USER = (object)($account + ['id' => 251, 'username' => 'ubaid', 'auth' => 'email', 'policyagreed' => 1]);
    };
    $asking();
    check(visit('/my/index.php') === $page && $SESSION->wantsurl === 'https://hub.test/my/index.php',
        'an earlier sign-up that owes a required answer is sent to the questions, and the page it wanted is remembered');
    check(str_contains(world::$sql, 'f.signup = 1') && str_contains(world::$sql, 'f.required = 1') &&
        str_contains(world::$sql, 'f.visible <> 0') && str_contains(world::$sql, 'd.id IS NULL'),
        'what is owed is a required, visible sign-up question with no answer');
    check(str_contains(world::$sql, "f.shortname NOT IN ('parentphone', 'heardabout', 'referredby')"),
        'a question the page leaves out holds nobody up');
    $SESSION->wantsurl = 'https://hub.test/course/view.php?id=4';
    check(visit('/my/index.php') === $page && $SESSION->wantsurl === 'https://hub.test/course/view.php?id=4',
        'a page that was already remembered is kept');
    $asking();
    check(visit('/my/index.php', false, false) === $page && !isset($SESSION->wantsurl),
        'a page that Moodle says not to remember is not remembered');
    $asking();
    world::$owing = [];
    check(visit('/my/index.php') === null && world::$steps === ['looked up 251'], 'an account that owes nothing goes straight in');
    check(visit('/course/view.php') === null && world::$steps === ['looked up 251'], 'and is not looked up again for the rest of that sign-in');
    $asking();
    world::$config['askdetails'] = 0;
    check(visit('/my/index.php') === null && world::$steps === [] && !isset($SESSION->local_ignite_signup_answered),
        'switched off, nobody is sent anywhere, and nobody is marked as done');
    $asking(['auth' => 'manual']);
    check(visit('/my/index.php') === null && world::$steps === [], 'a staff-made account is never asked');
    $asking(['admin' => true]);
    check(visit('/my/index.php') === null && world::$steps === [], 'a site administrator is never asked');
    $asking(['id' => 1, 'username' => 'guest']);
    check(visit('/my/index.php') === null, 'a guest is never asked');
    $asking();
    $USER = new stdClass();
    check(visit('/my/index.php') === null, 'with nobody signed in it does nothing');
    $asking();
    check(visit('/my/index.php', true) === null && world::$steps === [], 'a request that cannot follow a redirect is left alone');
    $left = [];
    foreach (['/login/logout.php', '/login/change_password.php', '/admin/tool/policy/index.php', '/admin/tool/mfa/auth.php',
            '/user/policy.php', '/pluginfile.php', '/webservice/pluginfile.php'] as $script) {
        $asking();
        $left[$script] = visit($script);
    }
    check(array_filter($left) === [], 'logging out, a password change, the policy pages, the second sign-in step and files are left alone');
    $asking();
    \core\session\manager::$loggedinas = true;
    check(visit('/my/index.php') === null, 'staff looking at the site as a student are not asked on the student\'s behalf');
    $asking();
    world::$preferences['auth_forcepasswordchange'] = 1;
    check(visit('/my/index.php') === null, 'a password that must be changed comes first');
    $asking(['policyagreed' => 0]);
    world::$policyurl = '/admin/tool/policy/index.php';
    check(visit('/my/index.php') === null, 'policies still to agree to come first');
    $asking(['policyagreed' => 0]);
    check(visit('/my/index.php') === $page, 'on a site with no policies to agree to, the questions are still asked');

    check($details::grown('College Freshman') && $details::grown(' college senior') && $details::grown('Adult (not in school)') &&
        $details::grown('College 5th Year or Later') && $details::grown('Master\'s Student') && $details::grown('PhD Student') &&
        !$details::grown('Trade or Vocational School') && !$details::grown('Gap Year or Not in School') && !$details::grown('9th Grade') && !$details::grown('Kindergarten') && !$details::grown('Other') && !$details::grown(''),
        'college students and adults are the ones not asked for a parent or guardian, as on the sign-up page');
    $minor = ['grade' => '9th Grade', 'school' => 'Lincoln High', 'parentname' => '', 'parentrelationship' => '', 'parentemail' => ' ',
        'parentphone' => ''];
    check($details::parent_problems($minor) === ['parentname' => 'details_parentname_missing',
        'parentrelationship' => 'details_parentrelationship_missing', 'parentemail' => 'details_parentemail_missing'],
        'a school student must give a parent or guardian\'s name, relationship and email; the phone number may stay empty');
    $given = ['parentname' => 'Pat Lee', 'parentrelationship' => 'Mother', 'parentemail' => 'pat@example.test'] + $minor;
    check($details::parent_problems($given) === [], 'with all three given there is nothing to fix');
    check($details::parent_problems(['parentemail' => 'pat at home'] + $given) === ['parentemail' => 'details_parentemail_invalid'],
        'an email address that cannot be one is refused');
    foreach (['details_parentname_missing', 'details_parentrelationship_missing', 'details_parentemail_missing',
            'details_parentemail_invalid', 'details_parentemail_same'] as $message) {
        get_string($message, 'local_ignite_signup'); // Throws when the words are missing.
    }
    check($details::parent_problems($given, ' Pat@Example.test') === ['parentemail' => 'details_parentemail_same'] &&
        $details::parent_problems($given, 'student@example.test') === [] && $details::parent_problems($given, '') === [],
        'the student\'s own email is refused as the parent or guardian\'s, whatever its capitals; another one is fine');
    foreach (['Kindergarten' => true, '1st Grade' => true, '2nd Grade' => true, '3rd Grade' => true, '7th Grade' => true, '8th Grade' => false,
            '10th Grade' => false, '11th Grade' => false, '12th Grade' => false, 'Other' => false, 'College Senior' => false, '' => false] as $grade => $young) {
        check($details::young($grade) === $young && $details::same_email($grade, 'a@example.test', 'a@example.test') === !$young,
            ($grade ?: 'no grade') . ($young ? ' may use a parent\'s email for both' : ' needs two different emails'));
    }
    $sent = ['email' => 'pat@example.test', 'profile_field_grade' => '9th Grade', 'profile_field_parentemail' => 'PAT@example.test '];
    check(array_keys(local_ignite_signup_validate_extend_signup_form($sent)) === ['profile_field_parentemail'] &&
        local_ignite_signup_validate_extend_signup_form((object)['profile_field_grade' => '4th Grade'] ) === [] &&
        local_ignite_signup_validate_extend_signup_form(['profile_field_grade' => '4th Grade'] + $sent) === [] &&
        local_ignite_signup_validate_extend_signup_form(['profile_field_parentemail' => 'mum@example.test'] + $sent) === [] &&
        local_ignite_signup_validate_extend_signup_form([]) === [], 'the sign-up page is held to the same rule by the server');
    foreach (['name.one@gamil.com' => 'name.one@gmail.com', 'Name.One@Gemail.com ' => 'name.one@gmail.com', 'nameone@gmail.co' => 'nameone@gmail.com',
            'nameone@gmail.con' => 'nameone@gmail.com', 'nameone@gaiml.com' => 'nameone@gmail.com', 'nameone@gmail.comhh' => 'nameone@gmail.com',
            'nameone@36gmail.com' => 'nameone36@gmail.com', 'nameone@hotmial.com' => 'nameone@hotmail.com', 'nameone@yaho.com' => 'nameone@yahoo.com',
            'pat@lincoln.con' => 'pat@lincoln.com', 'mona@gamil.com' => ''] as $typed => $right) {
        check($details::email_typo($typed) === $right, "$typed is pointed out" . ($right ? ", with $right to use instead" : ''));
    }
    foreach (['nameone@gmail.com', 'nameone@ymail.com', 'nameone@email.com', 'nameone@mail.com', 'nameone@yahoo.fr', 'nameone@yahoo.com.ph',
            'nameone@yahoo.co.uk', 'nameone@hotmail.co.uk', 'nameone@outlook.fr', 'nameone@icloud.com', 'pat@stu.lincoln.edu.pk', 'pat at home', ''] as $typed) {
        check($details::email_typo($typed) === null, ($typed ?: 'an empty box') . ' is left alone');
    }
    check($details::parent_problems(['parentemail' => 'pat.lee@gamil.com'] + $given) === ['parentemail' => 'details_parentemail_invalid'],
        'a mistyped parent or guardian\'s email is refused');
    check(local_ignite_signup_validate_extend_signup_form(['email' => 'student@gmial.com', 'profile_field_parentemail' => 'pat.lee@gmail.co', 'profile_field_grade' => '9th Grade'])
        === array_fill_keys(['email', 'profile_field_parentemail'], get_string('details_parentemail_invalid', 'local_ignite_signup')),
        'the sign-up page refuses both mistyped emails');
    check($details::parent_problems(['grade' => 'College Junior'] + $minor) === [] &&
        $details::parent_problems(['grade' => 'Adult (not in school)'] + $minor) === [],
        'a college student or an adult is not asked for a parent or guardian');
    check(count($details::parent_problems(['grade' => ''] + $minor)) === 3, 'until a grade is chosen, the parent or guardian is asked for');
    check($details::parent_problems(['grade' => '3rd Grade', 'parentname' => 'Pat Lee']) === [] &&
        $details::parent_problems(['school' => 'Lincoln High', 'parentname' => '']) === [],
        'a parent question the site no longer asks is not demanded, and without a Grade question there is no rule');

    world::reset();
    world::$profilefields = [new standin_field('grade'), new standin_field('staffonly', true, 0), new standin_field('later', false),
        new standin_field('orphan', true, 1, null), new standin_field('school'), new standin_field('parentphone'),
        new standin_field('mediapermission'), new standin_field('heardabout'), new standin_field('referredby')];
    check(array_keys($details::fields(251)) === ['grade', 'school', 'mediapermission'],
        'the questions are the sign-up page\'s visible profile fields, in the site\'s order, without the ones left for later');
    check(array_intersect($details::LATER, [...$details::PARENT_NEEDED, 'grade', 'school']) === [],
        'Grade, School and the parent or guardian answers that are needed are never left for later');
    check($details::media_answers(['Yes, I give permission', 'No, I do not give permission']) ===
        ['Yes, I give permission', 'No, I do not give permission'] &&
        $details::media_answers(['No, thanks', 'Yes, please']) === ['Yes, please', 'No, thanks'],
        'the Yes and No buttons save the media question\'s own two answers');
    check($details::media_answers(['Yes', 'Ask me first']) === null && $details::media_answers(['Yes', 'Not sure', 'Nothing']) === null &&
        $details::media_answers([]) === null, 'a question that is no longer a plain Yes or No is drawn as it is');

    $names = ['grade', 'school', 'parentname', 'parentrelationship', 'parentemail', 'parentphone', 'mediapermission'];
    $fields = array_combine($names, array_map(static fn(string $name): standin_field => new standin_field($name), $names));
    $typed = static fn(string $grade): stdClass => (object)['profile_field_grade' => $grade, 'profile_field_school' => '  Lincoln High ',
        'profile_field_parentname' => ' Pat Lee', 'profile_field_parentrelationship' => 'Mother',
        'profile_field_parentemail' => 'pat@example.test ', 'profile_field_parentphone' => '555 0100',
        'profile_field_mediapermission' => 'No, I do not give permission'];
    world::reset();
    $details::save((object)['id' => 251], $fields, $typed('9th Grade'));
    check(world::$saved === ['grade' => '9th Grade', 'school' => 'Lincoln High', 'parentname' => 'Pat Lee',
        'parentrelationship' => 'Mother', 'parentemail' => 'pat@example.test', 'parentphone' => '555 0100',
        'mediapermission' => 'No, I do not give permission'] && world::$steps === ['reload 251', 'updated 251'],
        'the answers are saved on the account without stray spaces; the account is then reloaded and announced as updated');
    world::reset();
    $details::save((object)['id' => 251], $fields, $typed('College Senior'));
    check(world::$saved['grade'] === 'College Senior' && world::$saved['school'] === 'Lincoln High' &&
        world::$saved['parentname'] === '' && world::$saved['parentrelationship'] === '' && world::$saved['parentemail'] === '' &&
        world::$saved['parentphone'] === '' && world::$saved['mediapermission'] === 'No, I do not give permission',
        'a college student saves no parent or guardian, as on the sign-up page');

    // "Other" is off the list of grades.
    foreach (['email', 'oauth2'] as $auth) {
        $asking(['auth' => $auth, 'country' => 'US']);
        world::$owing = [];
        world::$grades = [251 => 'Other'];
        check(visit('/my/index.php') === $page && $details::repick($GLOBALS['USER']), "someone who had picked Other is sent to pick again ($auth)");
        world::$grades = [251 => 'Master\'s Student'];
        unset($GLOBALS['SESSION']->local_ignite_signup_answered);
        check(visit('/my/index.php') === null && !$details::repick($GLOBALS['USER']), "and is left alone once they have ($auth)");
    }
    $asking(['auth' => 'manual', 'country' => 'US']);
    world::$owing = [];
    world::$grades = [251 => 'Other'];
    check(visit('/my/index.php') === null, 'a staff-made account with Other is never asked');
    get_string('details_intro_again', 'local_ignite_signup');

    // An account made by signing in with Google never saw the sign-up page.
    $google = ['auth' => 'oauth2', 'country' => ''];
    $asking($google);
    world::$owing = [];
    check(visit('/my/index.php') === $page, 'an account made with Google and no country is sent to the questions');
    $asking(['country' => 'US'] + $google);
    check(visit('/my/index.php') === $page, 'and so is one that has a country and owes a required answer');
    $asking(['country' => 'US'] + $google);
    world::$owing = [];
    check(visit('/my/index.php') === null, 'and one that owes nothing goes straight in');
    $asking(['country' => '']);
    world::$owing = [];
    check(visit('/my/index.php') === null, 'a missing country alone does not stop an account made on the sign-up page');
    world::reset();
    $made = (object)(['id' => 251] + $google);
    $details::save($made, $fields, (object)((array)$typed('9th Grade') + ['country' => 'GB']));
    check(in_array('user country=GB 251', world::$steps, true) && $made->country === 'GB', 'its country is saved with the answers');
    world::reset();
    $details::save((object)['id' => 251, 'auth' => 'email', 'country' => 'US'], $fields,
        (object)((array)$typed('9th Grade') + ['country' => 'GB']));
    check(!preg_grep('/country/', world::$steps), 'a country that is already there is never replaced');

    // The short page stands in for Moodle's long profile form, and checks who is asking by itself.
    $sent = static function (callable $call): ?string {
        try { $call(); } catch (redirected $moved) { return $moved->to; }
        return null;
    };
    $form = static function (string $script = '/user/edit.php') use ($details, $sent): ?string {
        global $SCRIPT;
        $SCRIPT = $script;
        return $sent(static fn() => $details::skip_profile_form(new \core\hook\after_config()));
    };
    $asking($google);
    check($form() === $page && $form('/my/index.php') === null, 'an account with questions left is sent from the profile form to the short page');
    $_GET = ['id' => 9];
    check($form() === null, 'but not when the form is for somebody else');
    $asking(['country' => 'US'] + $google);
    world::$owing = [];
    check($form() === null, 'and an account that owes nothing keeps its profile form');
    $admit = static fn(): ?string => $sent(static fn() => $details::admit());
    $asking($google);
    check($admit() === null && world::$steps === ['gate asked'], 'the short page lets in someone signed in, after asking the launch gate');
    world::$preferences['auth_forcepasswordchange'] = 1;
    check($admit() === '/login/change_password.php', 'a password that must be changed comes before it');
    $asking(['policyagreed' => 0] + $google);
    world::$policyurl = '/admin/tool/policy/index.php';
    check($admit() === '/admin/tool/policy/index.php' && $SESSION->wantsurl === $page, 'so do the agreements, which then lead back to it');
    $USER = new stdClass();
    check($admit() === '/login/index.php', 'and a visitor is sent to log in');

    // Where a finished sign-up goes.
    $finish = \local_ignite_signup\finish::class;
    $ready = 'https://ignitefindyourfire.org/confirmation';
    $answered = static fn(): ?string => $sent(static fn() => $finish::answered($GLOBALS['USER']));
    $confirm = static fn(): ?string => $sent(static function (): void {
        $GLOBALS['SCRIPT'] = '/login/confirm.php';
        \local_ignite_signup\provider_login::after_login(new \core_user\hook\after_login_completed());
    });
    $asking($google);
    check($sent(static fn() => $finish::answered($GLOBALS['USER'], true)) === null, 'a Google account that only picked a new grade is not counted as a new sign-up');
    check($answered() === $ready && isloggedin(), 'after launch a new Google account goes to the ready page, still signed in');
    $asking();
    check($answered() === null, 'and an earlier sign-up carries on to the page it wanted');
    /** The answers sent once more, so many seconds after the first time; null for never answered. */
    $again = static function (?int $ago, string $method = 'POST') use ($sent, $finish): ?string {
        global $SESSION;
        $SESSION = $ago === null ? new stdClass() : (object)['local_ignite_signup_finished' => time() - $ago];
        $_SERVER['REQUEST_METHOD'] = $method;
        try {
            return $sent(static fn() => $finish::answered_again());
        } finally {
            unset($_SERVER['REQUEST_METHOD']);
        }
    };
    check($again(1) === $ready, 'a second quick tap on the button goes to the ready page as well');
    check($again(1, 'GET') === null && $again(300) === null && $again(null) === null, 'opening the questions again later does not');
    $asking();
    check($confirm() === $ready && isloggedin(), 'the link in the confirmation email leads to the ready page');
    \local_ignite_signup\gate::$applies = true;
    foreach ([$answered, $confirm] as $end) {
        $asking($google);
        check($end() === $ready && !isloggedin(), 'before launch the student is signed out on the way there');
    }
    $asking(['staff' => true]);
    check($confirm() === $ready && isloggedin(), 'staff are not');
    $asking($google);
    world::$config['finishedurl'] = '';
    check($answered() === '/login/index.php?ignitelaunch=1' && !isloggedin(), 'with no page set, they end at the login page, which says when to come back');
    $asking();
    world::$config['finishedurl'] = '';
    check($confirm() === null && isloggedin(), 'and Moodle\'s own page follows the confirmation link');
    \local_ignite_signup\gate::$applies = false;

    // With Home first switched on, a new Google account looks around before it answers.
    $first = \local_ignite_signup\home_first::class;
    $looking = static function (array $account = []) use ($asking, $google): void {
        $asking($account + $google);
        world::$config['homefirst'] = 1;
    };
    $press = static function (string $script, array $params = [], string $method = 'GET') use ($sent, $first): ?string {
        global $SCRIPT;
        [$SCRIPT, $_GET, $_SERVER['REQUEST_METHOD']] = [$script, $params, $method];
        try {
            return $sent(static fn() => $first::start(new \core\hook\after_config())) ?? visit($script);
        } finally {
            unset($_SERVER['REQUEST_METHOD']);
            $_GET = [];
        }
    };
    $asking($google);
    check($press('/my/index.php') === $page && !isset($SESSION->fullysetupstrict), 'switched off, a new Google account is asked on Home, as before');
    foreach (['/index.php', '/my/index.php', '/my/courses.php', '/course/index.php', '/course/search.php', '/enrol/index.php'] as $open) {
        $looking();
        check($press($open, ['id' => 33]) === null && $SESSION->fullysetupstrict > 0, "switched on, it may look at $open");
    }
    foreach (['/local/ignite/passport.php', '/local/ignite_forum/index.php', '/local/ignite_avatar/index.php', '/course/view.php',
            '/mod/page/view.php', '/message/index.php', '/user/profile.php'] as $shut) {
        $looking();
        check($press($shut) === $page && $SESSION->wantsurl === 'https://hub.test' . $shut, "but $shut asks first, and is where it goes on to");
    }
    $enrol = '/local/ignite/catalog_enrol.php?id=33&sesskey=good';
    $looking();
    $SESSION->wantsurl = 'https://hub.test/an-earlier-page';
    check($press('/local/ignite/catalog_enrol.php', ['id' => 33, 'sesskey' => 'good'], 'POST') === $page && $SESSION->wantsurl === $enrol,
        'an Enroll button asks first, and then joins that course, not an earlier choice');
    foreach ([[['id' => 33, 'action' => 'enrol', 'sesskey' => 'good'], 'GET'], [['id' => 33, 'instance' => 4, 'sesskey' => 'good'], 'POST']] as [$params, $method]) {
        $looking();
        check($press('/enrol/index.php', $params, $method) === $page && $SESSION->wantsurl === $enrol,
            "so does the button on a course's own page ($method), which Moodle never asks plugins about");
    }
    $looking();
    check($press('/enrol/index.php', ['id' => 33, 'action' => 'enrol', 'sesskey' => 'forged']) === $page && $SESSION->wantsurl === '/enrol/index.php?id=33',
        'a link from somewhere else cannot join a course for them');
    foreach ([['auth' => 'email', 'country' => 'US'], ['country' => 'US']] as $account) {
        $looking($account);
        check($press('/my/index.php') === ($account['auth'] ?? '' ? $page : null), 'only Google and Microsoft accounts may look first');
    }
    $looking(['country' => 'US']);
    world::$owing = [];
    check($press('/mod/page/view.php') === null && $press('/enrol/index.php', ['id' => 33, 'action' => 'enrol']) === null,
        'an account that has answered is never stopped');
    $refused = static function (string $function) use ($first): bool {
        try { $first::refuse_service($function); } catch (moodle_exception $no) { return $no->getMessage() === 'details_first'; }
        return false;
    };
    $looking();
    check($refused('local_ignite_sol_ask') && $refused('local_ignite_comments_post') && $refused('local_ignite_forum_post') &&
        $refused('core_message_send_instant_messages') && $refused('enrol_self_enrol_user') && !$refused('core_get_string'),
        'Sol, comments, the Campfire, messages and joining are refused to page scripts too, until it has answered');
    world::$config['homefirst'] = 0;
    check(!$refused('local_ignite_sol_ask'), 'and to nobody with the switch off');
    $looking();
    $SESSION->wantsurl = $enrol;
    check($answered() === $ready . '#continue', 'on the way to a course, the ready page is told to carry on by itself');
    $looking();
    check($answered() === $ready, 'with nowhere to go on to, it stays open');

    // Right after a sign-in with Google.
    $login = \local_ignite_signup\provider_login::class;
    $callbacks = [];
    require PLUGIN . '/db/hooks.php';
    check(count($callbacks) === 17 && $callbacks[0]['priority'] > 100 &&
        !array_filter($callbacks, static fn(array $one): bool => !is_callable(ltrim($one['callback'], '\\'))),
        'every hook names code that exists, and the one after a sign-in runs before the launch gate');
    /** Finish a sign-in: where the person is sent, or null when they are let through. */
    $signin = static function (array $account, string $script = '/auth/oauth2/login.php') use ($login): ?string {
        global $SCRIPT, $USER;
        $SCRIPT = $script;
        $USER = (object)($account + ['id' => 7, 'username' => 'ana', 'auth' => 'manual', 'email' => 'mum@example.test']);
        try {
            $login::after_login(new \core_user\hook\after_login_completed());
        } catch (redirected $sent) {
            return $sent->to;
        }
        return null;
    };
    world::reset();
    world::$links = [7 => 1000];
    check($signin([]) === null && isset(world::$links[7]) && world::$steps === [], 'a first Google sign-in to the only account with that address goes in');
    world::$sameaddress = 2;
    check($signin([]) === '/login/index.php?ignitesharedemail=1' && world::$links === [] && world::$steps === ['signed out'],
        'when brothers and sisters share the address it is turned back, signed out, and the join is undone');
    world::reset();
    world::$sameaddress = 2;
    world::$links = [7 => 999];
    check($signin([]) === null && isset(world::$links[7]), 'a join made earlier keeps working after a brother or sister signs up');
    world::$links = [7 => 1000];
    check($signin(['auth' => 'oauth2']) === null, 'an account made with Google is never turned back: it has no password');
    check($signin([], '/login/index.php') === null && isset(world::$links[7]), 'a sign-in with a password is left alone');
    world::reset();
    world::$unconfirmed = [7];
    check($signin(['auth' => 'email', 'confirmed' => 0]) === null && world::$steps === ['user confirmed=1 7'] && $USER->confirmed === 1,
        'an account that never answered its confirmation email is confirmed, so Moodle does not delete it a week later');
    world::reset();
    world::$unconfirmed = [7];
    $signin(['auth' => 'email'], '/login/index.php');
    check(world::$steps === [], 'only a sign-in through the provider confirms an account');

    // Agreements accepted on the way to the sign-up page.
    $agreeing = static function (array $account, array $policies = [1, 2], string $start = '/auth/oauth2/login.php', bool $all = true) use ($login, $signin): array {
        global $SCRIPT;
        world::reset();
        world::$policies = $policies;
        world::$presignup = ['tool_policy_userpolicyagreed' => $all, 'tool_policy_policyversionidsagreed' => [1, 2]];
        $SCRIPT = $start;
        $login::remember_agreements(new \core\hook\after_config());
        // Moodle empties that cache as the person is signed in.
        world::$presignup = [];
        $signin($account + ['auth' => 'oauth2', 'confirmed' => 1, 'policyagreed' => 0, 'timecreated' => 1000]);
        return array_values(array_filter(world::$steps, static fn(string $step): bool => str_starts_with($step, 'agreed')));
    };
    check($agreeing([]) === ['agreed 1,2 for 7'], 'a new Google account keeps the agreements accepted before the sign-up page');
    check($agreeing([], [1, 3]) === ['agreed 1 for 7'], 'only versions still in force are kept, so a changed one is asked again');
    check($agreeing(['timecreated' => 900]) === [], 'an older account signed in to on the same computer is still asked');
    check($agreeing(['auth' => 'email']) === [], 'so is an account that was not made with the provider');
    check($agreeing(['policyagreed' => 1]) === [], 'an account that has agreed is left alone');
    check($agreeing([], [1, 2], '/login/index.php') === [] && $agreeing([], [1, 2], '/auth/oauth2/login.php', false) === [],
        'nothing is kept from another page or from a visitor who had not accepted them all');
    check($signin(['auth' => 'oauth2', 'timecreated' => 1000]) === null && world::$steps === [], 'someone who starts at the login page is asked as before');

    // The page with the agreements, where a second tap on the button must not lead to the login page.
    $agreements = \local_ignite_signup\agreements::class;
    $opening = static function (array $user, string $script = '/admin/tool/policy/index.php') use ($agreements): array {
        world::reset();
        world::$policies = [1, 2];
        // What Moodle leaves behind after the first accepted tap.
        world::$presignup = ['tool_policy_issignup' => false];
        $GLOBALS['USER'] = (object)$user;
        $GLOBALS['SCRIPT'] = $script;
        $agreements::one_page(new \core\hook\after_config());
        return world::$presignup;
    };
    check($opening([]) === ['tool_policy_issignup' => 1, 'tool_policy_viewedpolicies' => [1, 2]], 'a visitor who taps twice still goes on to Create Account');
    check($opening(['id' => 1, 'username' => 'guest'])['tool_policy_issignup'] === 1, 'so does a guest');
    check($opening(['id' => 7, 'username' => 'sam'])['tool_policy_issignup'] === false, 'someone signed in goes back to the page they wanted');
    check($opening([], '/login/index.php') === ['tool_policy_issignup' => false], 'no other page is touched');

    world::reset();
    $SCRIPT = '/login/index.php';
    $login::login_notice(new \core\hook\after_config());
    check(!isset($SESSION->loginerrormsg), 'the login page says nothing by itself');
    $_GET = ['ignitesharedemail' => 1];
    $login::login_notice(new \core\hook\after_config());
    check(str_contains($SESSION->loginerrormsg ?? '', 'username and password'), 'someone turned back is told to use their username and password');

    // A Google or Microsoft button that no longer works.
    $tapping = static function (array $user, array $get, string $script = '/auth/oauth2/login.php') use ($login): ?string {
        global $SCRIPT, $USER;
        world::reset();
        $SCRIPT = $script;
        $USER = (object)$user;
        $_GET = $get;
        try {
            $login::stale_button(new \core\hook\after_config());
        } catch (redirected $sent) {
            return $sent->to;
        }
        return null;
    };
    check($tapping([], ['id' => 1, 'sesskey' => 'good']) === null && !isset($SESSION->loginerrormsg), 'a button that works goes on to Google');
    check($tapping([], ['id' => 1, 'sesskey' => 'old']) === '/login/index.php' && str_contains($SESSION->loginerrormsg, 'choose Google or Microsoft again'),
        'one from a page left open too long leads to a fresh login page that says so');
    check($tapping([], ['id' => 1]) === '/login/index.php', 'so does one with no key at all');
    check($tapping(['id' => 7, 'username' => 'sam'], ['id' => 1, 'sesskey' => 'old']) === '/' && !isset($SESSION->loginerrormsg),
        'a second tap by someone already signed in leads to Home');
    check($tapping(['id' => 1, 'username' => 'guest'], ['id' => 1, 'sesskey' => 'old']) === '/login/index.php', 'a guest is not signed in');
    check($tapping([], ['sesskey' => 'old'], '/login/index.php') === null, 'no other page is touched');

    $back = static function (array $user, array $get, string $script = '/admin/oauth2callback.php') use ($login): ?string {
        global $SCRIPT, $USER;
        world::reset();
        $SCRIPT = $script;
        $USER = (object)$user;
        $_GET = $get;
        try {
            $login::turned_away(new \core\hook\after_config());
        } catch (redirected $sent) {
            return $sent->to;
        }
        return null;
    };
    check($back([], ['error' => 'access_denied', 'state' => 's']) === '/login/index.php' && str_contains($SESSION->loginerrormsg, 'choose Google or Microsoft again'),
        'pressing No at Google leads to the login page in plain words');
    check($back([], ['code' => 'c', 'state' => 's']) === null, 'pressing Yes goes on as before');
    check($back(['id' => 7, 'username' => 'sam'], ['error' => 'access_denied']) === null && $back([], ['error' => 'x'], '/login/index.php') === null,
        'someone signed in who connects a service, and every other page, are left to Moodle');

    // The login page, for someone signed in and after a refused login.
    $page = \local_ignite_signup\login_page::class;
    $arriving = static function (array $user, array $session = [], array $get = [], string $method = 'GET',
            string $script = '/login/index.php') use ($page): ?string {
        global $SCRIPT, $SESSION, $USER;
        world::reset();
        world::$providers = [];
        $SCRIPT = $script;
        $USER = (object)$user;
        $SESSION = (object)$session;
        $_GET = $get;
        $_SERVER['REQUEST_METHOD'] = $method;
        try {
            $page::arrive(new \core\hook\after_config());
        } catch (redirected $sent) {
            return $sent->to;
        } finally {
            unset($_SERVER['REQUEST_METHOD']);
        }
        return null;
    };
    $ending = static function (string $pagetype = 'login-index') use ($page): string {
        global $PAGE;
        $PAGE->pagetype = $pagetype;
        $hook = new \core\hook\output\before_footer_html_generation();
        $page::finish($hook);
        return $hook->html;
    };
    $sam = ['id' => 7, 'username' => 'sam'];
    $wrong = ['loginerrormsg' => 'Your login info may be incorrect.', 'loginerrorcode' => 3];
    check($arriving($sam) === '/' && $arriving($sam, $wrong) === '/', 'someone signed in who opens the login page goes to Home');
    check((array)$SESSION === [], 'and no old message is left waiting for them');
    check($arriving($sam, [], ['testsession' => 7]) === null && $arriving($sam, [], ['testsession' => 8]) === '/',
        'the stop Moodle makes there right after a sign-in is left alone');
    check($arriving($sam, [], [], 'POST') === null && $arriving($sam, [], [], 'GET', '/login/signup.php') === null, 'so are a login being sent and every other page');
    check($arriving([]) === null && !str_contains($ending(), 'New here?') && !str_contains($ending(), 'preventScroll') && !isset($SESSION->loginerrormsg),
        'a visitor sees the login page as before');
    check(str_contains($ending(), 'if (sent) { event.preventDefault(); return; }') && $ending('login-signup') === '', 'where a second quick tap does not send the login again');
    check($arriving([], $wrong) === null && (array)$SESSION === $wrong && str_contains($ending(), 'New here? Create an account first.</p>'),
        'a refused login says to make an account first');
    check(str_contains($ending(), 'button.before(line)') && !str_contains($ending(), '<a ') && $ending('login-signup') === '',
        'above the one Sign up button at the bottom, with no second button, on that page only');
    check($arriving([], ['loginerrormsg' => 'access_denied']) === null && $SESSION->loginerrormsg === 'access_denied' &&
        !str_contains($ending(), 'New here?') && str_contains($ending(), 'preventScroll'), 'any other message stays as it is, in view');
    $arriving(['id' => 1, 'username' => 'guest'], $wrong);
    check(str_contains($ending(), 'New here?'), 'a guest who is refused sees it too');
    $CFG->registerauth = '';
    $_SERVER['REQUEST_METHOD'] = 'GET';
    $SESSION = (object)$wrong;
    $page::arrive(new \core\hook\after_config());
    unset($_SERVER['REQUEST_METHOD']);
    check(!str_contains($ending(), 'New here?'), 'and nobody is sent to a sign-up page that is switched off');

    // The button on the sign-up page.
    world::reset();
    $plain = new standin_form([], []);
    local_ignite_signup_extend_signup_form($plain);
    world::$providers = [];
    local_ignite_signup_extend_signup_form($plain);
    check($plain->html === [], 'the sign-up page has no button while Google is switched off or has no keys');
    world::$providers = [['url' => new moodle_url('/auth/oauth2/login.php', ['id' => 1, 'sesskey' => 'k']),
        'iconurl' => 'https://accounts.google.com/favicon.ico', 'name' => 'Google']];
    local_ignite_signup_extend_signup_form($plain);
    check(count($plain->html) === 1 && str_contains($plain->html[0], '/auth/oauth2/login.php?id=1&amp;sesskey=k') &&
        str_contains($plain->html[0], 'Sign Up with Google</a>') && str_contains($plain->html[0], 'form.before(box)'),
        'with Google set up it gets the button, moved above the form');

    // The button on the login page.
    $footer = static function (string $pagetype) use ($login): string {
        global $PAGE;
        $PAGE->pagetype = $pagetype;
        $hook = new \core\hook\output\before_footer_html_generation();
        $login::login_page($hook);
        return $hook->html;
    };
    check(str_contains($footer('login-index'), 'form.before(box)') && $footer('login-signup') === '' && $footer('my-index') === '',
        'the login page, and no other, gets the script that moves its button above the form');
    world::$providers = null;
    check($footer('login-index') === '', 'and not while that sign-in method is off');

    // The agreements page points out a box left unchecked.
    world::$providers = [];
    $boxes = static function (string $pagetype) use ($agreements): string {
        global $PAGE;
        $PAGE->pagetype = $pagetype;
        $hook = new \core\hook\output\before_footer_html_generation();
        $agreements::missed_boxes($hook);
        return $hook->html;
    };
    check(str_contains($boxes('admin-tool-policy-index'), 'Check this box to continue.') && $boxes('login-signup') === '' &&
        $boxes('admin-tool-policy-view') === '', 'the agreements page, and no other, says which box was left unchecked');
    // The pages that ask for an email address get the script that points out a mistyped one.
    $scripts = static function (string $pagetype) use ($details): array {
        global $PAGE;
        $PAGE->pagetype = $pagetype;
        $PAGE->requires->scripts = [];
        $details::typo_script(new \core\hook\output\before_footer_html_generation());
        return $PAGE->requires->scripts;
    };
    check($scripts('user-edit') === ['/local/ignite_signup/email-typo.js'] && $scripts('login-forgot_password') === $scripts('user-edit') &&
        $scripts('my-index') === [] && $scripts('login-signup') === [], 'Edit Profile and Forgot Password point out a mistyped email, and load the script once');
    check(str_contains(file_get_contents(PLUGIN . '/styles.css'), '#agreedocsform input[name="cancel"] { display: none; }'),
        'the agreements page shows no Cancel button');

    // The settings page and the plugin's description of itself.
    $hassiteconfig = true;
    $ADMIN = new standin_admin();
    require PLUGIN . '/settings.php';
    check(count($ADMIN->added) === 1 && $ADMIN->added[0][0] === 'localplugins', 'its settings page sits with the local plugins');
    $shown = array_column($ADMIN->added[0][1]->settings, 'default', 'name');
    check($shown === ['local_ignite_signup/accounts' => null, 'local_ignite_signup/confirmemail' => 1, 'local_ignite_signup/askdetails' => 1,
        'local_ignite_signup/homefirst' => 0,
        'local_ignite_signup/finishedurl' => 'https://ignitefindyourfire.org/confirmation', 'local_ignite_signup/signin' => null,
        'local_ignite_signup/sharedemail' => 1, 'local_ignite_signup/launchgate' => 1, 'local_ignite_signup/staff' => null,
        'local_ignite_signup/staffuploads' => 1, 'local_ignite_signup/mergesignups' => 1],
        'it has three groups, six switches that start on, Home first that starts off, and the page a finished sign-up goes to');
    $plugin = new stdClass();
    require PLUGIN . '/version.php';
    check($plugin->component === 'local_ignite_signup' && $plugin->version >= 2026122200, 'the plugin names itself');
    check(get_string(\local_ignite_signup\privacy\provider::get_reason(), 'local_ignite_signup') !== '', 'it declares that it stores no personal data');

    echo "\n$checks checks passed\n";
}