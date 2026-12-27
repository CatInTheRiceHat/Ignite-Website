<?php
// Checks the shared email sign-in plugin without a Moodle site: its own code runs against the small stand-ins below.
// Run with: php tests/ignite-sharedemail.php
namespace core\session {
    final class manager {
        public static $token = 'visit-token';
        public static function get_login_token() { return self::$token; }
    }
}
namespace core\hook { final class after_config {} }
namespace core_privacy\local\metadata { interface null_provider { public static function get_reason(): string; } }

namespace {
    define('MOODLE_INTERNAL', true);
    define('MATURITY_STABLE', 200);
    define('PARAM_EMAIL', 'email');
    define('PARAM_URL', 'url');
    define('AUTH_PASSWORD_NOT_CACHED', 'not cached');
    const PLUGIN = __DIR__ . '/../moodle/local/ignite_signup';
    const TOKEN = 'visit-token';

    /** Everything the stand-ins answer from, and everything they record. */
    final class world {
        public static array $config = ['sharedemail' => 1];
        /** @var stdClass[] the user table */
        public static array $accounts = [];
        public static array $enabledauths = ['email'];
        public static array $lockedout = [];
        public static array $peppers = [];
        public static bool $captcha = false;
        public static bool $dbdown = false;
        /** @var int[] account ids a failed attempt was counted against, in order */
        public static array $failed = [];
        public static function reset(): void {
            global $USER, $CFG, $SCRIPT, $PAGE;
            $PAGE = new standin_page();
            self::$config = ['sharedemail' => 1];
            self::$enabledauths = ['email'];
            self::$lockedout = [];
            self::$peppers = [];
            self::$captcha = false;
            self::$dbdown = false;
            self::$failed = [];
            \core\session\manager::$token = TOKEN;
            $USER = (object)['id' => 0];
            $CFG = (object)['authloginviaemail' => 1, 'mnet_localhost_id' => 1, 'libdir' => '/nowhere'];
            $SCRIPT = '/login/index.php';
            $_SERVER['REQUEST_METHOD'] = 'POST';
            $_POST = [];
        }
    }
    final class core_text { public static function strtolower(string $text): string { return mb_strtolower($text); } }
    final class context_system { public static function instance(): self { return new self(); } }
    final class standin_page {
        public ?context_system $context = null;
        public function set_context(context_system $context): void { $this->context = $context; }
    }
    final class standin_db {
        public function record_exists(string $table, array $conditions): bool {
            if (world::$dbdown) { throw new RuntimeException('database is away'); }
            if ($table !== 'user' || array_keys($conditions) !== ['username', 'mnethostid']) {
                throw new RuntimeException('Unexpected lookup');
            }
            foreach (world::$accounts as $account) {
                if ($account->username === $conditions['username'] && $account->mnethostid == $conditions['mnethostid']) {
                    return true;
                }
            }
            return false;
        }
        public function get_records_select(string $table, string $select, array $params, string $sort, string $fields, int $from, int $limit): array {
            if ($table !== 'user' || $select !== 'mnethostid = :mnethostid AND LOWER(email) = LOWER(:email) AND deleted = 0'
                    || $sort !== 'id' || $fields !== '*' || $from !== 0 || array_keys($params) !== ['mnethostid', 'email']) {
                throw new RuntimeException('Unexpected query: ' . $select);
            }
            $found = [];
            foreach (world::$accounts as $account) {
                if ($account->mnethostid == $params['mnethostid'] && !$account->deleted
                        && mb_strtolower($account->email) === mb_strtolower($params['email'])) {
                    $found[$account->id] = clone $account;
                }
            }
            ksort($found);
            return array_slice($found, 0, $limit, true);
        }
    }
    function get_config(string $component, string $name) {
        if ($component !== 'local_ignite_signup') { throw new RuntimeException('Unexpected settings owner: ' . $component); }
        return world::$config[$name] ?? false;
    }
    function isloggedin(): bool { global $USER; return !empty($USER->id); }
    function isguestuser(): bool { global $USER; return (int)$USER->id === 1; }
    function login_captcha_enabled(): bool { return world::$captcha; }
    function clean_param($value, string $type) {
        if ($type !== PARAM_EMAIL) { throw new RuntimeException('Unexpected cleaning: ' . $type); }
        return filter_var($value, FILTER_VALIDATE_EMAIL) ? $value : '';
    }
    function is_enabled_auth(string $auth): bool { return $auth === 'manual' || in_array($auth, world::$enabledauths, true); }
    function login_is_lockedout(stdClass $user): bool { return in_array((int)$user->id, world::$lockedout, true); }
    function login_attempt_failed(stdClass $user): void {
        // Moodle's real function may lock the account and write to its owner, so it needs the whole record
        // and a page context.
        global $PAGE;
        if ($PAGE->context === null) { throw new RuntimeException('A failed attempt was counted before the page had its context'); }
        foreach (['id', 'username', 'email', 'firstname', 'lastname', 'lang', 'mnethostid'] as $field) {
            if (!isset($user->$field)) { throw new RuntimeException("A failed attempt was counted against a record with no $field"); }
        }
        world::$failed[] = (int)$user->id;
    }
    function get_password_peppers(): array { return world::$peppers; }
    function exceeds_password_length(string $password): bool { return strlen($password) > 128; }
    function get_string(string $id, string $component = '', $a = null): string {
        static $words = null;
        if ($words === null) {
            $string = [];
            require PLUGIN . '/lang/en/local_ignite_signup.php';
            $words = $string;
        }
        if ($component !== 'local_ignite_signup' || !isset($words[$id])) { throw new RuntimeException("No words for $id in $component"); }
        return $words[$id];
    }
    final class admin_settingpage {
        public array $settings = [];
        public function __construct(public string $name, public string $visiblename) {}
        public function add(object $setting): void { $this->settings[] = $setting; }
    }
    final class admin_setting_configcheckbox {
        public function __construct(public string $name, public string $visiblename, public string $description, public $default) {}
    }
    final class admin_setting_heading { public function __construct(public string $name, public string $heading, public string $information) {} }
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

