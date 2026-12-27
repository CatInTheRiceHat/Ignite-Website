<?php
// Checks the automatic emails of the emails plugin without a Moodle site, and sends nothing: its own code runs against the small
// stand-ins below. Run with: php tests/ignite-welcomemail.php
// To look at the two emails as well: php tests/ignite-welcomemail.php --preview <folder>
namespace core\session { final class manager { public static bool $as = false; public static function is_loggedinas(): bool { return self::$as; } } }
namespace core\task {
    abstract class scheduled_task {}
    abstract class adhoc_task {
        private $data;
        public function set_component(string $name): void {}
        public function set_custom_data($data): void { $this->data = $data; }
        public function get_custom_data() { return $this->data; }
    }
    final class manager {
        public static function queue_adhoc_task(adhoc_task $task, bool $once = false): void {
            if (\world::$queuefails) { throw new \RuntimeException('The queue is down'); }
            \world::$queue[] = $task;
        }
    }
}
namespace core\lock {
    final class lock_config {
        public static function get_lock_factory(string $type): object {
            return new class {
                public function get_lock(string $name, int $wait) {
                    if (\world::$locked) { return false; }
                    \world::$locked = true;
                    return new class { public function release(): void { \world::$locked = false; } };
                }
            };
        }
    }
}
namespace core_user { final class fields { public static function get_name_fields(): array { return ['firstname', 'lastname', 'alternatename']; } } }
namespace local_ignite_signup { final class gate { public static function launch(): ?\DateTimeImmutable { return \world::$launch; } } }
namespace local_ignite_signup { final class details { public static function owes(\stdClass $user): bool { return \world::$owes; } } }
namespace core_privacy\local\metadata {
    interface provider {}
    final class collection { public array $names = []; public function add_user_preference(string $name, string $about): void { $this->names[$name] = $about; } }
}
namespace core_privacy\local\request { interface user_preference_provider {} final class transform {} final class writer {} }
namespace {
    define('MOODLE_INTERNAL', true);
    const SQL_PARAMS_NAMED = 1;
    const PLUGIN = __DIR__ . '/../moodle/local/ignite_emails';
    final class world {
        public static bool $enabled, $queuefails, $locked, $owes, $refuse;
        public static ?DateTimeImmutable $launch;
        public static array $queue, $sent, $preferences, $users, $profiles, $staff, $refusefor, $asked;
        public static bool $finish = false;
        public static function reset(): void {
            global $USER, $SESSION, $DB, $CFG;
            [self::$enabled, self::$queuefails, self::$locked, self::$owes, self::$refuse] = [true, false, false, false, false];
            [self::$finish, self::$refusefor, self::$asked] = [false, [], []];
            self::$launch = new DateTimeImmutable('-1 hour');
            [self::$queue, self::$sent, self::$preferences, self::$staff] = [[], [], [], []];
            \core\session\manager::$as = false;
            $USER = (object)['id' => 7, 'username' => 'ada', 'firstname' => 'Ada', 'lastname' => 'Park', 'email' => 'ada@example.test',
                'deleted' => 0, 'suspended' => 0, 'confirmed' => 1];
            self::$users = [7 => $USER];
            self::$profiles = [7 => (object)['parentname' => 'Mary Park', 'parentemail' => 'mary@example.test']];
            $SESSION = new stdClass();
            $CFG = (object)['dirroot' => sys_get_temp_dir() . '/ignite-welcomemail-standin', 'wwwroot' => 'https://hub.test'];
            $DB = new class {
                public function get_in_or_equal(array $all, int $type, string $prefix): array { return ['IN (:arch)', ['arch' => $all]]; }
                public function sql_isnotempty(string $table, string $field, bool $nullable, bool $text): string { return "$field <> ''"; }
                /** The database's part of the reminder query is checked on a real Moodle. Here it only hands out who is left, in order. */
                public function get_records_sql(string $sql, array $params, int $from, int $limit): array {
                    world::$asked = $params;
                    foreach (world::$users as $id => $user) {
                        if ($id > $params['after'] && empty(world::$preferences[$id][$params['sent']])) { return [$id => $user]; }
                    }
                    return [];
                }
                public function record_exists_sql(string $sql, array $params): bool { return in_array($params['userid'], world::$staff, true); }
            };
        }
        /** Let the person signed in open a page, then run whatever was lined up. */
        public static function visit(bool $newsession = true): void {
            global $SESSION;
            if ($newsession) { $SESSION = new stdClass(); }
            local_ignite_emails_after_require_login(null, null, null, null, null);
        }
        public static function run(): void { while ($task = array_shift(self::$queue)) { $task->execute(); } }
        public static function to(): array { return array_map(static fn($mail) => $mail['to'], self::$sent); }
    }
    final class core_user {
        public static function get_user(int $id) { return world::$users[$id] ?? false; }
        public static function get_support_user(): stdClass { return (object)['id' => -20, 'firstname' => 'The Ignite Team']; }
    }
    function mtrace(string $line): void {}
    function get_config(string $component, string $name) {
        if ($name === 'finish') { return world::$finish ? '1' : '0'; }
        if ($name === 'finishsince') { return false; }
        return $component === 'local_ignite_emails' && $name === 'welcome' && world::$enabled ? '1' : '0';
    }
    function isloggedin(): bool { global $USER; return !empty($USER->id); }
    function isguestuser(): bool { global $USER; return $USER->username === 'guest'; }
    function is_siteadmin($user): bool { return !empty($user->admin); }
    function get_user_preferences(string $name, $default = null, ?int $id = null) { global $USER; return world::$preferences[$id ?? $USER->id][$name] ?? $default; }
    function set_user_preference(string $name, $value, ?int $id = null): void { global $USER; world::$preferences[$id ?? $USER->id][$name] = (string)$value; }
    function unset_user_preference(string $name, ?int $id = null): void { global $USER; unset(world::$preferences[$id ?? $USER->id][$name]); }
    function validate_email(string $address): bool { return (bool)filter_var($address, FILTER_VALIDATE_EMAIL); }
    function profile_user_record(int $id, bool $only = true): stdClass { return world::$profiles[$id] ?? new stdClass(); }
    function get_string(string $name, string $component): string { return $name; }
    function email_to_user($user, $from, $subject, $text, $html = '', $file = '', $filename = '', $true = true, $reply = '', $replyname = ''): bool {
        if (world::$refuse || in_array($user->email, world::$refusefor, true)) { return false; }
        world::$sent[] = ['to' => $user->email, 'subject' => $subject, 'text' => $text, 'html' => $html, 'reply' => $reply,
            'headers' => $from->customheaders ?? []];
        return true;
    }
    @mkdir(sys_get_temp_dir() . '/ignite-welcomemail-standin/user/profile', 0700, true);
    file_put_contents(sys_get_temp_dir() . '/ignite-welcomemail-standin/user/profile/lib.php', '<?php');
    require PLUGIN . '/classes/mail.php';
    require PLUGIN . '/classes/reminder.php';
    require PLUGIN . '/classes/task/send.php';
    require PLUGIN . '/classes/task/finish.php';
    require PLUGIN . '/classes/privacy/provider.php';
    require PLUGIN . '/lib.php';
    use local_ignite_emails\mail;
    use local_ignite_emails\reminder;

