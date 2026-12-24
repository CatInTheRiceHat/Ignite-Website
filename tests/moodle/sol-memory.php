<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Checks Sol's memory (past chats and progress) and the safety notice against a real, disposable copy of Moodle.
// It makes courses and accounts and changes settings, so never run it on the live site.
// Run with: php tests/moodle/sol-memory.php /path/to/moodle --disposable
if (PHP_SAPI !== 'cli' || ($argv[2] ?? '') !== '--disposable') {
    fwrite(STDERR, "Usage: php sol-memory.php /path/to/moodle --disposable\n");
    exit(1);
}
define('CLI_SCRIPT', true);
require($argv[1] . '/config.php');
require_once($CFG->dirroot . '/course/lib.php');
require_once($CFG->libdir . '/testing/generator/lib.php');
require_once($CFG->libdir . '/gradelib.php');
require_once($CFG->libdir . '/completionlib.php');

use local_ignite_sol\{access, chat, client, memory, past, progress};

$failures = [];
$checks = 0;
function check(string $what, bool $passed): void {
    global $failures, $checks;
    $checks++;
    if (!$passed) {
        $failures[] = $what;
    }
}
$set = static fn(array $values) => array_walk($values, static fn($value, $name) => set_config($name, $value, 'local_ignite_sol'));
$sent = [];
$concern = 'none';
client::$transport = static function (string $url, string $body, bool $post) use (&$sent, &$concern): array {
    $sent[] = json_decode(json_decode($body, true)['payload'], true);
    return [200, json_encode(['status' => 'ok', 'answer' => 'Answer ' . count($sent), 'concern' => $concern, 'verdict' => '', 'model' => 'm', 'usage' => []])];
};
$run = uniqid();
$make = new testing_data_generator();
\core\session\manager::set_user(get_admin());
set_config('enablecompletion', 1);
$course = $make->create_course(['shortname' => 'a' . $run, 'fullname' => 'Money & You ' . $run, 'enablecompletion' => 1, 'numsections' => 2, 'showgrades' => 1]);
$other = $make->create_course(['shortname' => 'b' . $run, 'enablecompletion' => 1]);
$track = ['completion' => COMPLETION_TRACKING_MANUAL];
$page = $make->create_module('page', ['course' => $course->id, 'section' => 1, 'name' => 'Needs & wants', 'content' => '<p>Rent is a need.</p>'] + $track);
$sheet = $make->create_module('page', ['course' => $course->id, 'section' => 1, 'name' => 'Budget sheet'] + $track);
$hidden = $make->create_module('page', ['course' => $course->id, 'section' => 1, 'name' => 'Secret staff page', 'visible' => 0] + $track);
$later = $make->create_module('page', ['course' => $course->id, 'section' => 2, 'name' => 'Saving'] + $track);
$assign = $make->create_module('assign', ['course' => $course->id, 'section' => 2, 'name' => 'Budget project'] + $track);
$quizzes = [];
foreach (['Budget quiz', 'Hidden quiz'] as $name) {
    $quizzes[] = $make->create_module('quiz', ['course' => $course->id, 'section' => 1, 'name' => $name, 'grade' => 10, 'sumgrades' => 10]);
}
$student = $make->create_user(['username' => 'z' . $run, 'firstname' => 'Zubaydah', 'lastname' => 'Quillfeather', 'email' => "z$run@example.test"]);
$friend = $make->create_user(['username' => 'friend' . $run]);
$lead = $make->create_user(['username' => 'lead' . $run]);
foreach ([$student, $friend] as $user) {
    $make->enrol_user($user->id, $course->id, 'student');
    $make->enrol_user($user->id, $other->id, 'student');
}
$set(['enabled' => 1, 'grading' => 0, 'moderation' => 0, 'allcourses' => 1, 'everyone' => 1, 'courses' => $course->id, 'secret' => str_repeat('t', 40),
    'backendurl' => 'https://sol.invalid/api/mentor', 'safeguardinglead' => $lead->username, 'helpconfirmed' => 1, 'monthlybudget' => 0, 'dailylimit' => 0,
    'pastchats' => 0, 'progress' => 0]);
