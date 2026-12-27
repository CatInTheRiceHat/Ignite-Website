<?php
// Checks the launch gate in the sign-up plugin without a Moodle site: its own code runs against the small stand-ins below.
// Run with: php tests/ignite-launchgate.php
namespace core\session {
    final class manager {
        public static bool $loginas = false;
        public static function is_loggedinas(): bool { return self::$loginas; }
    }
}
namespace local_ignite_signup {
    final class details {
        public const PAGE = '/local/ignite_signup/details.php';
        public static function owes(\stdClass $user): bool { return in_array((int)$user->id, \world::$owing, true); }
        /** Asking for missing answers has a test of its own. */
        public static function enforce(bool $preventredirect = false, bool $setwantsurl = false): void {}
    }
}
namespace core\hook { final class after_config {} }
namespace core_user\hook { final class after_login_completed {} }
namespace core_privacy\local\metadata { interface null_provider { public static function get_reason(): string; } }

namespace {
    define('MOODLE_INTERNAL', true);
    define('SQL_PARAMS_NAMED', 1);
    define('PARAM_BOOL', 'bool');
    define('PARAM_URL', 'url');
    define('MATURITY_STABLE', 200);
    const PLUGIN = __DIR__ . '/../moodle/local/ignite_signup';

    /** Everything the stand-ins answer from, and everything they record. */
    final class world {
        public static array $config = ['launchgate' => 1];
        /** @var array<int, string[]> account id => archetypes of the roles it holds anywhere */
        public static array $roles = [10 => ['editingteacher'], 11 => ['teacher'], 12 => ['coursecreator'], 13 => ['manager'],
            20 => ['student'], 21 => [], 22 => ['student', 'editingteacher']];
        public static array $admins = [2];
        public static int $guest = 1;
        public static int $signedout = 0;
        public static ?string $sentto = null;
        public static array $query = [];
        /** @var int[] accounts that still have to answer the sign-up questions */
        public static array $owing = [];
        public static function reset(): void {
            global $USER, $SESSION, $SCRIPT;
            self::$config = ['launchgate' => 1];
            self::$signedout = 0;
            self::$sentto = null;
            self::$query = [];
            self::$owing = [];
            \core\session\manager::$loginas = false;
            $USER = (object)['id' => 0];
            $SESSION = new stdClass();
            $SCRIPT = '/my/index.php';
        }
    }
    final class sent_elsewhere extends Exception {}
    class moodle_exception extends Exception {
        public function __construct(public string $errorcode, public string $module = '', string $link = '', public $a = null) {
            parent::__construct(get_string($errorcode, $module, $a));
        }
    }
    final class moodle_url {
        public function __construct(private string $path, private array $params = []) {}
        public function out(bool $escaped = true): string {
            return $this->path . ($this->params ? '?' . http_build_query($this->params) : '');
        }
    }
    final class standin_db {
        public function get_in_or_equal(array $items, int $type, string $prefix): array {
            $params = [];
            foreach (array_values($items) as $index => $item) {
                $params[$prefix . ($index + 1)] = $item;
            }
            return ['IN (:' . implode(',:', array_keys($params)) . ')', $params];
        }
        public function record_exists_sql(string $sql, array $params): bool {
            if (!str_contains($sql, '{role_assignments}') || !str_contains($sql, 'r.archetype IN (')) {
                throw new RuntimeException('Unexpected query: ' . $sql);
            }
            $id = $params['userid'];
            unset($params['userid']);
            return (bool)array_intersect(world::$roles[$id] ?? [], $params);
        }
    }
    function get_config(string $component, string $name) {
        if ($component !== 'local_ignite_signup') {
            throw new RuntimeException('Unexpected settings owner: ' . $component);
        }
        return world::$config[$name] ?? false;
    }
    function isloggedin(): bool { global $USER; return !empty($USER->id); }
    function isguestuser($user = null): bool { global $USER; return (int)(($user ?? $USER)->id ?? 0) === world::$guest; }
    function is_siteadmin($user = null): bool { global $USER; return in_array((int)(($user ?? $USER)->id ?? 0), world::$admins, true); }
    function require_logout(): void {
        global $USER, $SESSION;
        world::$signedout++;
        $USER = (object)['id' => 0];
        $SESSION = new stdClass();
    }
    function redirect(moodle_url $url): void { world::$sentto = $url->out(false); throw new sent_elsewhere(); }
    function optional_param(string $name, $default, string $type) { return world::$query[$name] ?? $default; }
    function userdate(int $time, string $format = ''): string { return gmdate('j F Y, H:i', $time) . ' UTC'; }
    function get_string(string $id, string $component = '', $a = null): string {
        static $words = null;
        if ($component === 'langconfig') {
            return '%d %B %Y, %I:%M %p';
        }
        if ($words === null) {
            $string = [];
            require PLUGIN . '/lang/en/local_ignite_signup.php';
            $words = $string;
        }
        if ($component !== 'local_ignite_signup' || !isset($words[$id])) {
            throw new RuntimeException("No words for $id in $component");
        }
        return str_replace('{$a}', (string)$a, $words[$id]);
    }
    final class admin_settingpage {
        public array $settings = [];
        public function __construct(public string $name, public string $visiblename) {}
        public function add(object $setting): void { $this->settings[] = $setting; }
    }
    final class admin_setting_heading { public function __construct(public string $name, public string $heading, public string $information) {} }
    final class admin_setting_configcheckbox {
        public function __construct(public string $name, public string $visiblename, public string $description, public $default) {}
    }
    final class admin_setting_configtext {
        public function __construct(public string $name, public string $visiblename, public string $description, public $default, public $type) {}
    }
    final class standin_admin {
        public array $added = [];
        public function __construct(public bool $fulltree = true) {}
        public function add(string $parent, object $page): void { $this->added[] = [$parent, $page]; }
    }