    $checks = 0;
    function check(bool $ok, string $message): void {
        global $checks;
        if (!$ok) { fwrite(STDERR, "FAILED: $message\n"); exit(1); }
        $checks++;
        echo "PASS $message\n";
    }
    ini_set('error_log', '/dev/null');

    world::reset(); world::visit();
    check(count(world::$queue) === 1 && world::$sent === [], 'a first visit lines the emails up and does not make the page wait for them');
    world::run();
    check(world::to() === ['ada@example.test', 'mary@example.test'], 'the student and the parent each get one email');
    [$student, $parent] = world::$sent;
    check($student['subject'] === 'Welcome to Ignite, Ada!' && str_contains($student['html'], 'https://hub.test/my/'), 'the student is greeted by name and sent to their dashboard');
    check(str_contains($parent['html'], 'Welcome to Ignite, Mary!') && str_contains($parent['text'], 'Thank you for enrolling Ada'), 'the parent is greeted by first name and told which student');
    foreach (world::$sent as $mail) {
        check(!str_contains($mail['html'] . $mail['text'] . $mail['subject'], '{{') && str_contains($mail['html'], '© ' . date('Y') . ' Ignite')
            && $mail['reply'] === 'contact@ignitefindyourfire.org', "nothing is left unfilled for {$mail['to']}, the year is right and answers go to contact@");
    }
    world::visit(); world::run(); mail::send(7);
    check(count(world::$sent) === 2, 'signing in again, or running the task twice, sends nothing more');