    $checks = 0;
    function check(bool $ok, string $message): void {
        global $checks;
        if (!$ok) { throw new RuntimeException('FAILED: ' . $message); }
        $checks++;
        echo "PASS $message\n";
    }
    function hashed(string $password): string { return password_hash($password, PASSWORD_BCRYPT, ['cost' => 4]); }
    function account(int $id, string $username, string $email, string $password, array $more = []): stdClass {
        return (object)($more + ['id' => $id, 'username' => $username, 'email' => $email, 'password' => hashed($password),
            'auth' => 'email', 'suspended' => 0, 'deleted' => 0, 'mnethostid' => 1, 'confirmed' => 1,
            'firstname' => ucfirst($username), 'lastname' => 'Test', 'lang' => 'en']);
    }
    /** The family used by most checks: Ava and Ben on one address with their own passwords, and others around them. */
    function people(array $extra = []): void {
        world::reset();
        world::$accounts = array_merge([
            account(10, 'ava', 'mom@example.test', 'Ava-password-1'),
            account(11, 'ben', 'Mom@Example.test', 'Ben-password-2', ['auth' => 'manual']),
            account(20, 'cara', 'dad@example.test', 'Same-password-3'),
            account(21, 'dan', 'dad@example.test', 'Same-password-3'),
            account(30, 'eve', 'eve@example.test', 'Eve-password-4'),
        ], $extra);
    }

    use local_ignite_signup\resolver;

    $DB = new standin_db();
    people();