    spl_autoload_register(static function (string $class): void {
        if (str_starts_with($class, 'local_ignite_signup\\')) {
            require PLUGIN . '/classes/' . str_replace('\\', '/', substr($class, strlen('local_ignite_signup\\'))) . '.php';
        }
    });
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
    /** The login page's footer with a launch time this far from now. */
    function launching(int $seconds): void {
        global $CFG;
        $CFG->additionalhtmlfooter = "<script>\n    const launch = new Date('" . gmdate('Y-m-d\\TH:i:s', time() + $seconds) . "+00:00');\n</script>";
    }
    function signin(int $id): void { global $USER; world::reset(); $USER = (object)['id' => $id]; }
    /** What a call did: 'nothing', 'sent to <address>' or 'refused: <error code>'. */
    function outcome(callable $call): string {
        try {
            $call();
        } catch (sent_elsewhere $moved) {
            return 'sent to ' . world::$sentto;
        } catch (moodle_exception $refusal) {
            return 'refused: ' . $refusal->errorcode;
        }
        return 'nothing';
    }

    use local_ignite_signup\gate;

    $DB = new standin_db();
    $CFG = new stdClass();
    world::reset();
    const DAY = 86400;
    $loginpage = '/login/index.php?' . gate::NOTICE . '=1';

    // ---- the files Moodle reads at install ----
    $plugin = new stdClass();
    require PLUGIN . '/version.php';
    check($plugin->component === 'local_ignite_signup' && $plugin->version >= 2026122000 && $plugin->supported === [502, 502],
        'version.php names the plugin and the Moodle version it is for');
    $callbacks = [];
    require PLUGIN . '/db/hooks.php';
    $callbacks = array_values(array_filter($callbacks, static fn($entry) => str_contains($entry['callback'], '\\gate::')));
    check(array_column($callbacks, 'hook') === [core_user\hook\after_login_completed::class, core\hook\after_config::class]
        && !array_filter($callbacks, static fn($entry) => !is_callable(ltrim($entry['callback'], '\\'))),
        'it listens for a completed sign-in and for the start of each page, with functions that exist');
    check(function_exists('local_ignite_signup_after_require_login') && function_exists('local_ignite_signup_override_webservice_execution'),
        'lib.php has the two callbacks Moodle looks for by name');
    foreach (['pluginname', 'launchgate', 'launchgate_desc', 'studentslocked', 'status_locked', 'status_open', 'status_off', 'status_nolaunch', 'privacy:metadata'] as $key) {
        get_string($key, 'local_ignite_signup');
    }
    check(true, 'every message the plugin can show has its words');
    check(local_ignite_signup\privacy\provider::get_reason() === 'privacy:metadata', 'the privacy statement says no personal data is kept');

    // ---- the launch time comes from the login page's own announcement ----
    $page = file_get_contents(__DIR__ . '/../moodle/authentication.html');
    check(preg_match_all("/new Date\\('([^']+)'\\)/", $page, $dates) === 1, 'the login page script has one launch time');
    $CFG->additionalhtmlfooter = str_replace('__IGNITE_SEASONAL_BACKGROUNDS__', '{}', $page);
    check(gate::launch() == new DateTimeImmutable($dates[1][0]), 'the gate reads that same launch time (' . gate::launch()->format('c') . ')');
    check(gate::launch()->format('F j') === (new DateTimeImmutable($dates[1][0]))->setTimezone(new DateTimeZone('America/Los_Angeles'))->format('F j'),
        'and names the same day the announcement does (' . gate::launch()->format('F j') . ')');
    $CFG->additionalhtmlfooter = '<script>const other = 1;</script>';
    check(gate::launch() === null && !gate::applies(), 'a login page with no launch time refuses nobody');
    $CFG->additionalhtmlfooter = "const launch = new Date('not a date');";
    check(gate::launch() === null && !gate::applies(), 'nor does a launch time that cannot be read');
    unset($CFG->additionalhtmlfooter);
    check(gate::launch() === null && !gate::applies(), 'nor does a site with no login page script at all');