foreach ($quizzes as $index => $quiz) {
    $attempt = ['userid' => $student->id, 'rawgrade' => 6.5];
    grade_update('mod/quiz', $course->id, 'mod', 'quiz', $quiz->id, 0, [$student->id => (object)$attempt]);
    $item = grade_item::fetch(['courseid' => $course->id, 'itemmodule' => 'quiz', 'iteminstance' => $quiz->id]);
    $index ? $item->set_hidden(1) : $DB->set_field('grade_items', 'gradepass', 7, ['id' => $item->id]);
}
grade_update('mod/quiz', $course->id, 'mod', 'quiz', $quizzes[0]->id, 0, [$friend->id => (object)['userid' => $friend->id, 'rawgrade' => 9.9]]);
grade_regrade_final_grades($course->id);
$DB->insert_record('local_ignite_sol_work', (object)['kind' => 'assign', 'itemid' => $assign->id, 'userid' => $student->id, 'courseid' => $course->id,
    'cmid' => $assign->cmid, 'state' => 'done', 'verdict' => 'revise', 'note' => '', 'feedback' => "Clear list.\n\nAdd rent.\n\nWhy?", 'concern' => 'none',
    'attempts' => 1, 'checks' => 1, 'decidedby' => 0, 'inputtokens' => 0, 'outputtokens' => 0, 'costmicros' => 0, 'timecreated' => time(), 'timemodified' => time()]);
$student = $DB->get_record('user', ['id' => $student->id]);
\core\session\manager::set_user($student);
(new completion_info($course))->update_state(get_coursemodule_from_id('page', $page->cmid), COMPLETION_COMPLETE, $student->id);

// The external functions, with their parameters and results checked by Moodle. The command line has no session cookie, so
// they are called by class, which db/services.php must name.
$context = context_module::instance($page->cmid);
$call = static function (string $method, array $args) {
    $class = \core_external\external_api::external_function_info($method)->classname;
    return $class::clean_returnvalue($class::execute_returns(), $class::execute(...$args));
};
$ask = static fn(string $words, int $thread = 0, ?context $where = null, string $mode = 'ask') => $call('local_ignite_sol_ask', ['contextid' => ($where ?? $context)->id,
    'mode' => $mode, 'message' => $words, 'selection' => $mode === 'explain' ? 'Rent' : '', 'draft' => '', 'hintlevel' => 1, 'language' => '', 'thread' => $thread]);

// Switched off, as it ships.
check('the old notice is enough while progress is off', $call('local_ignite_sol_acknowledge', ['contextid' => $context->id]) === true && access::acknowledged());
$first = $ask('What is a need?')['thread'];
check('no progress is sent while it is off', $sent[0]['progress'] === '');
check('past chats are closed while they are off', $call('local_ignite_sol_chats', ['contextid' => $context->id]) === []);

// Progress.
$set(['progress' => 1]);
check('students must read the new notice', $ask('hi')['status'] === 'needsack' && count($sent) === 1);
check('a page that showed the old notice cannot agree to the new one',
    $call('local_ignite_sol_acknowledge', ['contextid' => $context->id, 'version' => 1]) === false && !access::acknowledged());
check('the new notice is recorded', $call('local_ignite_sol_acknowledge', ['contextid' => $context->id, 'version' => 2]) === true && access::acknowledged());
$ask('How am I doing?', $first);
$words = end($sent)['progress'];
echo "--- what Sol is sent ---\n$words\n---\n";
check('finished and unfinished work is counted', str_contains($words, 'Finished 1 of the 4 activities'));
check('what is left in the open week is named', str_contains($words, 'Not finished yet: Budget sheet.'));
check('a quiz score is a percentage with its pass mark', str_contains($words, 'Budget quiz: 65% (pass mark 70%)'));
check('a hidden mark and a hidden activity stay hidden', !str_contains($words, 'Hidden quiz') && !str_contains($words, 'Secret staff page'));
check('Sol\'s own feedback is there', str_contains($words, 'Budget project (needed changes): Clear list. Add rent. Why?'));
check('another student\'s score is not', !str_contains($words, '99'));
check('nothing that names the student is sent', !preg_match('/Zubaydah|Quillfeather|example\.test|"userid"|' . $student->username . '/', json_encode($sent)));
$ask('', 0, null, 'explain');
check('explaining words does not send progress', !isset(end($sent)['progress']));
$DB->set_field('course', 'showgrades', 0, ['id' => $course->id]);
rebuild_course_cache($course->id);
$COURSE = get_site(); // A new page load reads the course again.
check('a course that hides marks from students hides them from Sol', !str_contains(progress::describe($course->id, $student->id), 'Quiz scores'));
check('a course with no progress is no trouble', is_string(progress::describe($other->id, $student->id)));