    // ---- the files Moodle reads at install ----
    $plugin = new stdClass();
    require PLUGIN . '/version.php';
    check($plugin->component === 'local_ignite_signup' && $plugin->version >= 2026122100 && $plugin->supported === [502, 502],
        'version.php names the plugin and the Moodle version it is for');
    $callbacks = [];
    require PLUGIN . '/db/hooks.php';
    $callbacks = array_values(array_filter($callbacks, static fn($entry) => str_contains($entry['callback'], '\\resolver::')));
    check(array_column($callbacks, 'hook') === [core\hook\after_config::class]
        && !array_filter($callbacks, static fn($entry) => !is_callable(ltrim($entry['callback'], '\\'))),
        'it listens for the start of each page, with a function that exists');
    foreach (['pluginname', 'sharedemail', 'sharedemail_desc', 'privacy:metadata'] as $key) {
        get_string($key, 'local_ignite_signup');
    }
    check(true, 'every message the plugin can show has its words');
    check(local_ignite_signup\privacy\provider::get_reason() === 'privacy:metadata', 'the privacy statement says no personal data is kept');
    $hassiteconfig = true;
    $ADMIN = new standin_admin();
    require PLUGIN . '/settings.php';
    check(count($ADMIN->added) === 1 && $ADMIN->added[0][0] === 'localplugins'
        && array_column($ADMIN->added[0][1]->settings, 'default', 'name')['local_ignite_signup/sharedemail'] === 1,
        'the settings page has its switch, on unless someone turns it off');
    check(!preg_match('/redirect\(|complete_user_login|\$USER\s*=|set_field|update_record|insert_record|notification|loginerrormsg|logininfomsg/',
        file_get_contents(PLUGIN . '/classes/resolver.php')),
        'the code signs nobody in, saves nothing to an account and shows no message of its own');

    // ---- brothers and sisters with their own passwords ----
    check(resolver::username_for('mom@example.test', 'Ava-password-1', TOKEN) === 'ava', 'the shared address with Ava\'s password is Ava');
    check(resolver::username_for('mom@example.test', 'Ben-password-2', TOKEN) === 'ben', 'the same address with Ben\'s password is Ben');
    check(resolver::username_for('  MOM@Example.TEST ', 'Ava-password-1', TOKEN) === 'ava', 'capitals and spaces around the address do not matter');
    check(world::$failed === [], 'and a sign-in that works counts no failure against the other child');

    // ---- a wrong password, and two accounts with the same password, look the same ----
    people();
    $wrong = resolver::username_for('mom@example.test', 'Not-anyones-9', TOKEN);
    check($wrong === null && world::$failed === [10, 11],
        'a password that fits neither is left to Moodle, and counts once against each account, handed over as a whole record');
    people();
    $same = resolver::username_for('dad@example.test', 'Same-password-3', TOKEN);
    check($same === null && $same === $wrong, 'a password that fits both accounts gets exactly the answer a wrong password gets');
    check(world::$failed === [], 'and it is not counted as a failed attempt, since the password was right');

    // ---- cases Moodle handles itself ----
    people();
    check(resolver::username_for('eve@example.test', 'Eve-password-4', TOKEN) === null
        && resolver::username_for('eve@example.test', 'wrong', TOKEN) === null && world::$failed === [],
        'an address with one account is left to Moodle, right password or wrong');
    check(resolver::username_for('nobody@example.test', 'Ava-password-1', TOKEN) === null, 'so is an address nobody has');
    check(resolver::username_for('ava', 'Ava-password-1', TOKEN) === null && resolver::username_for('not an email', 'x', TOKEN) === null,
        'and anything that is not an email address');
    people([account(40, 'mom@example.test', 'someone@example.test', 'Own-password-5')]);
    check(resolver::username_for('mom@example.test', 'Ava-password-1', TOKEN) === null && world::$failed === [],
        'when the address is somebody\'s username, the username comes first, as in Moodle');