    // ---- when it applies ----
    launching(5 * DAY);
    $launch = gate::launch()->getTimestamp();
    check(gate::applies() && gate::applies($launch - 1), 'before launch the gate applies, up to the last second');
    check(!gate::applies($launch) && !gate::applies($launch + DAY), 'from the launch second on it does not');
    world::$config['launchgate'] = 0;
    check(!gate::applies(), 'switched off, it does not apply before launch either');
    world::reset();

    // ---- who counts as staff ----
    foreach ([10 => 'a teacher', 11 => 'a mentor (non-editing teacher)', 12 => 'a course developer', 13 => 'a manager',
            22 => 'someone who teaches one course and studies another', 2 => 'a site administrator'] as $id => $who) {
        check(gate::allowed((object)['id' => $id]), "$who may come in");
    }
    foreach ([20 => 'a student', 21 => 'an account with no role'] as $id => $who) {
        check(!gate::allowed((object)['id' => $id]), "$who may not");
    }
    check(gate::allowed((object)['id' => 0]) && gate::allowed((object)['id' => world::$guest]), 'with nobody signed in there is nobody to refuse');
    signin(20);
    \core\session\manager::$loginas = true;
    check(gate::allowed() && outcome(static fn() => gate::enforce()) === 'nothing' && world::$signedout === 0,
        'an administrator using "Log in as" a student stays in');

    // ---- a student signing in, or already signed in ----
    signin(20);
    check(outcome(static fn() => gate::after_login(new core_user\hook\after_login_completed())) === "sent to $loginpage"
        && world::$signedout === 1 && !isloggedin(), 'a student who signs in before launch is signed out and sent back to the login page');
    signin(21);
    check(outcome(static fn() => local_ignite_signup_after_require_login(null, true, null, true, false)) === "sent to $loginpage"
        && world::$signedout === 1, 'so is an account with no role that was already signed in, on its next page');
    signin(20);
    check(outcome(static fn() => local_ignite_signup_after_require_login(null, true, null, true, true)) === 'refused: studentslocked'
        && world::$signedout === 1, 'a request that cannot be redirected is signed out and gets the reason as an error');
    foreach ([10, 11, 12, 13, 22, 2] as $id) {
        signin($id);
        if (outcome(static fn() => gate::after_login(new core_user\hook\after_login_completed())) !== 'nothing'
                || outcome(static fn() => local_ignite_signup_after_require_login(null, true, null, true, false)) !== 'nothing'
                || world::$signedout !== 0 || !isloggedin()) {
            throw new RuntimeException("FAILED: staff account $id was not left alone");
        }
    }
    check(true, 'teachers, mentors, course developers, managers and administrators sign in and browse untouched');
    world::reset();
    check(outcome(static fn() => gate::enforce()) === 'nothing' && world::$signedout === 0, 'a visitor who is not signed in is left alone');

    // ---- a student who still has to finish the account, such as one who signed up with Google ----
    signin(20);
    world::$owing = [20];
    check(outcome(static fn() => gate::after_login(new core_user\hook\after_login_completed())) === 'nothing' && isloggedin(),
        'a student with sign-up questions left to answer stays signed in for them');
    check(outcome(static fn() => gate::enforce()) === 'sent to /local/ignite_signup/details.php' && world::$signedout === 0,
        'and every other page sends them to the questions');
    foreach (['/local/ignite_signup/details.php', '/admin/tool/policy/index.php', '/login/logout.php'] as $page) {
        $SCRIPT = $page;
        if (outcome(static fn() => gate::enforce()) !== 'nothing') {
            throw new RuntimeException("FAILED: $page is closed to someone finishing the account");
        }
    }
    check(true, 'the questions, the agreements and signing out are open to them');
    $SCRIPT = '/pluginfile.php';
    check(outcome(static fn() => gate::enforce(true)) === 'refused: studentslocked' && isloggedin(),
        'a request that cannot be redirected is refused without signing them out');
    check(outcome(static fn() => local_ignite_signup_override_webservice_execution((object)['name' => 'core_course_get_contents'], [])) === 'refused: studentslocked'
        && outcome(static fn() => local_ignite_signup_override_webservice_execution((object)['name' => 'tool_policy_get_policy_version'], [])) === 'nothing',
        'of the web services they may only read an agreement');
    local_ignite_signup_override_webservice_execution((object)['name' => 'tool_policy_get_policy_version'], []);
    check(outcome(static fn() => gate::enforce(true)) === 'nothing', 'which also passes the check Moodle makes inside that service');
    world::$owing = [];
    outcome(static fn() => gate::refuse_service('core_course_get_contents'));
    check(outcome(static fn() => gate::enforce()) === "sent to $loginpage" && !isloggedin(), 'once they have answered they are signed out like any student');

