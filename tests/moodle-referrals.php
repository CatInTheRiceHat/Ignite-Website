<?php
// Bring a Friend to Campfire against a real Moodle: real lessons, quiz attempts, sign-ups, locks and Shop orders, with made-up
// people. Never run it on the real Hub. The private site needs tests/moodle/referral-redemption.php copied to
// local/ignite_avatar/classes/redemption.php, and a database of its own for each part that runs at the same time.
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

use local_ignite\referral_proof;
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
/** A new friend of $inviter, by default with a proven address and a place in the course. */
function friend(stdClass $inviter, ?stdClass $course, bool $verified = true, array $change = []): stdClass {
    global $gen;
    $friend = person($change);
    check(referrals::attribute((int)$friend->id, referrals::code((int)$inviter->id)), "New account {$friend->firstname} is noted for its inviter");
    if ($verified) {
        verify($friend);
    }
    if ($course) {
        $gen->enrol_user($friend->id, $course->id, 'student');
    }
    return $friend;
}
/**
 * A course whose first week has a reading, which is done when opened, and quizzes that need 70%. Returns the course, the
 * reading and the quizzes. $pair saves the reading and the last quiz as the pair that counts.
 */
function course(bool $pair = true, int $quizzes = 1, string $qtype = 'truefalse', array $lesson = []): array {
    global $gen;
    $course = $gen->create_course(['enablecompletion' => 1, 'numsections' => 2]);
    $read = $gen->create_module($lesson['module'] ?? 'page', ['course' => $course->id, 'section' => 1, 'completion' => 2, 'completionview' => 1] + ($lesson['set'] ?? []));
    $made = [];
    $questions = $gen->get_plugin_generator('core_question');
    for ($i = 0; $i < $quizzes; $i++) {
        $quiz = $gen->create_module('quiz', ['course' => $course->id, 'section' => 1, 'grade' => 100, 'sumgrades' => 1, 'gradepass' => 70, 'attempts' => 0,
            'completion' => 2, 'completionusegrade' => 1, 'completionpassgrade' => 1, 'preferredbehaviour' => 'deferredfeedback']);
        $category = $questions->create_question_category(['contextid' => context_module::instance($quiz->cmid)->id]);
        quiz_add_quiz_question($questions->create_question($qtype, null, ['category' => $category->id])->id, $quiz);
        \mod_quiz\quiz_settings::create($quiz->id)->get_grade_calculator()->recompute_quiz_sumgrades();
        $made[] = $quiz;
    }
    if ($pair) {
        $pairs = referral_proof::pairs() + [(int)$course->id => ['lesson' => (int)$read->cmid, 'quiz' => (int)end($made)->cmid]];
        $setting = new \local_ignite\admin\referralpairs_setting('local_ignite/referralpairs', 'x', 'x', '{}', PARAM_RAW);
        check($setting->write_setting(json_encode($pairs)) === '', 'The lesson and quiz of a course are saved after a look at both');
    }
    return [get_course($course->id), $read, ...$made];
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
    return referrals::earned((int)$user->id);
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
/** Everything a friend must do, written straight to Moodle's tables, for the tests that need a hundred of them. The grade comes last and by itself sets things off. */
function finish_fast(stdClass $user, array $course): void {
    global $DB;
    [$site, $read, $quiz] = $course;
    $now = time();
    foreach ([[$read->cmid, 1], [$quiz->cmid, 2]] as [$cmid, $done]) {
        $DB->insert_record('course_modules_completion', (object)['coursemoduleid' => $cmid, 'userid' => $user->id, 'completionstate' => $done, 'timemodified' => $now]);
    }
    $usage = $DB->insert_record('question_usages', (object)['contextid' => context_module::instance($quiz->cmid)->id, 'component' => 'mod_quiz', 'preferredbehaviour' => 'deferredfeedback']);
    $DB->insert_record('quiz_attempts', (object)['quiz' => $quiz->id, 'userid' => $user->id, 'attempt' => 1, 'uniqueid' => $usage, 'layout' => '1,0', 'preview' => 0,
        'state' => 'finished', 'timestart' => $now, 'timefinish' => $now, 'timemodified' => $now, 'sumgrades' => 1]);
    grade_update('mod/quiz', $site->id, 'mod', 'quiz', $quiz->id, 0, ['userid' => $user->id, 'rawgrade' => 100]);
}

as_user(get_admin());
$PAGE->set_context(context_system::instance());
$PAGE->set_url('/local/ignite/passport.php');
set_config('enablecompletion', 1);
$CFG->enablecompletion = 1;
foreach (['enabled', 'houses', 'passport'] as $name) {
    set_config($name, 1, 'local_ignite');
}
set_config('referralpairs', '{}', 'local_ignite');
set_config('referrals', 0, 'local_ignite');
$switch = new \local_ignite\admin\referrals_setting('local_ignite/referrals', 'x', 'x', 0);
set_config('referralstandin', 0, 'local_ignite');
check($switch->write_setting('1') !== '' && !get_config('local_ignite', 'referrals'), 'The switch cannot be turned on while there is nowhere to use the Embers');
set_config('referrals', 1, 'local_ignite');
check(!referrals::on(), 'Turned on behind the settings page, the program still does not run');
set_config('referralstandin', 1, 'local_ignite');
set_config('referrals', 0, 'local_ignite');
check($switch->write_setting('1') === '' && referrals::on(), 'With somewhere to use them, the switch turns the program on');
$inviter = person();

if ($argv[2] === 'proof') {
    $main = course();
    [$course, $read, $quiz] = $main;
    $code = referrals::code((int)$inviter->id);
    check(preg_match('/^[A-Za-z0-9]{24}$/', $code) === 1 && referrals::code((int)$inviter->id) === $code, 'A learner keeps one random code');
    check(referrals::link($code) === $CFG->wwwroot . '/local/ignite/refer.php?ref=' . $code, 'The link has the site’s own address and nothing but the code');

    // Who counts as a new friend.
    $try = static fn(stdClass $user, string $with): bool => referrals::attribute((int)$user->id, $with);
    check(!$try($inviter, $code), 'Nobody can invite themselves');
    check(!$try(person(['auth' => 'manual']), $code), 'A staff-made or imported account is no new friend');
    check(!$try(person(), 'nobodyscode'), 'An unknown code is ignored');
    $staff = person();
    role_assign($DB->get_field('role', 'id', ['shortname' => 'manager']), $staff->id, context_system::instance());
    check(!$try(person(), referrals::code((int)$staff->id)), 'Staff cannot invite');
    check(!$try(person(), referrals::code((int)get_admin()->id)), 'An administrator cannot invite');
    $looker = person();
    set_config('previewers', (string)$looker->id, 'local_ignite');
    check(!$try(person(), referrals::code((int)$looker->id)), 'An account that only looks round cannot invite');
    $gone = person(['suspended' => 1]);
    check(!$try(person(), referrals::code((int)$gone->id)), 'A suspended learner cannot invite');
    $same = ['firstname' => $inviter->firstname, 'lastname' => $inviter->lastname, 'email' => $inviter->email];
    check(!$try(person($same), $code), 'The inviter’s own second account, with the same name and address, is refused');
    check(!$try(person(['email' => str_replace('@', '+two@', $inviter->email)] + $same), $code), 'So is one with a tag in the address');
    check($try(person(['email' => $inviter->email]), $code), 'A brother or sister with the same family address counts');
    $again = person(['confirmed' => 0]);
    $retry = person(['firstname' => $again->firstname, 'lastname' => $again->lastname, 'email' => $again->email]);
    check($try($again, $code) && $try($retry, $code), 'Someone whose first sign-up was never confirmed can start again');
    $other = person();
    $first = friend($inviter, null);
    check(!$try($first, referrals::code((int)$other->id)) && (int)row($first)->inviterid === (int)$inviter->id, 'The first inviter stays, whatever code comes later');
    set_config('referrals', 0, 'local_ignite');
    check(!$try(person(), $code), 'With the program off nobody is noted');
    set_config('referrals', 1, 'local_ignite');

    // One step at a time.
    $friend = friend($inviter, $course);
    check(!referrals::recheck((int)$friend->id) && state($friend) === 'pending', 'Being in the course is not enough');
    open_lesson($friend, $course, $read);
    check(state($friend) === 'pending', 'The lesson without the quiz is not enough');
    (new completion_info($course))->set_module_viewed(get_fast_modinfo($course)->get_cm($quiz->cmid));
    check(state($friend) === 'pending', 'Opening the quiz is not enough');
    take_quiz($friend, $quiz, 'False');
    check(state($friend) === 'pending' && !embers($friend) && !embers($inviter), 'A failed try at a quiz that has to be passed is not enough');
    take_quiz($friend, $quiz, 'True');
    check(state($friend) === 'qualified' && embers($friend) === 10 && embers($inviter) === 10, 'A pass after a failed try rewards both, at once');
    check((int)row($friend)->courseid === (int)$course->id, 'The course it happened in is kept');
    take_quiz($friend, $quiz, 'True');
    $DB->delete_records('course_modules_completion', ['userid' => $friend->id]);
    open_lesson($friend, $course, $read);
    take_quiz($friend, $quiz, 'True');
    referrals::tick(time() + 1e6);
    check(embers($friend) === 10 && embers($inviter) === 10, 'Starting over and doing it all again pays nothing more');

    $reverse = friend($inviter, $course);
    take_quiz($reverse, $quiz, 'True');
    check(state($reverse) === 'pending', 'The quiz without the lesson is not enough');
    open_lesson($reverse, $course, $read);
    check(state($reverse) === 'qualified' && embers($reverse) === 10, 'The quiz first and the lesson second works as well');

    // Two courses never add up to one.
    $second = course();
    $split = friend($inviter, $course);
    $gen->enrol_user($split->id, $second[0]->id, 'student');
    open_lesson($split, $course, $read);
    take_quiz($split, $second[2], 'True');
    check(state($split) === 'pending', 'The lesson of one course and the quiz of another do not count together');
    open_lesson($split, $second[0], $second[1]);
    check(state($split) === 'qualified' && (int)row($split)->courseid === (int)$second[0]->id, 'Finishing the pair of the second course does');
    take_quiz($split, $quiz, 'True');
    check(embers($split) === 10, 'A second finished course pays nothing more');

    // Work that was not the learner's own.
    $ticked = friend($inviter, $course);
    take_quiz($ticked, $quiz, 'True');
    as_user(get_admin());
    (new completion_info($course))->update_state(get_fast_modinfo($course)->get_cm($read->cmid), COMPLETION_COMPLETE, $ticked->id, true);
    check(state($ticked) === 'pending', 'A lesson that staff ticked off does not count');
    $preview = friend($inviter, $course);
    open_lesson($preview, $course, $read);
    set_config('referrals', 0, 'local_ignite');
    $attempt = take_quiz($preview, $quiz, 'True');
    set_config('referrals', 1, 'local_ignite');
    $DB->set_field('quiz_attempts', 'preview', 1, ['id' => $attempt]);
    check(!referrals::recheck((int)$preview->id), 'A practice preview does not count');
    $DB->set_field('quiz_attempts', 'preview', 0, ['id' => $attempt]);
    check(referrals::recheck((int)$preview->id), 'The same try as a real one does, also when it was made while the program was off');

    // A person grades the quiz days later, signed in as themselves.
    $essay = course(true, 1, 'essay');
    $late = friend($inviter, $essay[0]);
    open_lesson($late, $essay[0], $essay[1]);
    $id = take_quiz($late, $essay[2], 'My answer');
    check(state($late) === 'pending', 'A quiz that waits for a grade is not enough');
    $teacher = person(['auth' => 'manual']);
    $gen->enrol_user($teacher->id, $essay[0]->id, 'editingteacher');
    as_user($teacher);
    $attempt = quiz_attempt::create($id);
    $usage = question_engine::load_questions_usage_by_activity($attempt->get_uniqueid());
    $usage->manual_grade(1, 'Well done', $usage->get_question_max_mark(1), FORMAT_HTML);
    question_engine::save_questions_usage_by_activity($usage);
    $DB->set_field('quiz_attempts', 'sumgrades', $usage->get_total_mark(), ['id' => $id]);
    $attempt->get_quizobj()->get_grade_calculator()->recompute_final_grade((int)$late->id);
    check(state($late) === 'qualified' && embers($late) === 10 && !row($teacher) && !embers($teacher), 'A late grade rewards the learner it is for, and not the teacher who gave it');

    // Whose email address it is.
    $ready = static function(array $change = []) use ($inviter, $course, $read, $quiz): stdClass {
        $friend = friend($inviter, $course, false, $change);
        open_lesson($friend, $course, $read);
        take_quiz($friend, $quiz, 'True');
        check(state($friend) === 'pending', 'A confirmed account whose address nobody has checked stays pending');
        return $friend;
    };
    $issuer = static fn(int $confirm): int => (int)$DB->insert_record('oauth2_issuer', (object)['name' => 'Pretend', 'image' => '', 'baseurl' => '', 'clientid' => 'x', 'clientsecret' => 'x',
        'loginscopes' => 'openid', 'loginscopesoffline' => 'openid', 'loginparams' => '', 'loginparamsoffline' => '', 'alloweddomains' => '', 'enabled' => 1,
        'showonloginpage' => 1, 'basicauth' => 0, 'sortorder' => 0, 'requireconfirmation' => $confirm, 'servicetype' => '', 'loginpagename' => 'Pretend',
        'timecreated' => 0, 'timemodified' => 0, 'usermodified' => 0]);
    $join = static fn(stdClass $user, int $issuer, string $email) => $DB->insert_record('auth_oauth2_linked_login', (object)['userid' => $user->id, 'issuerid' => $issuer,
        'username' => $email, 'email' => $email, 'confirmtoken' => '', 'confirmtokenexpires' => 0, 'timecreated' => time(), 'timemodified' => time(), 'usermodified' => 0]);
    [$trusted, $asks] = [$issuer(0), $issuer(1)];
    $instant = $ready();
    $join($instant, $trusted, 'someone-else@example.invalid');
    check(!referrals::recheck((int)$instant->id), 'A provider that vouches for another address proves nothing');
    $join($instant, $asks, $instant->email);
    check(!referrals::recheck((int)$instant->id), 'Nor does a provider whose addresses Moodle checks by email');
    $join($instant, $trusted, strtoupper($instant->email));
    check(referrals::recheck((int)$instant->id), 'A trusted provider that vouches for this address does');

    // Required details, and policies.
    $field = $gen->create_custom_profile_field(['datatype' => 'text', 'shortname' => 'refschool' . $tag, 'name' => 'School', 'required' => 1, 'signup' => 1, 'visible' => 2, 'locked' => 1]);
    set_config('askdetails', 1, 'local_ignite_signup');
    $owing = friend($inviter, $course);
    open_lesson($owing, $course, $read);
    take_quiz($owing, $quiz, 'True');
    check(state($owing) === 'pending', 'With a required question unanswered it stays pending');
    $DB->insert_record('user_info_data', (object)['userid' => $owing->id, 'fieldid' => $field->id, 'data' => 'Lincoln High', 'dataformat' => 0]);
    \core\event\user_updated::create_from_userid((int)$owing->id)->trigger();
    check(state($owing) === 'qualified', 'Answering it finishes the referral');
    set_config('askdetails', 0, 'local_ignite_signup');
    $DB->delete_records('user_info_field', ['id' => $field->id]);

    // Accounts that change on the way.
    $paused = friend($inviter, $course);
    open_lesson($paused, $course, $read);
    $DB->set_field('user', 'suspended', 1, ['id' => $inviter->id]);
    take_quiz($paused, $quiz, 'True');
    check(state($paused) === 'pending', 'While the inviter is suspended nothing is given');
    $DB->set_field('user', 'suspended', 0, ['id' => $inviter->id]);
    check(referrals::tick(time() + 301) === 1 && state($paused) === 'qualified', 'The task finds it afterwards');
    $promoted = friend($inviter, $course);
    $gen->enrol_user($promoted->id, $second[0]->id, 'editingteacher');
    open_lesson($promoted, $course, $read);
    take_quiz($promoted, $quiz, 'True');
    check(state($promoted) === 'pending', 'Someone who teaches a course is no new learner');
    // Of the two accounts one person made above, only one counts.
    foreach ([$again, $retry] as $twin) {
        $DB->set_field('user', 'confirmed', 1, ['id' => $twin->id]);
        verify($twin);
        $gen->enrol_user($twin->id, $course->id, 'student');
    }
    open_lesson($retry, $course, $read);
    take_quiz($retry, $quiz, 'True');
    open_lesson($again, $course, $read);
    take_quiz($again, $quiz, 'True');
    check([state($again), state($retry)] === ['qualified', 'pending'], 'Of two accounts one person made, one counts');

    // Which lesson and quiz.
    $two = course(false, 2);
    check(referral_proof::pair($two[0]) === null, 'A first week with two quizzes is not guessed at');
    $waiting = friend($inviter, $two[0]);
    open_lesson($waiting, $two[0], $two[1]);
    take_quiz($waiting, $two[3], 'True');
    check(state($waiting) === 'pending', 'Friends in such a course stay pending');
    $setting = new \local_ignite\admin\referralpairs_setting('local_ignite/referralpairs', 'x', 'x', '{}', PARAM_RAW);
    $kept = get_config('local_ignite', 'referralpairs');
    foreach (['not JSON' => '{', 'a quiz of another course' => [(int)$two[1]->cmid, (int)$quiz->cmid], 'two quizzes' => [(int)$two[2]->cmid, (int)$two[3]->cmid],
            'an activity that does not exist' => [(int)$two[1]->cmid, 99999999]] as $what => $pair) {
        $json = is_string($pair) ? $pair : json_encode([$two[0]->id => ['lesson' => $pair[0], 'quiz' => $pair[1]]]);
        check($setting->write_setting($json) !== '' && get_config('local_ignite', 'referralpairs') === $kept, "The setting refuses $what");
    }
    check($setting->write_setting(json_encode(referral_proof::pairs() + [$two[0]->id => ['lesson' => (int)$two[1]->cmid, 'quiz' => (int)$two[3]->cmid]])) === '',
        'An administrator can say which two are meant');
    check(referrals::tick(time() + 301) === 1 && state($waiting) === 'qualified', 'Friends who were waiting for that are found by the task');
    check(referral_proof::pair(course(false)[0]) === null, 'A lesson that only has to be opened needs an administrator’s word');
    $plain = course(false, 1, 'truefalse', ['module' => 'assign', 'set' => ['completionview' => 0, 'completionsubmit' => 1]]);
    $found = referral_proof::pair($plain[0]);
    check($found && (int)$found[0]->id === (int)$plain[1]->cmid && (int)$found[1]->id === (int)$plain[2]->cmid, 'A course that leaves no doubt needs no setting');
    $tick = $gen->create_module('page', ['course' => $plain[0]->id, 'section' => 1, 'completion' => 1]);
    check($setting->write_setting(json_encode([$plain[0]->id => ['lesson' => (int)$tick->cmid, 'quiz' => (int)$plain[2]->cmid]])) !== '', 'A lesson the learner ticks off by hand is refused');
    check(count(array_filter(referral_proof::review(), static fn(string $line): bool => str_contains($line, 'course ' . $course->id . ' '))) === 1, 'The setup page says what each course uses');

    // Grades that change in bulk send no event, only Moodle's hook.
    $bulk = friend($inviter, $course);
    take_quiz($bulk, $quiz, 'True');
    as_user(get_admin());
    $cm = get_fast_modinfo($course)->get_cm($read->cmid);
    $DB->insert_record('course_modules_viewed', (object)['coursemoduleid' => $read->cmid, 'userid' => $bulk->id, 'timecreated' => time()]);
    (new completion_info($course))->update_state($cm, COMPLETION_COMPLETE, $bulk->id, false, true);
    check(state($bulk) === 'qualified', 'A completion changed in bulk is noticed');

    // Nothing is given for a change that has not been saved for good.
    $inside = friend($inviter, $course);
    open_lesson($inside, $course, $read);
    $transaction = $DB->start_delegated_transaction();
    take_quiz($inside, $quiz, 'True');
    check(state($inside) === 'pending', 'Inside an open transaction nothing is given yet');
    $transaction->allow_commit();
    check(state($inside) === 'qualified', 'Once it is saved, it is');
    $many = [friend($inviter, null), friend($inviter, null), friend($inviter, null)];
    $DB->set_field('local_ignite_referral', 'timenext', 1, ['state' => 'pending']);
    referrals::tick(time(), 2);
    check($DB->count_records_select('local_ignite_referral', "state = 'pending' AND timenext > 1") === 2, 'The task looks at a limited number at a time');
}

if ($argv[2] === 'rewards') {
    $main = course();
    $more = static function(int $to) use ($inviter, $main, $DB): void {
        while ($DB->count_records('local_ignite_referral', ['inviterid' => $inviter->id, 'state' => 'qualified']) < $to) {
            ob_start();
            $friend = friend($inviter, $main[0]);
            ob_end_clean();
            finish_fast($friend, $main);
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
    check([$shown['friends'], $shown['total'], $shown['won'], $shown['progress']] === ['0 friends', '0 Embers earned from milestones', '', '0 of 1 friend · 1 more for 10 Embers.'], 'The card starts at nothing');
    foreach ([1, 2, 3, 4, 5, 9, 10, 11, 24, 25, 26, 49, 50, 51, 99, 100, 101] as $count) {
        $more($count);
        check(embers($inviter) === $expected($count), "$count friends give the inviter {$expected($count)} Embers");
        $shown = $card();
        if ($count === 4) {
            check($shown['progress'] === '4 of 5 friends · 1 more for 50 Embers.' && str_starts_with($shown['total'], '40 '), 'At four the card says how far five is');
        }
        if ($count === 5) {
            check($shown['won'] === 'You earned 50 Embers!' && str_starts_with($shown['total'], '90 ') && str_starts_with($shown['progress'], '5 of 10 friends'), 'At five it congratulates, shows 90 and points to ten');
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
            check(embers($inviter) === 90 && referrals::remaining((int)$inviter->id) === 90, 'Switched off, what was earned stays');
            set_config('referrals', 1, 'local_ignite');
            check(embers($inviter) === 90 && $card()['friends'] === '5 friends', 'Switched on again, it goes on from there and pays nothing twice');
        }
    }
    check($shown['progress'] === 'All rewards earned' && $shown['burnt'] == $shown['bombs'] && $shown['friends'] === '101 friends' && str_starts_with($shown['total'], '1,940 '), 'Past a hundred it keeps counting and all rewards are earned');
    check($DB->count_records('local_ignite_refgrant', ['userid' => $inviter->id]) === 7, 'Seven milestones, seven grants');
    set_user_preference('local_ignite_referralspent', 440, $inviter);
    $shown = $card();
    check(str_starts_with($shown['total'], '1,940 ') && $shown['remaining'] === '1,500', 'What was earned and what is left are two numbers');
    // The page of the card itself, for this learner.
    $html = $OUTPUT->render_from_template('local_ignite/bring_friend', $shown);
    check(substr_count($html, 'is-reached') === 7 && !str_contains($html, '@example.invalid') && !str_contains($html, 'Test2'), 'The card names nobody');

    // Staff who sign in as a learner do not use up the congratulations, and staff have no card of their own.
    $other = person();
    as_user(get_admin());
    check(referrals::card() === null, 'Staff have no card');

    // From two to five at once: the grants of three and five were never written, as after a restore.
    foreach (range(1, 2) as $i) {
        finish_fast(friend($other, $main[0]), $main);
    }
    check(embers($other) === 10, 'Two friends give 10');
    $batch = [friend($other, $main[0], false), friend($other, $main[0], false), friend($other, $main[0], false)];
    array_map(static fn(stdClass $friend) => finish_fast($friend, $main), $batch);
    check(embers($other) === 10, 'Three more wait for their addresses to be proven');
    array_map('verify', $batch);
    $before = embers($other);
    check(referrals::tick(time() + 301) === 3 && embers($other) - $before === 80, 'From two to five in one run gives exactly 80 more');

    // Something fails half way: nothing of it stays, and the next try gives everything.
    $third = person();
    $friend = friend($third, $main[0], false);
    finish_fast($friend, $main);
    verify($friend);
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
    finish_fast(friend($third, $main[0]), $main);
    check(embers($third) === 7, 'What a milestone was worth on its day stays as it is');
    check(!$DB->count_records('local_ignite_xp', ['userid' => $inviter->id]) && !$DB->count_records('local_ignite_member') && !$DB->count_records('badge_issued'), 'No XP, team or badge comes of it');
}

if ($argv[2] === 'race') {
    $main = course();
    $prepare = static function(stdClass $inviter) use ($main): stdClass {
        $friend = friend($inviter, $main[0], false);
        finish_fast($friend, $main);
        verify($friend);
        return $friend;
    };
    foreach (range(1, 5) as $round) {
        $inviter = person();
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
        check($codes[0] === $codes[1] && strlen($codes[0]) === 24, 'Two pages opened at once show the same link');
    }
}

if ($argv[2] === 'shop') {
    foreach (['fuse', 'shop', 'shopcashin', 'gifts'] as $name) {
        set_config($name, 1, 'local_ignite');
    }
    $main = course();
    foreach (range(1, 5) as $i) {
        finish_fast(friend($inviter, $main[0]), $main);
    }
    $gift = static fn(int $embers) => $DB->insert_record('local_ignite_gift', (object)['txn' => 'TEST' . random_string(10), 'cents' => $embers * 10, 'embers' => $embers, 'wants' => 1, 'state' => 'paid',
        'redeemedby' => $inviter->id, 'timeredeemed' => time(), 'timecreated' => time(), 'timemodified' => time()]);
    $gift(450);
    as_user($inviter);
    $address = ['name' => 'Test Person', 'line1' => '1 Test Street', 'line2' => '', 'city' => 'Testville', 'region' => 'CA', 'postcode' => '90000', 'country' => 'US'];
    $tote = \local_ignite\shop::basket(['tote' => 1]);
    check(\local_ignite\fuse::current()['balance'] === 450 && referrals::remaining((int)$inviter->id) === 90, '450 ordinary Embers and 90 from friends stay apart');
    check(\local_ignite\shop::total($tote) === 500 && \local_ignite\shop::problem($tote) === 'toomuch', 'The basket does not reach 500 with both together');
    check(\local_ignite\shop::place($tote, $address) === 'toomuch' && !$DB->count_records('local_ignite_order'), 'Nor does the checkout, which makes no order');
    check(\local_ignite\shop::data()['balance'] === 450, 'The Shop page counts 450 too');
    $gift(50);
    check(\local_ignite\shop::problem($tote) === '' && \local_ignite\shop::place($tote, $address) === '', 'With 500 ordinary Embers the order goes through');
    check(\local_ignite\fuse::current()['balance'] === 0 && referrals::remaining((int)$inviter->id) === 90, 'It uses the ordinary ones only');
    $order = $DB->get_record('local_ignite_order', ['userid' => $inviter->id], '*', MUST_EXIST);
    as_user(get_admin());
    \local_ignite\shop::cancel((int)$order->id);
    as_user($inviter);
    check(\local_ignite\fuse::current()['balance'] === 500 && referrals::remaining((int)$inviter->id) === 90, 'A cancelled order gives back its 500 and nothing else');
    set_user_preference('local_ignite_referralspent', 60, $inviter);
    check(\local_ignite\fuse::current()['balance'] === 500 && referrals::remaining((int)$inviter->id) === 30 && embers($inviter) === 90, 'Using some for Sol leaves the Shop’s count alone');
    // Ordinary rewards for the same lesson and quiz are what they were.
    set_config('xpstart', 1, 'local_ignite');
    [$with, $without] = [friend($inviter, $main[0]), person()];
    $gen->enrol_user($without->id, $main[0]->id, 'student');
    foreach ([$with, $without] as $learner) {
        open_lesson($learner, $main[0], $main[1]);
        take_quiz($learner, $main[2], 'True');
    }
    $xp = static fn(stdClass $user): array => $DB->get_records_menu('local_ignite_xp', ['userid' => $user->id], 'cmid', 'cmid, regularxp');
    check(state($with) === 'qualified' && $xp($with) && $xp($with) === $xp($without), 'An invited learner earns the same XP as anyone');
    as_user($with);
    check(\local_ignite\fuse::current()['balance'] === 0, 'The welcome Embers are not in the Shop’s count either');
    check(!$DB->count_records_select('local_ignite_gift', "txn NOT LIKE 'TEST%'"), 'No gift code was made');
}

if ($argv[2] === 'privacy') {
    $main = course();
    [$one, $two, $three] = [friend($inviter, $main[0]), friend($inviter, $main[0]), friend($inviter, $main[0])];
    finish_fast($one, $main);
    finish_fast($two, $main);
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
    $last = friend($inviter, $main[0], false);
    finish_fast($last, $main);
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
    $second = person();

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
    $next = $register($visit);
    check(!row($next), 'The next account made in the same browser was not invited');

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

    // All the way: the friends finish the lesson and the quiz.
    $main = course();
    foreach (['by email' => $new, 'with Google' => $google, 'by email with Microsoft' => $microsoft, 'without a proven address' => $instant] as $how => $friend) {
        $friend = $DB->get_record('user', ['id' => $friend->id]);
        $DB->set_field('user', 'policyagreed', 1, ['id' => $friend->id]);
        $gen->enrol_user($friend->id, $main[0]->id, 'student');
        open_lesson($friend, $main[0], $main[1]);
        take_quiz($friend, $main[2], 'True');
        check(state($friend) === ($friend->id === $instant->id ? 'pending' : 'qualified'), "A friend who signed up $how " . ($friend->id === $instant->id ? 'stays pending' : 'qualifies'));
    }
    check(embers($inviter) === 40, 'Three friends give the inviter 40 Embers');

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