    // ---- accounts that could not sign in anyway are not in the way ----
    people([account(22, 'finn', 'dad@example.test', 'Finn-password-6', ['suspended' => 1])]);
    world::$accounts[3]->suspended = 1; // Dan
    check(resolver::username_for('dad@example.test', 'Same-password-3', TOKEN) === 'cara', 'a suspended account with the same password does not block the other');
    check(resolver::username_for('dad@example.test', 'Finn-password-6', TOKEN) === null && world::$failed === [20],
        'a suspended account\'s own password signs nobody in, and counts against the account still open');
    people();
    world::$accounts[3]->auth = 'nologin';
    check(resolver::username_for('dad@example.test', 'Same-password-3', TOKEN) === 'cara', 'nor does an account with sign-in switched off');
    people();
    world::$accounts[3]->auth = 'oauth2';
    world::$enabledauths = ['email', 'oauth2'];
    check(resolver::username_for('dad@example.test', 'Same-password-3', TOKEN) === 'cara', 'nor one that signs in some other way, such as with Google');
    people();
    world::$enabledauths = [];
    check(resolver::username_for('mom@example.test', 'Ava-password-1', TOKEN) === null && resolver::username_for('mom@example.test', 'Ben-password-2', TOKEN) === 'ben',
        'with email sign-up accounts disabled site-wide, only the staff-made account is tried');
    people();
    world::$lockedout = [21];
    check(resolver::username_for('dad@example.test', 'Same-password-3', TOKEN) === 'cara', 'an account locked after too many failures is not tried');
    world::$failed = [];
    check(resolver::username_for('dad@example.test', 'wrong', TOKEN) === null && world::$failed === [20], 'and is not counted against again while locked');
    people();
    world::$accounts[1]->deleted = 1; // Ben
    check(resolver::username_for('mom@example.test', 'Ava-password-1', TOKEN) === null, 'a deleted account does not count: one account is left, so Moodle signs it in');
    people();
    world::$accounts[1]->mnethostid = 7;
    check(resolver::username_for('mom@example.test', 'Ben-password-2', TOKEN) === null, 'an account from another Moodle site does not count either');
    people();
    world::$accounts[1]->password = AUTH_PASSWORD_NOT_CACHED;
    check(resolver::username_for('mom@example.test', AUTH_PASSWORD_NOT_CACHED, TOKEN) === null, 'an account with no password kept in Moodle fits nothing');

    // ---- limits on what one request can test ----
    $crowd = [];
    for ($i = 0; $i < resolver::MOST; $i++) {
        $crowd[] = account(100 + $i, "pupil$i", 'class@example.test', "Pupil-password-$i");
    }
    people($crowd);
    check(resolver::username_for('class@example.test', 'Pupil-password-7', TOKEN) === 'pupil7', resolver::MOST . ' accounts on one address still work');
    people(array_merge($crowd, [account(199, 'pupilx', 'class@example.test', 'Pupil-password-x')]));
    check(resolver::username_for('class@example.test', 'Pupil-password-7', TOKEN) === null
        && resolver::username_for('class@example.test', 'wrong', TOKEN) === null && world::$failed === [],
        'one more than that and the address is left to usernames, with no password tried');
    people();
    check(resolver::username_for('mom@example.test', str_repeat('x', 129), TOKEN) === null && world::$failed === [10, 11],
        'a password longer than Moodle allows fits nothing and counts as a failure');