    // ---- at launch, or switched off, students come in ----
    launching(-60);
    signin(20);
    check(outcome(static fn() => gate::after_login(new core_user\hook\after_login_completed())) === 'nothing'
        && outcome(static fn() => gate::enforce(true)) === 'nothing' && outcome(static fn() => gate::refuse_service()) === 'nothing'
        && world::$signedout === 0 && isloggedin(), 'once the launch time has passed a student signs in normally');
    launching(5 * DAY);
    signin(20);
    world::$config['launchgate'] = 0;
    check(outcome(static fn() => gate::enforce()) === 'nothing' && world::$signedout === 0, 'and so do they before launch when the gate is switched off');

    // ---- the reason shown on the login page ----
    world::reset();
    $SCRIPT = '/login/index.php';
    world::$query = [gate::NOTICE => 1];
    gate::login_notice(new core\hook\after_config());
    $day = gate::launch()->format('F j');
    check(($SESSION->logininfomsg ?? '') === "Student access opens on $day. Your account is ready, so come back then! "
        . 'Ignite staff: ask an Ignite administrator to add your staff role.' && !isset($SESSION->loginerrormsg),
        'the login page tells a refused student when access opens, as information and not as a sign-in problem');
    $silent = static function (string $script, array $query, int $user, int $launchin, string $message): void {
        global $SESSION, $SCRIPT, $USER;
        world::reset();
        launching($launchin);
        $SCRIPT = $script;
        world::$query = $query;
        $USER = (object)['id' => $user];
        gate::login_notice(new core\hook\after_config());
        check(!isset($SESSION->logininfomsg) && !isset($SESSION->loginerrormsg), $message);
    };
    $silent('/login/index.php', [], 0, 5 * DAY, 'an ordinary visit to the login page gets no message');
    $silent('/my/index.php', [gate::NOTICE => 1], 0, 5 * DAY, 'nor does any other page');
    $silent('/login/index.php', [gate::NOTICE => 1], 0, -60, 'nor the login page once launch has passed');
    $silent('/login/index.php', [gate::NOTICE => 1], 10, 5 * DAY, 'nor someone who is signed in');

    // ---- the Moodle app and other web service calls ----
    launching(5 * DAY);
    signin(20);
    check(outcome(static fn() => local_ignite_signup_override_webservice_execution(new stdClass(), [])) === 'refused: studentslocked'
        && world::$signedout === 0, 'a web service call from a student account is refused before launch');
    signin(10);
    check(local_ignite_signup_override_webservice_execution(new stdClass(), []) === false, 'a call from staff runs the real function');
    world::reset();
    check(local_ignite_signup_override_webservice_execution(new stdClass(), []) === false, 'and so does a call from the login page, where nobody is signed in');

    // ---- the settings page ----
    world::reset();
    $hassiteconfig = true;
    $ADMIN = new standin_admin();
    require PLUGIN . '/settings.php';
    [$parent, $settingspage] = $ADMIN->added[0];
    $shown = array_column($settingspage->settings, null, 'name');
    check(count($ADMIN->added) === 1 && $parent === 'localplugins' && $shown['local_ignite_signup/launchgate']->default === 1,
        'the settings page has its switch, on by default');
    check(str_starts_with($shown['local_ignite_signup/signin']->information, 'Right now only staff can sign in.')
        && str_contains($shown['local_ignite_signup/signin']->information, gmdate('j F Y', gate::launch()->getTimestamp())),
        'and says what the gate is doing now, with the launch time it found');
    world::$config['launchgate'] = 0;
    check(str_starts_with(gate::status(), 'Switched off'), 'switched off, it says so');
    world::reset();
    launching(-60);
    check(str_contains(gate::status(), 'has passed'), 'after launch it says everyone can sign in');
    unset($CFG->additionalhtmlfooter);
    check(gate::status() === 'The login page has no launch time, so everyone can sign in.', 'and with no launch time it says that');
    $hassiteconfig = false;
    $ADMIN = new standin_admin();
    require PLUGIN . '/settings.php';
    check($ADMIN->added === [], 'someone who cannot change site settings gets no settings page');

    echo "\n$checks checks passed.\n";
}