// Past chats.
$set(['pastchats' => 1]);
$ask('A chat elsewhere', 0, context_course::instance($other->id));
$concern = 'urgent';
$sink = $DB->count_records('notifications', ['useridto' => $lead->id]);
$worry = $ask('My uncle <hurts> me')['thread'];
$concern = 'none';
$notice = $DB->get_records('notifications', ['useridto' => $lead->id], 'id DESC', '*', 0, 1);
$notice = reset($notice);
check('the lead is told who wrote and what they wrote', $DB->count_records('notifications', ['useridto' => $lead->id]) === $sink + 1
    && str_contains($notice->fullmessage, 'Zubaydah Quillfeather') && str_contains($notice->fullmessage, 'My uncle <hurts> me')
    && str_contains($notice->fullmessage, '/local/ignite_sol/logs.php?thread=' . $worry)
    && str_contains($notice->fullmessagehtml, 'My uncle &lt;hurts&gt; me'));
$ask('Never mind', $worry);
$list = $call('local_ignite_sol_chats', ['contextid' => $context->id]);
check('this course\'s chats are listed, newest first', array_column($list, 'mode') === ['explain', 'ask'] && $list[1]['thread'] === $first
    && $list[1]['text'] === 'What is a need?' && $list[1]['where'] === 'Needs & wants');
check('a chat with a worry is not listed and cannot be opened', !in_array($worry, array_column($list, 'thread'), true)
    && $call('local_ignite_sol_open_chat', ['contextid' => $context->id, 'thread' => $worry]) === []);
$opened = $call('local_ignite_sol_open_chat', ['contextid' => $context->id, 'thread' => $first]);
check('a chat opens in order', array_column($opened, 'text') === ['What is a need?', 'How am I doing?'] && $opened[0]['answer'] === 'Answer 1');
check('it carries on with what was said', $ask('And a want?', $first)['thread'] === $first && count(end($sent)['history']) === 4);

// The student's own switch.
$sheetnow = context_module::instance($sheet->cmid);
$saved = $DB->count_records('local_ignite_sol_msg', ['userid' => $student->id]);
$alerts = $DB->count_records('notifications', ['useridto' => $lead->id]);
check('memory starts on', memory::offered() && memory::on($student->id));
check('a student can turn it off', $call('local_ignite_sol_memory', ['contextid' => $context->id, 'on' => false]) === false
    && !memory::on($DB->get_record('user', ['id' => $student->id])->id) && memory::on($friend->id));
check('then the server lists and opens no past chat', $call('local_ignite_sol_chats', ['contextid' => $context->id]) === []
    && $call('local_ignite_sol_open_chat', ['contextid' => $context->id, 'thread' => $first]) === []);
$reply = $ask('What is a want?', 0, $sheetnow);
check('and Sol still answers, without progress', $reply['status'] === 'ok' && end($sent)['progress'] === '' && end($sent)['history'] === []);
check('the chat that is open carries on', $ask('Why?', $reply['thread'], $sheetnow)['thread'] === $reply['thread'] && count(end($sent)['history']) === 2);
$concern = 'urgent';
$ask('Someone hurt me', 0, $sheetnow);
$concern = 'none';
check('chats are still saved for staff', $DB->count_records('local_ignite_sol_msg', ['userid' => $student->id]) === $saved + 3);
check('and an urgent worry still alerts the lead', $DB->count_records('notifications', ['useridto' => $lead->id]) === $alerts + 1);
check('no notice is asked for again', access::acknowledged());
check('turning it on brings everything back', $call('local_ignite_sol_memory', ['contextid' => $context->id, 'on' => true]) === true
    && in_array($first, array_column($call('local_ignite_sol_chats', ['contextid' => $context->id]), 'thread'), true)
    && $ask('And me?', 0, $sheetnow)['status'] === 'ok' && str_contains(end($sent)['progress'], 'Finished 1 of the 4 activities'));
$DB->delete_records('local_ignite_sol_msg', ['id' => $first]);
check('it still carries on when its first message has expired', $ask('More', $first)['thread'] === $first);
\core\session\manager::set_user($DB->get_record('user', ['id' => $friend->id]));
$call('local_ignite_sol_acknowledge', ['contextid' => $context->id, 'version' => 2]);
check('another student sees none of it', $call('local_ignite_sol_chats', ['contextid' => $context->id]) === []
    && $call('local_ignite_sol_open_chat', ['contextid' => $context->id, 'thread' => $first]) === []);
check('and cannot carry on with it', $ask('hello', $first)['thread'] !== $first && end($sent)['history'] === []);

if ($failures) {
    echo 'FAILED ' . count($failures) . " of $checks checks:\n - " . implode("\n - ", $failures) . "\n";
    exit(1);
}
echo "ok: $checks checks\n";
