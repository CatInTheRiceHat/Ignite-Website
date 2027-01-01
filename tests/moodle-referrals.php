<?php
// Bring a Friend to Campfire against a real Moodle: real sign-ups, sign-ins, teams, locks and Shop orders,
// with made-up people. Never run it on the real Hub. Parts that run at the same time each need a database of their own.
// Usage: php tests/moodle-referrals.php PRIVATE_MOODLE_ROOT proof|rewards|race|shop|privacy|signup
if (PHP_SAPI === 'cli-server') {
    // The sign-up part starts this file as a pretend Google: whoever the test says is signing in, it vouches for.
    $path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    if ($path === '/authorize') {
        header('Location: ' . $_GET['redirect_uri'] . '?' . http_build_query(['code' => $_GET['who'], 'state' => $_GET['state']]));
    } else if ($path === '/token') {
        header('Content-Type: application/json');
        echo json_encode(['access_token' => $_POST['code'], 'token_type' => 'Bearer', 'expires_in' => 3600]);
    } else {
        header('Content-Type: application/json');
        echo base64_decode(strtr(substr($_SERVER['HTTP_AUTHORIZATION'] ?? '', 7), '-_', '+/'));
    }
    return;
}
if (PHP_SAPI !== 'cli' || $argc < 3) {
    exit("Usage: php moodle-referrals.php PRIVATE_MOODLE_ROOT proof|rewards|race|shop|privacy|signup\n");
}
define('CLI_SCRIPT', true);
require $argv[1] . '/config.php';
if (!str_contains($CFG->dbname, 'ignite_lms_test_') || empty($CFG->noemailever) || !str_starts_with($CFG->wwwroot, 'http://127.0.0.1:')) {
    throw new RuntimeException('Requires a private Ignite test DB, loopback wwwroot, and disabled email.');
}
foreach (['/user/lib.php', '/course/lib.php', '/mod/quiz/locallib.php', '/lib/completionlib.php', '/lib/gradelib.php', '/lib/adminlib.php',
        '/lib/testing/generator/lib.php'] as $file) {
    require_once $CFG->dirroot . $file;
}

use local_ignite\referrals;
use mod_quiz\quiz_attempt;

// One of two processes that finish at the same moment.
if ($argv[2] === '--worker') {
    \core\session\manager::set_user(get_admin());
    usleep(max(0, (int)(((float)$argv[5] - microtime(true)) * 1e6)));
    echo $argv[3] === 'code' ? referrals::code((int)$argv[4]) : (int)referrals::recheck((int)$argv[4]);
    exit(0);
}

// Moodle's question generator loads its PHPUnit helpers, but only uses parts that need no PHPUnit.
abstract class phpunit_standin {
}
spl_autoload_register(static function(string $class): void {
    if (str_starts_with($class, 'PHPUnit\\')) {
        class_alias('phpunit_standin', $class);
    }
});