    $silent = static function(string $why, callable $change): void {
        world::reset(); $change(); world::visit();
        check(world::$queue === [] && world::$preferences === [], $why);
    };
    $silent('switched off, nobody is lined up', static function() { world::$enabled = false; });
    $silent('before the launch time, nobody is lined up', static function() { world::$launch = new DateTimeImmutable('+1 minute'); });
    $silent('staff get none', static function() { world::$staff = [7]; });
    $silent('an administrator gets none', static function() { global $USER; $USER->admin = true; });
    $silent('the guest account gets none', static function() { global $USER; $USER->username = 'guest'; });
    $silent('staff looking at the site as a student do not set them off', static function() { \core\session\manager::$as = true; });

    world::reset(); world::$owes = true; world::visit();
    $waited = world::$queue === [];
    world::$owes = false; world::visit(false);
    check($waited && count(world::$queue) === 1, 'someone who still owes the parent details is lined up once they have answered');

    world::reset(); world::visit(); world::$enabled = false; world::run();
    check(world::$sent === [] && !get_user_preferences(mail::QUEUED), 'switching it off stops emails already lined up, and they can be lined up again');

    world::reset(); world::visit(); world::$refuse = true;
    $task = world::$queue[0]; $threw = false;
    try { world::run(); } catch (RuntimeException $refused) { $threw = true; }
    world::$refuse = false; $task->execute();
    check($threw && count(world::$sent) === 2 && !world::$locked, 'an email the mail server refuses is tried again later');

    foreach (['' => 'no parent address', 'not-an-address' => 'a mistyped parent address'] as $address => $case) {
        world::reset(); world::$profiles[7]->parentemail = $address; world::visit(); world::run();
        check(world::to() === ['ada@example.test'], "$case: only the student is emailed");
    }
    world::reset(); world::visit(); world::$users[7] = clone world::$users[7]; world::$users[7]->suspended = 1; world::run();
    check(world::$sent === [], 'an account suspended meanwhile gets nothing');

    world::reset(); world::$queuefails = true; world::visit();
    check(true, 'the page still opens when the queue is down');

    foreach (['WIN CASH www.bad.example', 'bad.example', 'https://bad.example', '<b>Ada</b>', "Ada\r\nBcc: x@y.z", str_repeat('a', 60)] as $typed) {
        check(mail::name($typed) === '', 'not used as a name: ' . json_encode(substr($typed, 0, 30)));
    }
    foreach (['Ada', 'José María', "O’Neil", "D'Arcy", 'Anne-Marie', '小咪', 'J. Park'] as $typed) {
        check(mail::name($typed) === $typed, "used as typed: $typed");
    }
    check(mail::first_name('Mary Park') === 'Mary' && mail::first_name('Mrs. Park') === 'Mrs. Park', 'a parent is greeted by first name, or by title and name');
    $blank = mail::compose('student', []);
    check($blank['subject'] === 'Welcome to Ignite, friend!' && !str_contains($blank['html'], '{{'), 'with no usable name the email says friend');
    check(str_contains(mail::compose('parent', ['first_name' => "D'Arcy <x>"])['html'], 'D&#039;Arcy &lt;x&gt;'), 'what someone typed is escaped in the page');

