<?php
// Checks the sign-up plugin without a Moodle site: its own code runs against the small stand-ins below.
// Run with: php tests/ignite-signup.php
namespace core\event {
    final class user_created {
        private function __construct(private int $id) {}
        public static function create_from_userid(int $id): self { return new self($id); }
        public function trigger(): void { \world::$steps[] = 'event ' . $this->id; }
    }
}
namespace core_privacy\local\metadata { interface null_provider { public static function get_reason(): string; } }

namespace {
    define('MOODLE_INTERNAL', true);
    define('MATURITY_STABLE', 200);
    const PLUGIN = __DIR__ . '/../moodle/local/ignite_signup';

    /** Everything the stand-ins answer from, and everything they record. */
    final class world {
        public static array $config = ['enabled' => 1];
        /** @var string[] what happened, in order */
        public static array $steps = [];
        /** @var stdClass[] accounts as they were handed to Moodle */
        public static array $accounts = [];
        public static bool $createfails = false;
        /** null: the staff imports plugin has no merge; true or false: whether it connects this sign-up */
        public static ?bool $merges = null;
        public static function reset(): void {
            global $CFG, $SCRIPT, $PAGE, $OUTPUT;
            self::$config = ['enabled' => 1];
            self::$steps = [];
            self::$accounts = [];
            self::$createfails = false;
            $CFG->registerauth = 'email';
            $SCRIPT = '/login/signup.php';
            $PAGE = new standin_page();
            $OUTPUT = new standin_output();
        }
    }
    final class page_ended extends Exception {
        public function __construct(public string $words) { parent::__construct($words); }
    }
    final class moodle_url {
        public function __construct(private string $path) {}
        public function out(bool $escaped = true): string { return $this->path; }
    }
    final class standin_page {
        public stdClass $course;
        public function __construct() { $this->course = (object)['fullname' => 'Ignite Learning']; }
        public function set_pagelayout(string $layout): void { world::$steps[] = "layout $layout"; }
        public function set_title(string $title): void { world::$steps[] = "title $title"; }
        public function set_heading(string $heading): void { world::$steps[] = "heading $heading"; }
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
        /** The last thing on a page: the plugin ends the request right after it. */
        public function footer(): string { throw new page_ended($this->words); }
    }
    final class html_writer {
        public static function tag(string $tag, string $text, array $attributes = []): string {
            world::$steps[] = "$tag $text";
            return '';
        }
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
    function get_string(string $id, string $component = '', $a = null): string {
        static $words = null;
        if ($component === '') {
            // Moodle's own words, as its English language pack has them.
            return ['thanks' => 'Thanks', 'confirmed' => 'Your registration has been confirmed', 'choose' => 'Choose',
                'selectacountry' => 'Select a country'][$id]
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
    }
    final class standin_admin {
        public array $added = [];
        public function add(string $parent, object $page): void { $this->added[] = [$parent, $page]; }
    }

    spl_autoload_register(static function (string $class): void {
        if (str_starts_with($class, 'local_ignite_signup\\')) {
            require PLUGIN . '/classes/' . str_replace('\\', '/', substr($class, strlen('local_ignite_signup\\'))) . '.php';
        } else if ($class === 'local_ignite_staffimports\\signup_merge' && world::$merges !== null) {
            eval('namespace local_ignite_staffimports; final class signup_merge {
                public static function handle(\stdClass $data): void {
                    \world::$steps[] = "merge asked";
                    if (\world::$merges) { throw new \page_ended("connected"); }
                }
            }');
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
    world::$config['enabled'] = 0;
    check(signup() === null && world::$steps === [], 'switched off, it does nothing');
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

    // The staff imports plugin, when it has its repeat sign-up check, is asked first.
    world::reset();
    world::$merges = false;
    $page = signup();
    check(world::$steps[0] === 'merge asked' && count(world::$accounts) === 1 && $page?->words === 'Thanks, New Student',
        'a sign-up the staff imports plugin does not connect becomes a new account');
    world::reset();
    world::$merges = true;
    $page = signup();
    check($page?->words === 'connected' && world::$accounts === [] && world::$steps === ['merge asked'],
        'a sign-up connected to a staff-made account makes no second account');
    world::reset();
    world::$merges = true;
    world::$config['enabled'] = 0;
    check(signup() === null && world::$steps === [], 'switched off, it leaves the repeat sign-up check to its own plugin');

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
    world::$config['enabled'] = 0;
    $made = $boxes();
    $switchedoff = new standin_form($made, ['profile_field_grade']);
    local_ignite_signup_extend_signup_form($switchedoff);
    check($made['grade']->answers()[0] === '=Choose...' && count($switchedoff->rules) === 1 && world::$steps === [],
        'it does both with the confirmation email switch off too');

    // The settings page and the plugin's description of itself.
    $hassiteconfig = true;
    $ADMIN = new standin_admin();
    require PLUGIN . '/settings.php';
    check(count($ADMIN->added) === 1 && $ADMIN->added[0][0] === 'localplugins', 'its settings page sits with the local plugins');
    $switch = $ADMIN->added[0][1]->settings[0] ?? null;
    check($switch?->name === 'local_ignite_signup/enabled' && $switch->default === 1 && count($ADMIN->added[0][1]->settings) === 1,
        'it has one switch, on by default');
    $plugin = new stdClass();
    require PLUGIN . '/version.php';
    check($plugin->component === 'local_ignite_signup' && $plugin->version >= 2026122100, 'the plugin names itself');
    check(get_string(\local_ignite_signup\privacy\provider::get_reason(), 'local_ignite_signup') !== '', 'it declares that it stores no personal data');

    echo "\n$checks checks passed\n";
}