    // ---- the same guards Moodle puts in front of a password test ----
    people();
    check(resolver::username_for('mom@example.test', 'Ava-password-1', 'some-other-token') === null
        && resolver::username_for('mom@example.test', 'Ava-password-1', null) === null
        && resolver::username_for('mom@example.test', 'Ava-password-1', '') === null
        && resolver::username_for('mom@example.test', 'wrong', null) === null && world::$failed === [],
        'without this visit\'s login token nothing is tried or counted');
    \core\session\manager::$token = false;
    check(resolver::username_for('mom@example.test', 'Ava-password-1', '') === null, 'nor when the visit has no token at all');
    people();
    $CFG->disablelogintoken = true;
    check(resolver::username_for('mom@example.test', 'Ava-password-1', null) === 'ava', 'a site that has switched login tokens off is not asked for one');
    people();
    world::$captcha = true;
    check(resolver::username_for('mom@example.test', 'Ava-password-1', TOKEN) === null && resolver::username_for('mom@example.test', 'wrong', TOKEN) === null
        && world::$failed === [], 'while the login page has a CAPTCHA it stands aside');
    people();
    world::$config['sharedemail'] = 0;
    check(resolver::username_for('mom@example.test', 'Ava-password-1', TOKEN) === null, 'switched off, it does nothing');
    people();
    $CFG->authloginviaemail = 0;
    check(resolver::username_for('mom@example.test', 'Ava-password-1', TOKEN) === null, 'nor when Moodle\'s own sign-in by email is off');
    people();
    $USER->id = 30;
    check(resolver::username_for('mom@example.test', 'Ava-password-1', TOKEN) === null, 'nor for someone who is already signed in');
    $USER->id = 1;
    check(resolver::username_for('mom@example.test', 'Ava-password-1', TOKEN) === 'ava', 'a guest visitor is not signed in, so it works for them');
    people();
    check(resolver::username_for(['mom@example.test'], 'Ava-password-1', TOKEN) === null && resolver::username_for('mom@example.test', ['x'], TOKEN) === null
        && resolver::username_for('mom@example.test', '', TOKEN) === null && resolver::username_for(null, null, null) === null && world::$failed === [],
        'a form with missing, empty or odd fields is left alone');
    people();
    world::$peppers = ['2' => 'new-pepper', '1' => 'old-pepper'];
    world::$accounts[0]->password = hashed('Ava-password-1' . 'old-pepper');
    check(resolver::username_for('mom@example.test', 'Ava-password-1', TOKEN) === 'ava' && resolver::username_for('mom@example.test', 'Ben-password-2', TOKEN) === 'ben',
        'passwords saved with or without a site pepper are both recognised');

    // ---- what the login page sees ----
    people();
    $_POST = ['username' => 'mom@example.test', 'password' => 'Ben-password-2', 'logintoken' => TOKEN, 'anchor' => ''];
    resolver::before_login(new core\hook\after_config());
    check($_POST === ['username' => 'ben', 'password' => 'Ben-password-2', 'logintoken' => TOKEN, 'anchor' => ''],
        'on the login form the shared address becomes Ben\'s username and nothing else in the form changes');
    foreach (['a wrong password' => ['mom@example.test', 'nope'], 'the same password on two accounts' => ['dad@example.test', 'Same-password-3'],
            'a username' => ['ava', 'Ava-password-1']] as $what => [$name, $password]) {
        people();
        $_POST = $sent = ['username' => $name, 'password' => $password, 'logintoken' => TOKEN];
        resolver::before_login(new core\hook\after_config());
        if ($_POST !== $sent) { throw new RuntimeException("FAILED: the form changed for $what"); }
    }
    check(true, 'with a wrong password, the same password on two accounts, or a username, the form is passed on as typed');
    people();
    $_POST = $sent = ['username' => 'mom@example.test', 'password' => 'Ava-password-1', 'logintoken' => TOKEN];
    $_SERVER['REQUEST_METHOD'] = 'GET';
    resolver::before_login(new core\hook\after_config());
    $_SERVER['REQUEST_METHOD'] = 'POST';
    $SCRIPT = '/login/forgot_password.php';
    resolver::before_login(new core\hook\after_config());
    $SCRIPT = '/login/token.php';
    resolver::before_login(new core\hook\after_config());
    check($_POST === $sent, 'it acts only when the login page\'s form is sent, not on other pages or the app\'s sign-in');
    people();
    $_POST = $sent;
    world::$dbdown = true;
    $log = ini_set('error_log', '/dev/null');
    resolver::before_login(new core\hook\after_config());
    ini_set('error_log', (string)$log);
    check($_POST === $sent, 'if anything goes wrong inside it, the form goes to Moodle as typed and the page carries on');

    echo "\nAll $checks checks passed.\n";
}