    // The reminder to finish signing up.
    $stopped = static function(int $people): void {
        world::reset(); world::$finish = world::$owes = true; world::$users = [];
        for ($id = 11; $id < 11 + $people; $id++) {
            world::$users[$id] = (object)['id' => $id, 'firstname' => 'Ada', 'email' => "p$id@example.test"];
        }
    };
    $remind = static function(): void { (new \local_ignite_emails\task\finish())->execute(); };
    $stopped(2); world::$finish = false; $remind();
    check(world::$sent === [] && world::$preferences === [], 'the reminder: switched off, nobody gets one');
    $stopped(2); $remind();
    check(world::to() === ['p11@example.test'], 'the reminder: one email goes out in each run');
    $remind(); $remind();
    check(world::to() === ['p11@example.test', 'p12@example.test'], 'the reminder: each person gets one, and later runs send nothing more');
    $mail = world::$sent[0];
    check($mail['subject'] === 'You’re almost in! Finish your Ignite account' && str_contains($mail['text'], 'Hi Ada,')
        && str_contains($mail['html'], 'href="https://hub.test/my/"') && !str_contains($mail['html'] . $mail['text'], '{{')
        && $mail['reply'] === 'contact@ignitefindyourfire.org', 'the reminder: greets by name, leads to the Hub and leaves nothing unfilled');
    check(str_contains($mail['html'], 'href="mailto:contact@ignitefindyourfire.org?subject=Unsubscribe"')
        && $mail['headers'] === ['List-Unsubscribe: <mailto:contact@ignitefindyourfire.org?subject=Unsubscribe>'], 'the reminder: unsubscribing writes to contact@');
    check(abs(world::$asked['made'] - (time() - 86400)) <= 2 && world::$asked['since'] === reminder::SINCE
        && abs(world::$asked['seen'] - (time() - 3600)) <= 2 && world::$asked['auth'] === 'oauth2', 'the reminder: a day after signing up, not while someone is on the Hub, and not for the accounts before it began');
    $stopped(2); world::$owes = false; $remind();
    check(world::$sent === [], 'the reminder: someone with nothing left to answer gets none');
    $stopped(2); world::$users[11]->email = 'not-an-address'; $remind();
    check(world::to() === ['p12@example.test'], 'the reminder: a broken address is passed over');
    $stopped(3); world::$refusefor = ['p11@example.test']; $remind();
    $first = world::to(); world::$refusefor = []; $remind(); $remind();
    check($first === ['p12@example.test'] && world::to() === ['p12@example.test', 'p11@example.test', 'p13@example.test'], 'the reminder: one refused address holds up nobody and is tried again later');
    $stopped(9); world::$refuse = true; $remind();
    check(array_filter(world::$preferences) === [], 'the reminder: while the mail server is down nobody is marked as reminded');

    // Who has had which email. These names are in the Hub's database: a new name would send every email again.
    $names = array_keys(\local_ignite_emails\privacy\provider::get_metadata(new \core_privacy\local\metadata\collection())->names);
    check($names === ['local_ignite_welcomemail_queued', 'local_ignite_welcomemail_student', 'local_ignite_welcomemail_parent',
        'local_ignite_welcomemail_finish'], 'the notes of who has had an email keep the names they have always had');

    if (($argv[1] ?? '') === '--preview' && is_dir($argv[2] ?? '')) {
        file_put_contents($argv[2] . '/student-welcome.html', mail::compose('student', ['first_name' => 'Elaine', 'dashboard_link' => 'https://learn.ignitefindyourfire.org/my/'])['html']);
        file_put_contents($argv[2] . '/parent-welcome.html', mail::compose('parent', ['first_name' => 'Michael', 'student_name' => 'Elaine', 'dashboard_link' => 'https://learn.ignitefindyourfire.org/'])['html']);
    }
    echo "$checks checks passed\n";
}