$checks = 0;
$made = 0;
$tag = bin2hex(random_bytes(3));
$gen = new testing_data_generator();
function check(bool $ok, string $message): void {
    global $checks;
    if (!$ok) {
        throw new RuntimeException("FAIL $message");
    }
    $checks++;
    echo "PASS $message\n";
}
function as_user(stdClass $user): void {
    \core\session\manager::set_user($user);
    $_POST = ['sesskey' => sesskey()];
}
/** A made-up person. Without $change it is a confirmed account from the sign-up page. */
function person(array $change = []): stdClass {
    global $DB, $CFG, $made, $tag;
    $made++;
    $id = user_create_user((object)($change + ['username' => "$tag-$made", 'firstname' => "Test$made", 'lastname' => ucfirst($tag), 'email' => "$tag-$made@example.invalid",
        'password' => 'FixtureOnly!4829aZ', 'auth' => 'email', 'confirmed' => 1, 'policyagreed' => 1, 'country' => 'US', 'mnethostid' => $CFG->mnet_localhost_id]), true, false);
    return $DB->get_record('user', ['id' => $id], '*', MUST_EXIST);
}
function row(stdClass $user) {
    global $DB;
    return $DB->get_record('local_ignite_referral', ['userid' => $user->id]);
}
function verify(stdClass $user): void {
    global $DB;
    $DB->set_field('local_ignite_referral', 'timeverified', time(), ['userid' => $user->id]);
}
/** Put someone in a Campfire team, the way the button does it. */
function member(stdClass $user, int $team = 0): stdClass {
    as_user($user);
    \local_ignite\houses::set_current((int)array_keys(\local_ignite\houses::available())[$team]);
    return $user;
}
/** A new friend of $inviter, by default with a proven address. */
function friend(stdClass $inviter, bool $verified = true, array $change = []): stdClass {
    $friend = person($change);
    check(referrals::attribute((int)$friend->id, referrals::code((int)$inviter->id)), "New account {$friend->firstname} is noted for its inviter");
    if ($verified) {
        verify($friend);
    }
    return $friend;
}
/** What Moodle does when someone signs in, except for the browser session. The sign-up part does it with real pages. */
function sign_in(stdClass $user): void {
    as_user(get_complete_user_data('id', $user->id));
    update_user_login_times();
    \core\di::get(\core\hook\manager::class)->dispatch(new \core_user\hook\after_login_completed());
}
/** The same without anybody noticing, for the tests that decide themselves when a friend is looked at. */
function was_here(stdClass $user): void {
    global $DB;
    $DB->set_field('user', 'currentlogin', time(), ['id' => $user->id]);
}
/** A course with a reading and a quiz that needs 70%. */
function course(): array {
    global $gen;
    $course = $gen->create_course(['enablecompletion' => 1, 'numsections' => 2]);
    $read = $gen->create_module('page', ['course' => $course->id, 'section' => 1, 'completion' => 2, 'completionview' => 1]);
    $questions = $gen->get_plugin_generator('core_question');
    $quiz = $gen->create_module('quiz', ['course' => $course->id, 'section' => 1, 'grade' => 100, 'sumgrades' => 1, 'gradepass' => 70, 'attempts' => 0,
        'completion' => 2, 'completionusegrade' => 1, 'completionpassgrade' => 1, 'preferredbehaviour' => 'deferredfeedback']);
    $category = $questions->create_question_category(['contextid' => context_module::instance($quiz->cmid)->id]);
    quiz_add_quiz_question($questions->create_question('truefalse', null, ['category' => $category->id])->id, $quiz);
    \mod_quiz\quiz_settings::create($quiz->id)->get_grade_calculator()->recompute_quiz_sumgrades();
    return [get_course($course->id), $read, $quiz];
}
function open_lesson(stdClass $user, stdClass $course, stdClass $lesson): void {
    as_user($user);
    (new completion_info($course))->set_module_viewed(get_fast_modinfo($course)->get_cm($lesson->cmid));
}
/** A real try at a quiz, handed in and graded as Moodle does it. */
function take_quiz(stdClass $user, stdClass $quiz, string $answer): int {
    global $gen;
    as_user($user);
    $id = (int)$gen->get_plugin_generator('mod_quiz')->create_attempt($quiz->id, $user->id)->id;
    $attempt = quiz_attempt::create($id);
    $attempt->process_submitted_actions(time(), false, $gen->get_plugin_generator('core_question')->get_simulated_post_data_for_questions_in_usage(
        question_engine::load_questions_usage_by_activity($attempt->get_uniqueid()), [1 => $answer], false));
    $attempt->process_submit(time(), false);
    $attempt->process_grade_submission(time());
    return $id;
}
function state(stdClass $user): string {
    return row($user)->state ?? '';
}
function embers(stdClass $user): int {
    return referrals::embers((int)$user->id);
}
/** Two processes that do the same kind of thing at the same moment. Gives what each printed. */
function both(string $what, int $one, int $two): array {
    global $argv;
    $at = sprintf('%.3f', microtime(true) + 1.5);
    $running = array_map(static function(int $id) use ($argv, $what, $at) {
        $process = proc_open([PHP_BINARY, '-d', 'error_reporting=0', '-d', 'display_errors=0', __FILE__, $argv[1], '--worker', $what, (string)$id, $at],
            [1 => ['pipe', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes);
        return [$process, $pipes[1]];
    }, [$one, $two]);
    return array_map(static function(array $child): string {
        $said = stream_get_contents($child[1]);
        proc_close($child[0]);
        return trim($said);
    }, $running);
}
as_user(get_admin());
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/passport.php');
set_config('enablecompletion', 1);
$CFG->enablecompletion = 1;
foreach (['enabled', 'houses', 'passport'] as $name) {
    set_config($name, 1, 'local_ignite');
}
set_config('referrals', 0, 'local_ignite');
check(!referrals::on(), 'Switched off, the program does not run');
set_config('referrals', 1, 'local_ignite');
check(referrals::on(), 'The switch turns it on');
$inviter = member(person());

if ($argv[2] === 'proof') {
    $code = referrals::code((int)$inviter->id);
    check(preg_match('/^[1-9][0-9]{5}$/', $code) === 1 && referrals::code((int)$inviter->id) === $code, 'A learner keeps one random code of six digits');
    $DB->set_field('local_ignite_refcode', 'code', random_string(24), ['userid' => $inviter->id]);
    $code = referrals::code((int)$inviter->id);
    check(preg_match('/^[1-9][0-9]{5}$/', $code) === 1 && $DB->count_records('local_ignite_refcode', ['userid' => $inviter->id]) === 1, 'A long code of the first days is replaced');
    check(referrals::six(' 482 913 ') === '482913' && referrals::six('482-913') === '482913' && referrals::six('Maya') === '' && referrals::six('48291') === '' && referrals::six('4829134') === '' &&
        referrals::six('Maya 482913') === '', 'Six digits are a code, with or without a space, and anything else is not');
    check(referrals::link($code) === $CFG->wwwroot . '/local/ignite/refer.php?ref=' . $code, 'The link has the site’s own address and nothing but the code');

    // Who counts as a new friend.
    $try = static fn(stdClass $user, string $with): bool => referrals::attribute((int)$user->id, $with);
    check(!$try($inviter, $code), 'Nobody can invite themselves');
    check(!$try(person(['auth' => 'manual']), $code), 'A staff-made or imported account is no new friend');
    check(!$try(person(), 'nobodyscode'), 'An unknown code is ignored');
    $loner = person();
    check($try(person(), referrals::code((int)$loner->id)) && !referrals::invites($loner), 'The link of a learner without a Campfire team works, for a parent who shares it, though they have no card');
    member($loner);
    check(referrals::invites($DB->get_record('user', ['id' => $loner->id])), 'which they get as soon as they have joined one');
    $staff = member(person());
    role_assign($DB->get_field('role', 'id', ['shortname' => 'manager']), $staff->id, context_system::instance());
    check(!$try(person(), referrals::code((int)$staff->id)), 'Staff cannot invite');
    check(!$try(person(), referrals::code((int)get_admin()->id)), 'An administrator cannot invite');
    $looker = member(person());
    set_config('previewers', (string)$looker->id, 'local_ignite');
    check(!$try(person(), referrals::code((int)$looker->id)), 'An account that only looks round cannot invite');
    $gone = member(person());
    $DB->set_field('user', 'suspended', 1, ['id' => $gone->id]);
    check(!$try(person(), referrals::code((int)$gone->id)), 'A suspended learner cannot invite');
    $same = ['firstname' => $inviter->firstname, 'lastname' => $inviter->lastname, 'email' => $inviter->email];
    check(!$try(person($same), $code), 'The inviter’s own second account, with the same name and address, is refused');
    check(!$try(person(['email' => str_replace('@', '+two@', $inviter->email)] + $same), $code), 'So is one with a tag in the address');
    $dots = member(person(['email' => "dot.$tag@gmail.com"]));
    check(!$try(person(['firstname' => $dots->firstname, 'lastname' => $dots->lastname, 'email' => "d.o.t$tag+me@googlemail.com"]), referrals::code((int)$dots->id)), 'and one with other dots in a Gmail address');
    check($try(person(['email' => $inviter->email]), $code), 'A brother or sister with the same family address counts');
    $again = person(['confirmed' => 0]);
    $retry = person(['firstname' => $again->firstname, 'lastname' => $again->lastname, 'email' => $again->email]);
    check($try($again, $code) && $try($retry, $code), 'Someone whose first sign-up was never confirmed can start again');
    $other = member(person());
    $first = friend($inviter);
    check(!$try($first, referrals::code((int)$other->id)) && (int)row($first)->inviterid === (int)$inviter->id, 'The first inviter stays, whatever code comes later');
    set_config('referrals', 0, 'local_ignite');
    check(!$try(person(), $code), 'With the program off nobody is noted');
    set_config('referrals', 1, 'local_ignite');

    // One step at a time.
    $friend = friend($inviter, false);
    check(!referrals::recheck((int)$friend->id) && state($friend) === 'pending', 'An account alone is not enough');
    verify($friend);
    check(!referrals::recheck((int)$friend->id), 'Nor is one whose email address is proven but that nobody has signed in to');
    sign_in($friend);
    check(state($friend) === 'qualified' && embers($friend) === 10 && embers($inviter) === 10, 'Signing in rewards both, at once');
    check(!$DB->record_exists('local_ignite_member', ['userid' => $friend->id]) && !enrol_get_users_courses($friend->id), 'without a team or a course');
    sign_in($friend);
    referrals::tick(time() + 1e6);
    check(embers($friend) === 10 && embers($inviter) === 10, 'Signing in again pays nothing more');
    $early = person();
    was_here($early);
    $DB->set_field('user', 'currentlogin', time() - 100, ['id' => $early->id]);
    check($try($early, $code), 'An account is noted');
    verify($early);
    check(!referrals::recheck((int)$early->id), 'A sign-in from before the invitation does not count');

    // The inviter's team.
    $moving = member(person());
    $link = referrals::link(referrals::code((int)$moving->id));
    $theirs = friend($moving);
    sign_in($theirs);
    member($moving, 1);
    as_user($moving);
    $shown = referrals::card();
    check($shown['link'] === $link && $shown['friends'] === '1 friend' && embers($moving) === 10, 'Changing teams changes neither the link nor the friends nor the Embers');
    $waits = friend($moving);
    $kept = $DB->get_record('local_ignite_member', ['userid' => $moving->id]);
    $DB->delete_records('local_ignite_member', ['id' => $kept->id]);
    sign_in($waits);
    check(state($waits) === 'qualified' && referrals::inviter(referrals::code((int)$moving->id)) === (int)$moving->id, 'An inviter who is in no team any more keeps their link, and their friends count');
    unset($kept->id);
    $DB->insert_record('local_ignite_member', $kept);

    // What each learner sees on the Campfire page.
    $new = person();
    as_user($new);
    check(referrals::card() === null && referrals::nudge() === null, 'Without a team there is no card');
    as_user($friend);
    check(referrals::card() === null && embers($friend) === 10, 'A friend without a team has their welcome Embers already');
    member($friend);
    as_user($friend);
    check(str_contains(referrals::card()['welcome'], '10 welcome Embers') && str_ends_with(referrals::nudge()['url'], '/local/ignite/passport.php#bring-a-friend'), 'In a team they have a card of their own');
    as_user(get_admin());
    check(referrals::nudge() === null, 'Staff see none of it');

    // One email address for a crowd of friends.
    $family = [];
    foreach (range(1, 4) as $i) {
        $family[] = $one = friend($inviter, true, ['email' => $i === 1 ? "fam.ily$tag@gmail.com" : "family$tag+$i@gmail.com"]);
        sign_in($one);
    }
    check(array_map('state', $family) === ['qualified', 'qualified', 'qualified', 'pending'], 'Three friends can share an email address, a fourth does not count');
    $cousin = friend($other, true, ['email' => "family$tag@gmail.com"]);
    sign_in($cousin);
    check(state($cousin) === 'qualified', 'For another inviter it counts from the start');

    // Whose email address it is.
    $issuer = static fn(int $confirm): int => (int)$DB->insert_record('oauth2_issuer', (object)['name' => 'Pretend', 'image' => '', 'baseurl' => '', 'clientid' => 'x', 'clientsecret' => 'x',
        'loginscopes' => 'openid', 'loginscopesoffline' => 'openid', 'loginparams' => '', 'loginparamsoffline' => '', 'alloweddomains' => '', 'enabled' => 1,
        'showonloginpage' => 1, 'basicauth' => 0, 'sortorder' => 0, 'requireconfirmation' => $confirm, 'servicetype' => '', 'loginpagename' => 'Pretend',
        'timecreated' => 0, 'timemodified' => 0, 'usermodified' => 0]);
    $join = static fn(stdClass $user, int $issuer, string $email) => $DB->insert_record('auth_oauth2_linked_login', (object)['userid' => $user->id, 'issuerid' => $issuer,
        'username' => $email, 'email' => $email, 'confirmtoken' => '', 'confirmtokenexpires' => 0, 'timecreated' => time(), 'timemodified' => time(), 'usermodified' => 0]);
    [$trusted, $asks] = [$issuer(0), $issuer(1)];
    $instant = friend($inviter, false);
    sign_in($instant);
    check(state($instant) === 'pending', 'A confirmed account whose address nobody has checked stays pending');
    $join($instant, $trusted, 'someone-else@example.invalid');
    check(!referrals::recheck((int)$instant->id), 'A provider that vouches for another address proves nothing');
    $join($instant, $asks, $instant->email);
    check(!referrals::recheck((int)$instant->id), 'Nor does a provider whose addresses Moodle checks by email');
    $join($instant, $trusted, strtoupper($instant->email));
    check(referrals::recheck((int)$instant->id), 'A trusted provider that vouches for this address does');

    // Required details, and policies.
    $field = $gen->create_custom_profile_field(['datatype' => 'text', 'shortname' => 'refschool' . $tag, 'name' => 'School', 'required' => 1, 'signup' => 1, 'visible' => 2, 'locked' => 1]);
    set_config('askdetails', 1, 'local_ignite_signup');
    $owing = friend($inviter);
    sign_in($owing);
    check(state($owing) === 'pending', 'With a required question unanswered it stays pending');
    $DB->insert_record('user_info_data', (object)['userid' => $owing->id, 'fieldid' => $field->id, 'data' => 'Lincoln High', 'dataformat' => 0]);
    \core\event\user_updated::create_from_userid((int)$owing->id)->trigger();
    check(state($owing) === 'qualified', 'Answering it finishes the referral');
    set_config('askdetails', 0, 'local_ignite_signup');
    $DB->delete_records('user_info_field', ['id' => $field->id]);
    set_config('sitepolicy', 'https://example.invalid/policy');
    $reading = friend($inviter, true, ['policyagreed' => 0]);
    sign_in($reading);
    check(state($reading) === 'pending', 'So it does until the site’s policy is agreed to');
    $DB->set_field('user', 'policyagreed', 1, ['id' => $reading->id]);
    check(referrals::tick(time()) === 1 && state($reading) === 'qualified', 'The next run of the task notices that it was');
    set_config('sitepolicy', '');

    // Accounts that change on the way.
    $paused = friend($inviter);
    $DB->set_field('user', 'suspended', 1, ['id' => $inviter->id]);
    sign_in($paused);
    check(state($paused) === 'pending', 'While the inviter is suspended nothing is given');
    $DB->set_field('user', 'suspended', 0, ['id' => $inviter->id]);
    check(referrals::tick(time()) === 1 && state($paused) === 'qualified', 'The task finds it afterwards');
    $promoted = friend($inviter);
    $gen->enrol_user($promoted->id, $gen->create_course()->id, 'editingteacher');
    sign_in($promoted);
    check(state($promoted) === 'pending', 'Someone who teaches a course is no new learner');
    // Of the two accounts one person made above, only one counts.
    foreach ([$again, $retry] as $twin) {
        $DB->set_field('user', 'confirmed', 1, ['id' => $twin->id]);
        verify($twin);
    }
    sign_in($retry);
    sign_in($again);
    check([state($again), state($retry)] === ['qualified', 'pending'], 'Of two accounts one person made, one counts');

    // Nothing is given for a change that has not been saved for good.
    $inside = friend($inviter);
    $transaction = $DB->start_delegated_transaction();
    was_here($inside);
    referrals::look((int)$inside->id);
    check(state($inside) === 'pending', 'Inside an open transaction nothing is given yet');
    $transaction->allow_commit();
    check(referrals::tick(time()) === 1 && state($inside) === 'qualified', 'Once it is saved, the next run of the task gives it');
    $many = [friend($inviter), friend($inviter), friend($inviter)];
    $DB->set_field('local_ignite_referral', 'timenext', 1, ['state' => 'pending']);
    referrals::tick(time(), 2);
    check($DB->count_records_select('local_ignite_referral', "state = 'pending' AND timenext > 1") === 2, 'The task looks at a limited number at a time');
}

if ($argv[2] === 'rewards') {
    $more = static function(int $to) use ($inviter, $DB): void {
        while ($DB->count_records('local_ignite_referral', ['inviterid' => $inviter->id, 'state' => 'qualified']) < $to) {
            ob_start();
            $friend = friend($inviter);
            ob_end_clean();
            sign_in($friend);
            if (state($friend) !== 'qualified' || embers($friend) !== 10) {
                throw new RuntimeException('FAIL A friend did not qualify with 10 Embers');
            }
        }
    };
    $totals = [];
    $total = 0;
    foreach ([1 => 10, 3 => 30, 5 => 50, 10 => 100, 25 => 250, 50 => 500, 100 => 1000] as $friends => $new) {
        $totals[$friends] = $total += $new;
    }
    check($totals === [1 => 10, 3 => 40, 5 => 90, 10 => 190, 25 => 440, 50 => 940, 100 => 1940], 'The table adds up');
    $expected = static fn(int $count): int => max([0, ...array_filter($totals, static fn(int $friends): bool => $friends <= $count, ARRAY_FILTER_USE_KEY)]);
    $card = static function() use ($inviter): array {
        as_user($inviter);
        return referrals::card();
    };
    $shown = $card();
    check([$shown['friends'], $shown['total'], $shown['won'], $shown['progress']] === ['0 friends', '0', '', '0 of 1 friend · 1 more for 10 Embers.'], 'The card starts at nothing');
    foreach ([1, 2, 3, 4, 5, 9, 10, 11, 24, 25, 26, 49, 50, 51, 99, 100, 101] as $count) {
        $more($count);
        check(embers($inviter) === $expected($count), "$count friends give the inviter {$expected($count)} Embers");
        $shown = $card();
        if ($count === 4) {
            check($shown['progress'] === '4 of 5 friends · 1 more for 50 Embers.' && $shown['total'] === '40', 'At four the card says how far five is');
        }
        if ($count === 5) {
            check($shown['won'] === 'You earned 50 Embers!' && $shown['total'] === '90' && str_starts_with($shown['progress'], '5 of 10 friends'), 'At five it congratulates, shows 90 and points to ten');
            check($card()['won'] === '', 'It congratulates once');
            check((int)$DB->get_field_sql('SELECT SUM(g.embers) FROM {local_ignite_refgrant} g JOIN {local_ignite_referral} r ON r.userid = g.userid WHERE r.inviterid = ?', [$inviter->id]) === 50,
                'The five friends have 50 between them');
            // A month goes by.
            foreach (['local_ignite_referral' => 'timequalified', 'local_ignite_refgrant' => 'timecreated'] as $table => $field) {
                $DB->execute("UPDATE {{$table}} SET $field = $field - 3888000 WHERE $field > 0");
            }
            referrals::tick(time() + 3888000);
            check(embers($inviter) === 90 && $card()['friends'] === '5 friends', 'A new month resets nothing');
            // The program is switched off and on again.
            set_config('referrals', 0, 'local_ignite');
            ob_start();
            $late = person();
            ob_end_clean();
            check(!referrals::attribute((int)$late->id, referrals::code((int)$inviter->id)) && referrals::card() === null, 'Switched off, it notes nobody and shows no card');
            check(embers($inviter) === 90 && referrals::embers((int)$inviter->id) === 90, 'Switched off, what was earned stays');
            set_config('referrals', 1, 'local_ignite');
            check(embers($inviter) === 90 && $card()['friends'] === '5 friends', 'Switched on again, it goes on from there and pays nothing twice');
        }
    }
    check($shown['progress'] === 'All rewards earned' && $shown['burnt'] == $shown['bombs'] && $shown['friends'] === '101 friends' && $shown['total'] === '1,940', 'Past a hundred it keeps counting and all rewards are earned');
    check($DB->count_records('local_ignite_refgrant', ['userid' => $inviter->id]) === 7, 'Seven milestones, seven grants');
    $shown = $card();
    // The page of the card itself, for this learner.
    $html = $OUTPUT->render_from_template('local_ignite/bring_friend', $shown);
    check(substr_count($html, 'is-reached') === 7 && !str_contains($html, '@example.invalid') && !str_contains($html, 'Test2'), 'The card names nobody');

    // Staff who sign in as a learner do not use up the congratulations, and staff have no card of their own.
    $other = member(person());
    as_user(get_admin());
    check(referrals::card() === null, 'Staff have no card');

    // From two to five at once: the grants of three and five were never written, as after a restore.
    foreach (range(1, 2) as $i) {
        sign_in(friend($other));
    }
    check(embers($other) === 10, 'Two friends give 10');
    $batch = [friend($other, false), friend($other, false), friend($other, false)];
    array_map('sign_in', $batch);
    check(embers($other) === 10, 'Three more wait for their addresses to be proven');
    array_map('verify', $batch);
    $before = embers($other);
    check(referrals::tick(time() + 301) === 3 && embers($other) - $before === 80, 'From two to five in one run gives exactly 80 more');

    // Something fails half way: nothing of it stays, and the next try gives everything.
    $third = member(person());
    $friend = friend($third);
    was_here($friend);
    $block = $DB->insert_record('local_ignite_refgrant', (object)['userid' => $third->id, 'friends' => 1, 'embers' => 0, 'timecreated' => 0]);
    $DB->execute('ALTER TABLE {local_ignite_refgrant} ADD CONSTRAINT refteststop CHECK (friends <> 0 OR userid <> ' . (int)$friend->id . ')');
    try {
        referrals::recheck((int)$friend->id);
        $failed = false;
    } catch (Throwable $stopped) {
        $failed = true;
    }
    $DB->execute('ALTER TABLE {local_ignite_refgrant} DROP CONSTRAINT refteststop');
    $DB->delete_records('local_ignite_refgrant', ['id' => $block]);
    check($failed && state($friend) === 'pending' && !embers($friend) && !embers($third), 'If a reward cannot be saved, nothing of that friend is');
    check(referrals::recheck((int)$friend->id) && embers($friend) === 10 && embers($third) === 10, 'The next try gives both sides everything');
    check(!referrals::recheck((int)$friend->id) && embers($third) === 10, 'And the one after that nothing');
    // What was given keeps its worth, and XP, teams and badges never move.
    $DB->set_field('local_ignite_refgrant', 'embers', 7, ['userid' => $third->id, 'friends' => 1]);
    sign_in(friend($third));
    check(embers($third) === 7, 'What a milestone was worth on its day stays as it is');
    check(!$DB->count_records('local_ignite_xp', ['userid' => $inviter->id]) && $DB->count_records('local_ignite_member') === 3 && !$DB->count_records('badge_issued'), 'No XP, team or badge comes of it');
}

if ($argv[2] === 'race') {
    $prepare = static function(stdClass $inviter): stdClass {
        $friend = friend($inviter);
        was_here($friend);
        return $friend;
    };
    foreach (range(1, 5) as $round) {
        $inviter = member(person());
        foreach (range(1, 4) as $i) {
            referrals::recheck((int)$prepare($inviter)->id);
        }
        check(embers($inviter) === 40, 'Four friends, 40 Embers');
        [$one, $two] = [$prepare($inviter), $prepare($inviter)];
        $said = both('recheck', (int)$one->id, (int)$two->id);
        check($said === ['1', '1'] && $DB->count_records('local_ignite_referral', ['inviterid' => $inviter->id, 'state' => 'qualified']) === 6, 'Two who finish at the same moment make six');
        check(embers($inviter) === 90 && $DB->count_records('local_ignite_refgrant', ['userid' => $inviter->id, 'friends' => 5]) === 1, 'with one reward of 50');
        check(embers($one) === 10 && embers($two) === 10, 'and a welcome for each');
        $third = $prepare($inviter);
        $said = both('recheck', (int)$third->id, (int)$third->id);
        sort($said);
        check($said === ['0', '1'] && embers($third) === 10, 'The same friend checked twice at the same moment counts once');
        $new = person();
        $codes = both('code', (int)$new->id, (int)$new->id);
        check($codes[0] === $codes[1] && strlen($codes[0]) === 6, 'Two pages opened at once show the same link');
    }
}

if ($argv[2] === 'shop') {
    foreach (['fuse', 'shop', 'shopcashin', 'gifts'] as $name) {
        set_config($name, 1, 'local_ignite');
    }
    $main = course();
    foreach (range(1, 5) as $i) {
        sign_in(friend($inviter));
    }
    $gift = static fn(int $embers) => $DB->insert_record('local_ignite_gift', (object)['txn' => 'TEST' . random_string(10), 'cents' => $embers * 10, 'embers' => $embers, 'wants' => 1, 'state' => 'paid',
        'redeemedby' => $inviter->id, 'timeredeemed' => time(), 'timecreated' => time(), 'timemodified' => time()]);
    $gift(400);
    as_user($inviter);
    $balance = static fn(): int => \local_ignite\fuse::current()['balance'];
    $address = ['name' => 'Test Person', 'line1' => '1 Test Street', 'line2' => '', 'city' => 'Testville', 'region' => 'CA', 'postcode' => '90000', 'country' => 'US'];
    $tote = \local_ignite\shop::basket(['tote' => 1]);
    check($balance() === 490 && \local_ignite\shop::data()['balance'] === 490, '400 Embers and 90 from friends are one count of 490, on Home and in the Shop');
    check(\local_ignite\shop::total($tote) === 500 && \local_ignite\shop::problem($tote) === 'toomuch', 'That is too little for a prize of 500');
    check(\local_ignite\shop::place($tote, $address) === 'toomuch' && !$DB->count_records('local_ignite_order'), 'also at the checkout, which makes no order');
    $gift(10);
    check(\local_ignite\shop::problem($tote) === '' && \local_ignite\shop::place($tote, $address) === '', 'With 500 in all the order goes through');
    check($balance() === 0 && \local_ignite\shop::place($tote, $address) !== '' && $DB->count_records('local_ignite_order') === 1, 'They are used once: nothing is left for a second one');
    check(referrals::card()['total'] === '90', 'The card still says how many came from friends');
    set_config('referrals', 0, 'local_ignite');
    $order = $DB->get_record('local_ignite_order', ['userid' => $inviter->id], '*', MUST_EXIST);
    as_user(get_admin());
    \local_ignite\shop::cancel((int)$order->id);
    as_user($inviter);
    check($balance() === 500, 'A cancelled order gives all 500 back, also with the program switched off');
    set_config('referrals', 1, 'local_ignite');
    // Ordinary rewards for the same lesson and quiz are what they were.
    set_config('xpstart', 1, 'local_ignite');
    [$with, $without] = [friend($inviter), person()];
    foreach ([$with, $without] as $learner) {
        $gen->enrol_user($learner->id, $main[0]->id, 'student');
        sign_in($learner);
        open_lesson($learner, $main[0], $main[1]);
        take_quiz($learner, $main[2], 'True');
    }
    $xp = static fn(stdClass $user): array => $DB->get_records_menu('local_ignite_xp', ['userid' => $user->id], 'cmid', 'cmid, regularxp');
    check(state($with) === 'qualified' && $xp($with) && $xp($with) === $xp($without), 'An invited learner earns the same XP as anyone');
    as_user($with);
    check($balance() === 10, 'The welcome Embers of a new friend count too');
    as_user($without);
    check($balance() === 0, 'and nobody else gets any');
    check(!$DB->count_records_select('local_ignite_gift', "txn NOT LIKE 'TEST%'"), 'No gift code was made');
}

if ($argv[2] === 'privacy') {
    [$one, $two, $three] = [friend($inviter), friend($inviter), friend($inviter)];
    sign_in($one);
    sign_in($two);
    as_user($inviter);
    referrals::card();
    $context = context_user::instance($inviter->id);
    $list = \local_ignite\privacy\provider::get_contexts_for_userid((int)$inviter->id);
    check(in_array($context->id, $list->get_contextids()), 'Moodle’s privacy tools know the inviter has data');
    $found = new \core_privacy\local\request\userlist(context_user::instance($three->id), 'local_ignite');
    \local_ignite\privacy\provider::get_users_in_context($found);
    check($found->get_userids() === [(int)$three->id], 'and so has a friend who is still pending');
    foreach ([$inviter, $one] as $user) {
        $export = json_encode(referrals::export((int)$user->id));
        foreach ([$inviter, $one, $two, $three] as $other) {
            check($other === $user || (!str_contains($export, $other->email) && !str_contains($export, $other->firstname) && !str_contains($export, '"' . $other->id . '"')), 'An export names nobody else');
        }
    }
    check(referrals::export((int)$inviter->id)['friendsqualified'] === 2 && referrals::export((int)$one->id)['embers'][0]->embers == 10, 'It has the person’s own numbers');
    $items = (new \core_privacy\local\metadata\collection('local_ignite'));
    foreach (\local_ignite\privacy\provider::get_metadata($items)->get_collection() as $item) {
        foreach ([$item->get_summary(), ...array_values($item->get_privacy_fields() ?? [])] as $string) {
            if (!get_string_manager()->string_exists($string, 'local_ignite')) {
                throw new RuntimeException("FAIL Missing string $string");
            }
        }
    }
    check(true, 'Every stored field is described');
    $totals = referrals::totals();
    check($totals === ['attributed' => 3, 'qualified' => 2, 'pending' => 1, 'welcomes' => 2, 'milestones' => 1, 'embers' => 30], 'Staff see counts');
    delete_user($DB->get_record('user', ['id' => $one->id]));
    check(!row($one) && !embers($one) && !referrals::has((int)$one->id), 'A deleted friend leaves nothing of theirs');
    as_user($inviter);
    check(referrals::card()['friends'] === '2 friends' && embers($inviter) === 10, 'The inviter’s count and Embers stay');
    delete_user($DB->get_record('user', ['id' => $three->id]));
    check(referrals::card()['waiting'] === '0 pending', 'A friend deleted while pending is gone from the count');
    $code = referrals::code((int)$inviter->id);
    $last = friend($inviter, false);
    sign_in($last);
    as_user(get_admin());
    \local_ignite\privacy\provider::erase_user((int)$inviter->id);
    check(!referrals::has((int)$inviter->id) && embers($two) === 10 && (int)row($two)->inviterid === 0, 'An erased inviter leaves nothing, and the friends keep their welcome');
    verify($last);
    check(!referrals::inviter($code) && state($last) === 'void' && !referrals::recheck((int)$last->id), 'The old link is dead, and nobody qualifies for it');
    $finished = referrals::totals();
    check($finished['qualified'] === 2 && $finished['pending'] === 0, 'The staff counts still add up');
    // A site where the files are newer than the database.
    set_config('referraltables', 0, 'local_ignite');
    check(!referrals::on() && referrals::card() === null && !referrals::attribute((int)person()->id, 'x') && !referrals::has(1) && referrals::tick(time()) === 0, 'Without its tables the program is quietly off');
    \local_ignite\privacy\provider::erase_user((int)$two->id);
    set_config('referraltables', 1, 'local_ignite');
    check((bool)row($two), 'and account deletion still works');
}

if ($argv[2] === 'signup') {
    $site = parse_url($CFG->wwwroot);
    $provider = $site['port'] + 1000;
    foreach (['registerauth' => 'email', 'curlsecurityblockedhosts' => '', 'curlsecurityallowedport' => '', 'passwordpolicy' => 0, 'allowaccountssameemail' => 1, 'auth' => 'email,oauth2'] as $name => $value) {
        set_config($name, $value);
    }
    foreach (['finishedurl' => '', 'confirmemail' => 1, 'mergesignups' => 0, 'askdetails' => 0] as $name => $value) {
        set_config($name, $value, 'local_ignite_signup');
    }
    // A pretend Google that Moodle trusts, and a pretend Microsoft whose addresses it checks by email.
    $issuers = [];
    foreach (['google' => 0, 'microsoft' => 1] as $name => $confirm) {
        $issuers[$name] = $DB->insert_record('oauth2_issuer', (object)['name' => $name, 'image' => '', 'baseurl' => '', 'clientid' => 'x', 'clientsecret' => 'x', 'loginscopes' => 'openid',
            'loginscopesoffline' => 'openid', 'loginparams' => '', 'loginparamsoffline' => '', 'alloweddomains' => '', 'enabled' => 1, 'showonloginpage' => 1, 'basicauth' => 0,
            'sortorder' => 0, 'requireconfirmation' => $confirm, 'servicetype' => '', 'loginpagename' => $name, 'timecreated' => 0, 'timemodified' => 0, 'usermodified' => 0]);
        foreach (['authorization_endpoint' => 'authorize', 'token_endpoint' => 'token', 'userinfo_endpoint' => 'userinfo'] as $endpoint => $path) {
            $DB->insert_record('oauth2_endpoint', (object)['name' => $endpoint, 'url' => "http://127.0.0.1:$provider/$path", 'issuerid' => $issuers[$name], 'timecreated' => 0, 'timemodified' => 0, 'usermodified' => 0]);
        }
        foreach (['sub' => 'username', 'given_name' => 'firstname', 'family_name' => 'lastname', 'email' => 'email'] as $external => $internal) {
            $DB->insert_record('oauth2_user_field_mapping', (object)['issuerid' => $issuers[$name], 'externalfield' => $external, 'internalfield' => $internal, 'timecreated' => 0, 'timemodified' => 0, 'usermodified' => 0]);
        }
    }
    purge_all_caches();
    $servers = [];
    foreach ([[$site['port'], ['-t', $CFG->dirroot], ['PHP_CLI_SERVER_WORKERS' => '4']], [$provider, [__FILE__], []]] as [$port, $what, $env]) {
        $servers[] = proc_open(['/usr/bin/env', 'php', '-d', 'max_input_vars=5000', '-d', 'display_errors=0', '-S', "127.0.0.1:$port", ...$what], [1 => ['file', '/dev/null', 'w'], 2 => ['file', $CFG->dataroot . "/server-$port.log", 'w']],
            $pipes, null, $env + getenv());
    }
    register_shutdown_function(static function() use (&$servers): void {
        foreach ($servers as $server) {
            // The site's server has workers of its own, which stop with it.
            proc_terminate($server, SIGINT);
        }
    });
    for ($i = 0; $i < 50 && !(@fsockopen('127.0.0.1', $site['port']) && @fsockopen('127.0.0.1', $provider)); $i++) {
        usleep(100000);
    }

    /** A browser of its own: it keeps cookies and shows where each page sends it, but goes there only when told. */
    $browser = static function() use ($CFG): Closure {
        $cookies = [];
        return static function(string $url, ?array $post = null, int $follow = 0) use (&$cookies, &$browse, $CFG): stdClass {
            do {
                $url = str_starts_with($url, '/') ? $CFG->wwwroot . $url : $url;
                $curl = curl_init($url);
                $headers = [];
                curl_setopt_array($curl, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 60, CURLOPT_USERAGENT => 'Mozilla/5.0 (test)',
                    CURLOPT_COOKIE => implode('; ', array_map(static fn($name, $value) => "$name=$value", array_keys($cookies), $cookies)),
                    CURLOPT_HEADERFUNCTION => static function($curl, string $line) use (&$cookies, &$headers): int {
                        [$name, $value] = explode(':', $line, 2) + [1 => ''];
                        $headers[strtolower(trim($name))] = trim($value);
                        if (strtolower($name) === 'set-cookie' && preg_match('/^\s*([^=]+)=([^;]*)(.*)$/s', $value, $match)) {
                            $cookies[$match[1]] = $match[2];
                            if ($match[2] === '' || $match[2] === 'deleted') {
                                unset($cookies[$match[1]]);
                            }
                            $headers['cookie ' . $match[1]] = $match[3];
                        }
                        return strlen($line);
                    }] + ($post === null ? [] : [CURLOPT_POST => true, CURLOPT_POSTFIELDS => http_build_query($post)]));
                $body = (string)curl_exec($curl);
                $page = (object)['status' => curl_getinfo($curl, CURLINFO_RESPONSE_CODE), 'to' => $headers['location'] ?? '', 'body' => $body, 'headers' => $headers, 'cookies' => $cookies];
                $post = null;
                $url = $page->to;
            } while ($follow-- > 0 && $url !== '');
            return $page;
        };
    };
    $refer = '/local/ignite/refer.php?ref=';
    $sesskey = static fn(stdClass $page): string => preg_match('/name="sesskey" (?:type="hidden" )?value="(\w+)"/', $page->body, $match) || preg_match('/"sesskey":"(\w+)"/', $page->body, $match) ? $match[1] : '';
    $register = static function(Closure $visit, array $change = []) use (&$made, $tag, $sesskey, $DB) {
        $made++;
        $data = $change + ['username' => "$tag-web$made", 'password' => 'FixtureOnly!4829aZ', 'email' => "$tag-web$made@example.invalid", 'firstname' => "Web$made", 'lastname' => 'Visitor', 'country' => 'US'];
        $form = $visit('/login/signup.php');
        $page = $visit('/login/signup.php', $data + ['email2' => $data['email'], 'city' => '', 'sesskey' => $sesskey($form), '_qf__login_signup_form' => 1, 'submitbutton' => 'Create']);
        return $DB->get_record('user', ['username' => $data['username']]) ?: throw new RuntimeException('FAIL The sign-up form made no account: ' . substr(strip_tags($page->body), 0, 800));
    };
    $confirm = static fn(Closure $visit, stdClass $user) => $visit('/login/confirm.php?data=' . $user->secret . '/' . rawurlencode($user->username));
    $code = referrals::code((int)$inviter->id);
    $second = member(person());

    // The link itself.
    $visit = $browser();
    $page = $visit($refer . $code);
    check($page->status === 303 && $page->to === $CFG->wwwroot . '/login/signup.php', 'The link leads to the normal sign-up page');
    check(!str_contains($page->body . $page->to, $code) && $page->headers['referrer-policy'] === 'no-referrer' && str_contains($page->headers['x-robots-tag'], 'noindex'), 'and passes the code on to nobody');
    check(str_contains(strtolower($page->headers['cookie IgniteInvite']), 'httponly') && str_contains($page->headers['cookie IgniteInvite'], 'SameSite=Lax'), 'The code waits where no script can read it');
    check(!$DB->count_records('local_ignite_referral') && !$DB->count_records('local_ignite_refgrant'), 'Opening a link gives nothing');
    $unknown = $browser()($refer . 'thisisnobodyscode');
    check($unknown->status === 303 && $unknown->to === $page->to && !isset($unknown->cookies['IgniteInvite']), 'An unknown code leads to the same page, and nothing is kept');
    $visit($refer . referrals::code((int)$second->id));

    // The form and the email, opened on another device.
    $new = $register($visit);
    check((int)(row($new)->inviterid ?? 0) === (int)$inviter->id && !row($new)->timeverified, 'The account from the form is noted at once, for the first of two links');
    check(!isset($visit('/login/index.php')->cookies['IgniteInvite']), 'The code is used up');
    check(!$new->confirmed && row($new)->state === 'pending', 'Until the email is answered it waits');
    $browser()('/login/confirm.php?data=wrongsecret/' . $new->username);
    check(!row($new)->timeverified, 'A wrong confirmation link proves nothing');
    $confirm($browser(), $new);
    check((bool)row($new)->timeverified && $DB->get_field('user', 'confirmed', ['id' => $new->id]), 'The link in the email, opened on another device, proves the address');
    check(state($new) === 'qualified' && embers($new) === 10 && embers($inviter) === 10, 'and signs the friend in, which is all it takes: both have their Embers at once');
    $next = $register($visit);
    check(!row($next), 'The next account made in the same browser was not invited');

    // Someone without the link types the code instead, in the question about who referred them.
    $group = $DB->insert_record('user_info_category', (object)['name' => 'About you', 'sortorder' => 99]);
    $field = $DB->insert_record('user_info_field', (object)['shortname' => 'referredby', 'name' => 'Referral code', 'datatype' => 'text', 'categoryid' => $group, 'locked' => 0, 'visible' => 1, 'signup' => 1,
        'defaultdata' => '', 'param1' => 30, 'param2' => 120]);
    $typed = $register($browser(), ['profile_field_referredby' => ' ' . substr($code, 0, 3) . ' ' . substr($code, 3)]);
    check((int)(row($typed)->inviterid ?? 0) === (int)$inviter->id && state($typed) === 'pending', 'A code typed in the sign-up form does what the link does');
    check(!row($register($browser(), ['profile_field_referredby' => 'My friend Maya'])) && !row($register($browser(), ['profile_field_referredby' => ''])), 'A name, or nothing, is only an answer');
    $wrong = $code === '100000' ? '100001' : '100000';
    check(!row($register($browser(), ['profile_field_referredby' => $DB->record_exists('local_ignite_refcode', ['code' => $wrong]) ? '000000' : $wrong])), 'A code nobody has still makes the account');
    $visit = $browser();
    $visit($refer . $code);
    check((int)row($register($visit, ['profile_field_referredby' => referrals::code((int)$second->id)]))->inviterid === (int)$inviter->id, 'Someone who opened a link and typed another code counts for the link');
    $DB->delete_records('user_info_field', ['id' => $field]);

    // The form's own box for a code.
    $box = \local_ignite\referral_signup::BOX;
    $third = member(person());
    $other = referrals::code((int)$third->id);
    $shown = static fn(stdClass $page): ?string => preg_match('/<input[^>]*name="' . $box . '"[^>]*>/s', $page->body, $match) ?
        (preg_match('/value="([^"]*)"/', $match[0], $value) ? $value[1] : '') : null;
    check($shown($browser()('/login/signup.php')) === '', 'The sign-up form has an empty box for a code');
    check((int)(row($register($browser(), [$box => ' ' . substr($other, 0, 3) . '-' . substr($other, 3) . ' ']))->inviterid ?? 0) === (int)$third->id, 'A code typed there counts');
    check(!row($register($browser(), [$box => ''])), 'An empty box is fine');
    $visit = $browser();
    $visit($refer . $code);
    check($shown($visit('/login/signup.php')) === $code, 'Whoever came through a link finds its code in the box');
    check((int)row($register($visit, [$box => $other]))->inviterid === (int)$third->id, 'and can change it');
    $nobody = $wrong;
    while ($DB->record_exists('local_ignite_refcode', ['code' => $nobody])) {
        $nobody = (string)((int)$nobody + 1);
    }
    foreach ([$nobody, 'My friend Maya', '12345'] as $i => $bad) {
        $form = ($visit = $browser())('/login/signup.php');
        $page = $visit('/login/signup.php', ['username' => "$tag-bad$i", 'password' => 'FixtureOnly!4829aZ', 'email' => "$tag-bad$i@example.invalid", 'email2' => "$tag-bad$i@example.invalid", 'firstname' => 'Bad',
            'lastname' => 'Code', 'country' => 'US', 'city' => '', $box => $bad, 'sesskey' => $sesskey($form), '_qf__login_signup_form' => 1, 'submitbutton' => 'Create']);
        check(!$DB->record_exists('user', ['username' => "$tag-bad$i"]) && str_contains(html_entity_decode($page->body, ENT_QUOTES), get_string('code_wrong', 'local_ignite_signup')) && $shown($page) === $bad,
            "The form says so when nobody has the code: $bad");
    }

    // Staff confirmed the account by hand; the person opens the email later.
    $visit = $browser();
    $visit($refer . $code);
    $helped = $register($visit);
    $DB->set_field('user', 'confirmed', 1, ['id' => $helped->id]);
    check(!row($helped)->timeverified, 'An account that staff confirmed has not proven its address');
    $confirm($browser(), $helped);
    check((bool)row($helped)->timeverified, 'Its email still can');

    // With the confirmation email switched off.
    set_config('confirmemail', 0, 'local_ignite_signup');
    $visit = $browser();
    $visit($refer . $code);
    $instant = $register($visit);
    check($instant->confirmed && row($instant) && !row($instant)->timeverified, 'Without the confirmation email an account is noted, confirmed and still unproven');
    set_config('confirmemail', 1, 'local_ignite_signup');

    // Family addresses, cancelling, and people who have an account.
    $visit = $browser();
    $visit($refer . $code);
    check((bool)row($register($visit, ['email' => $inviter->email])), 'A brother or sister with the family’s address is noted');
    $visit = $browser();
    $visit($refer . $code);
    $form = $visit('/login/signup.php');
    $visit('/login/signup.php', ['sesskey' => $sesskey($form), '_qf__login_signup_form' => 1, 'cancel' => 'Cancel']);
    check(!row($register($visit)), 'Cancelling the sign-up forgets the link');
    $visit = $browser();
    $visit($refer . $code);
    preg_match('/name="logintoken" value="(\w+)"/', $visit('/login/index.php')->body, $token);
    $in = $visit('/login/index.php', ['username' => $second->username, 'password' => 'FixtureOnly!4829aZ', 'logintoken' => $token[1] ?? '']);
    check($in->status === 303 && !isset($in->cookies['IgniteInvite']) && !row($second), 'Signing in with an account one has forgets the link and notes nothing');
    $page = $visit($refer . $code);
    check(str_contains($page->to, '/local/ignite/passport.php') && !isset($page->cookies['IgniteInvite']), 'Someone signed in who opens a link goes to Campfire');

    // A sign-up that is joined to a staff-made account.
    set_config('mergesignups', 1, 'local_ignite_signup');
    $premade = person(['auth' => 'manual', 'firstname' => 'Premade', 'lastname' => 'Person' . $tag]);
    $visit = $browser();
    $visit($refer . $code);
    $made++;
    $form = $visit('/login/signup.php');
    $page = $visit('/login/signup.php', ['username' => "$tag-merge", 'password' => 'FixtureOnly!4829aZ', 'email' => "$tag-merge@example.invalid", 'email2' => "$tag-merge@example.invalid",
        'firstname' => 'Premade', 'lastname' => 'Person' . $tag, 'country' => 'US', 'city' => '', 'sesskey' => $sesskey($form), '_qf__login_signup_form' => 1, 'submitbutton' => 'Create']);
    check($DB->get_field('user', 'email', ['id' => $premade->id]) === "$tag-merge@example.invalid" && !row($premade) && !isset($page->cookies['IgniteInvite']), 'A sign-up joined to a staff-made account is no new friend, and the link is forgotten');
    set_config('mergesignups', 0, 'local_ignite_signup');

    // Google and Microsoft.
    $with = static function(Closure $visit, string $issuer, array $who) use ($issuers, $sesskey, $provider, $DB) {
        $key = $sesskey($visit('/login/signup.php'));
        $page = $visit('/auth/oauth2/login.php?' . http_build_query(['id' => $issuers[$issuer], 'wantsurl' => '/', 'sesskey' => $key]));
        if (!str_starts_with($page->to, "http://127.0.0.1:$provider/authorize")) {
            throw new RuntimeException('FAIL The provider was not reached: ' . $page->status . ' ' . $page->to);
        }
        $visit($page->to . '&who=' . strtr(base64_encode(json_encode($who)), '+/', '-_'), null, 2);
        return $DB->get_record('user', ['email' => $who['email'], 'deleted' => 0]);
    };
    $who = static fn(string $name): array => ['sub' => "$tag-$name", 'given_name' => $name, 'family_name' => 'Visitor', 'email' => "$tag-$name@example.invalid"];
    $visit = $browser();
    $visit($refer . $code);
    $google = $with($visit, 'google', $who('gina'));
    check($google && $google->auth === 'oauth2' && (int)(row($google)->inviterid ?? 0) === (int)$inviter->id, 'An account made with Google is noted');
    check(!isset($visit('/login/index.php')->cookies['IgniteInvite']), 'and its code is used up');
    $visit = $browser();
    $visit($refer . referrals::code((int)$second->id));
    $with($visit, 'google', $who('gina'));
    check((int)row($google)->inviterid === (int)$inviter->id && $DB->count_records('local_ignite_referral', ['inviterid' => $second->id]) === 0, 'Signing in with Google later, from another link, changes nothing');
    $visit = $browser();
    $visit($refer . $code);
    $microsoft = $with($visit, 'microsoft', $who('mia'));
    check($microsoft && !$microsoft->confirmed && row($microsoft) && !row($microsoft)->timeverified, 'An account made with a provider that asks for an email is noted and waits');
    $browser()('/auth/oauth2/confirm-account.php?' . http_build_query(['token' => $microsoft->secret, 'username' => $microsoft->username]));
    check((bool)row($microsoft)->timeverified, 'The link in that email proves the address');

    // A code typed on the sign-up page before pressing the Google button.
    $visit = $browser();
    $visit($refer . $code);
    check(json_decode($visit('/local/ignite/code.php', ['code' => $nobody])->body)->good === false, 'A typed code nobody has is pointed out before leaving for Google');
    check(json_decode($visit('/local/ignite/code.php', ['code' => substr($other, 0, 3) . ' ' . substr($other, 3)])->body)->good === true, 'A good one is accepted');
    $gaby = $with($visit, 'google', $who('gaby'));
    check((int)(row($gaby)->inviterid ?? 0) === (int)$third->id, 'and counts for the Google account, ahead of the link');
    check(!isset($browser()('/local/ignite/code.php?code=' . $other)->cookies['IgniteInvite']), 'Only a sent form sets a code');

    // Without a link: the page that asks a new Google account its questions has the box too.
    set_config('askdetails', 1, 'local_ignite_signup');
    $finish = static fn(Closure $visit, string $typed): stdClass => $visit('/local/ignite_signup/details.php', ['country' => 'US', $box => $typed,
        'sesskey' => $sesskey($visit('/local/ignite_signup/details.php')), '_qf__local_ignite_signup_form_details_form' => 1, 'submitbutton' => 'Save']);
    $gus = $with($visit = $browser(), 'google', $who('gus'));
    check(!row($gus) && $shown($visit('/local/ignite_signup/details.php')) === '', 'A new Google account without a link finds the box on Finish Your Account');
    $page = $finish($visit, $nobody);
    check(str_contains(html_entity_decode($page->body, ENT_QUOTES), get_string('code_wrong', 'local_ignite_signup')) && !row($gus) && $DB->get_field('user', 'country', ['id' => $gus->id]) === '', 'A wrong code is pointed out there as well, and nothing is saved yet');
    $finish($visit, $other);
    check((int)(row($gus)->inviterid ?? 0) === (int)$third->id && $DB->get_field('user', 'country', ['id' => $gus->id]) === 'US', 'The right one is noted with the answers');
    check(state($gus) === 'qualified' && embers($gus) === 10, 'and counts at once, without signing in again');
    $gwen = $with($visit = $browser(), 'google', $who('gwen'));
    $finish($visit, '');
    check(!row($gwen) && $DB->get_field('user', 'country', ['id' => $gwen->id]) === 'US', 'The box may stay empty');
    $again = $gen->create_custom_profile_field(['datatype' => 'text', 'shortname' => 'refagain' . $tag, 'name' => 'New question', 'required' => 1, 'signup' => 1, 'visible' => 2, 'locked' => 1]);
    $page = $visit('/local/ignite_signup/details.php');
    check(str_contains($page->body, 'refagain' . $tag) && $shown($page) === null, 'Someone sent back for a new question is not asked for a code');
    $DB->delete_records('user_info_field', ['id' => $again->id]);
    ($visit = $browser())($refer . $other);
    $gil = $with($visit, 'google', $who('gil'));
    check((int)row($gil)->inviterid === (int)$third->id && $shown($visit('/local/ignite_signup/details.php')) === null, 'Whoever came through a link is not asked');
    set_config('askdetails', 0, 'local_ignite_signup');

    // All the way to the reward.
    check(state($google) === 'qualified' && embers($google) === 10, 'The friend who came with Google has qualified by signing in');
    check(state($microsoft) === 'pending', 'The one with Microsoft has not signed in since the email');
    $visit = $browser();
    $with($visit, 'microsoft', $who('mia'));
    check(state($microsoft) === 'qualified', 'and qualifies by doing so');
    preg_match('/name="logintoken" value="(\w+)"/', ($visit = $browser())('/login/index.php')->body, $token);
    $visit('/login/index.php', ['username' => $instant->username, 'password' => 'FixtureOnly!4829aZ', 'logintoken' => $token[1] ?? '']);
    check($DB->get_field('user', 'currentlogin', ['id' => $instant->id]) > 0 && state($instant) === 'pending', 'Signing in to an account without a proven address is not enough');
    preg_match('/name="logintoken" value="(\w+)"/', ($visit = $browser())('/login/index.php')->body, $token);
    $visit('/login/index.php', ['username' => $helped->username, 'password' => 'FixtureOnly!4829aZ', 'logintoken' => $token[1] ?? '']);
    check(state($helped) === 'qualified', 'The normal sign-in page counts as well');
    check(embers($inviter) === 40, 'Four friends give the inviter 40 Embers');

    // Staff who once opened a link and then import accounts invite nobody.
    as_user(get_admin());
    $_COOKIE['IgniteInvite'] = $code;
    check(!row(person(['auth' => 'email'])), 'An account made anywhere but on the sign-up pages is not noted');
    unset($_COOKIE['IgniteInvite']);

    // Too many wrong codes from one address.
    $visit = $browser();
    for ($i = 0; $i < 62; $i++) {
        $visit($refer . "wrong$i");
    }
    check($visit($refer . $code)->to === $CFG->wwwroot . '/login/signup.php' && !isset($visit('/login/signup.php')->cookies['IgniteInvite']), 'After sixty wrong codes in an hour links are no longer looked up, and sign-up still opens');
    \cache::make('local_ignite', 'referraltries')->purge();

    // Switched off, and without the tables or the whole feature.
    set_config('referrals', 0, 'local_ignite');
    $visit = $browser();
    $page = $visit($refer . $code);
    check($page->to === $CFG->wwwroot . '/login/signup.php' && !isset($page->cookies['IgniteInvite']), 'Switched off, a link is an ordinary way to sign up');
    check(!row($register($visit)), 'Switched off, sign-up works and notes nothing');
    set_config('referrals', 1, 'local_ignite');
    $visit = $browser();
    $visit($refer . $code);
    $DB->execute('ALTER TABLE {local_ignite_referral} RENAME TO {local_ignite_referral_away}');
    try {
        $orphan = $register($visit);
        $confirm($browser(), $orphan);
        $confirmed = $DB->get_field('user', 'confirmed', ['id' => $orphan->id]);
    } finally {
        $DB->execute('ALTER TABLE {local_ignite_referral_away} RENAME TO {local_ignite_referral}');
    }
    check((bool)$confirmed, 'Even with the referral table gone, someone can sign up and confirm');
}

echo "Referral checks ({$argv[2]}): $checks passed\n";
