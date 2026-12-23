<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Checks Sol's weekly summary email against a real, disposable copy of Moodle.
// It makes courses and accounts and changes settings, so never run it on the live site.
// Run with: php tests/moodle/sol-weekly.php /path/to/moodle --disposable
if (PHP_SAPI !== 'cli' || ($argv[2] ?? '') !== '--disposable') {
    fwrite(STDERR, "Usage: php sol-weekly.php /path/to/moodle --disposable\n");
    exit(1);
}
define('CLI_SCRIPT', true);
require($argv[1] . '/config.php');
require_once($CFG->dirroot . '/course/lib.php');
require_once($CFG->libdir . '/testing/generator/lib.php');
require_once($CFG->libdir . '/gradelib.php');
require_once($CFG->libdir . '/completionlib.php');

use local_ignite_sol\{client, weekly};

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
$status = 200;
client::$transport = static function (string $url, string $body, bool $post) use (&$sent, &$status): array {
    $sent[] = json_decode(json_decode($body, true)['payload'], true);
    return [$status, json_encode(['status' => 'ok', 'answer' => "What a need is\nHow to submit\n\nSay where to submit <the> sheet.", 'concern' => 'none',
        'verdict' => '', 'model' => 'm', 'usage' => []])];
};
$DB->delete_records('local_ignite_sol_msg');
$run = uniqid();
$make = new testing_data_generator();
\core\session\manager::set_user(get_admin());
$course = $make->create_course(['shortname' => 'w' . $run, 'fullname' => 'Money & You ' . $run]);
$page = $make->create_module('page', ['course' => $course->id, 'name' => 'Needs & wants']);
$sheet = $make->create_module('page', ['course' => $course->id, 'name' => 'Budget sheet']);
$lead = $make->create_user(['username' => 'wlead' . $run, 'email' => "wlead$run@example.test"]);
$students = [];
foreach (['Zubaydah', 'Quillfeather', 'Marigolden'] as $name) {
    $students[] = $make->create_user(['firstname' => $name, 'lastname' => 'Test' . $name]);
}
$now = time();
$row = static function (int $userid, string $words, array $with = []) use ($DB, $course, $page, $now): int {
    $id = $DB->insert_record('local_ignite_sol_msg', (object)($with + ['userid' => $userid, 'courseid' => $course->id, 'cmid' => $page->cmid, 'thread' => 0,
        'mode' => 'ask', 'question' => $words, 'selection' => null, 'answer' => 'A', 'concern' => 'none', 'status' => 'ok', 'timecreated' => $now - DAYSECS]));
    if (empty($with['thread'])) {
        $DB->set_field('local_ignite_sol_msg', 'thread', $id, ['id' => $id]);
    }
    return $id;
};
$set(['enabled' => 1, 'safeguardinglead' => $lead->username, 'monthlybudget' => 0, 'weekly' => 0, 'secret' => str_repeat('t', 40),
    'backendurl' => 'https://sol.invalid/api/mentor']);
$notices = static fn(): array => array_values($DB->get_records('notifications', ['useridto' => $lead->id, 'eventtype' => 'weekly'], 'id DESC'));

[$a, $b, $c] = array_map(static fn($student): int => (int)$student->id, $students);
$row($a, 'What is a need?');
check('nothing is sent while it is off', weekly::send() === false && !$notices());
$set(['weekly' => 1]);
$DB->delete_records('local_ignite_sol_msg');
$row($a, 'Last month', ['timecreated' => $now - 8 * DAYSECS]);
$row((int)get_admin()->id, 'Admin trying it');
$row($a, 'It failed', ['status' => 'error']);
check('a week with no students sends nothing', weekly::send() === false && !$notices() && !$sent);

$row($a, 'What is a need?');
check('a quiet week is counted without asking Sol for topics', weekly::send() === true && !$sent && count($notices()) === 1
    && str_contains($notices()[0]->fullmessage, 'Students who used Sol: 1') && !str_contains($notices()[0]->fullmessage, 'Asked most'));

$row($b, "Is rent\na need?");
$row($c, 'How do I hand in the sheet?', ['cmid' => $sheet->cmid]);
$row($c, '', ['mode' => 'explain', 'selection' => 'Opportunity cost']);
$row($a, 'My whole essay', ['mode' => 'draft']);
$row($a, 'Quiz me! Ask me 3 new practice questions, one at a time. Start with what I need to practice most.');
foreach ([$a, $b, $b] as $userid) {
    $row($userid, '', ['mode' => 'stuck', 'cmid' => $sheet->cmid]);
}
$row($c, 'stuck here', ['mode' => 'stuck']);
$row($c, 'gone', ['mode' => 'stuck', 'cmid' => 99999999]);
$worry = $row($b, 'My uncle hurts me', ['concern' => 'urgent']);
$row($b, 'Never mind that', ['thread' => $worry]);
check('the summary goes to the lead', weekly::send() === true && count($notices()) === 2);
$words = $notices()[0]->fullmessage;
echo "--- the email ---\n$words\n---\n";
check('it counts students and questions', str_contains($words, 'Students who used Sol: 3') && str_contains($words, 'Questions they asked: 11'));
check('the lesson where most students got stuck comes first, by its name', str_contains($words, "stuck:\n- Money & You $run: Budget sheet (students: 2)\n- Money & You $run: Needs & wants (students: 1)")
    && substr_count($words, '(students:') === 2);
check('it has the topics and one thing to fix', str_contains($words, "- What a need is\n- How to submit") && str_contains($words, "fix:\nSay where to submit <the> sheet."));
check('Sol\'s words are escaped in the HTML copy', str_contains($notices()[0]->fullmessagehtml, '&lt;the&gt;')
    && str_contains($notices()[0]->fullmessagehtml, '/logs.php">'));
check('a worrying chat is only counted', str_contains($words, 'upset or in danger: 1') && !str_contains($words, 'uncle'));
$work = end($sent)['work'];
echo "--- what Sol is sent ---\n$work---\n";
check('Sol is sent questions with their lesson, one to a line', count($sent) === 1 && end($sent)['mode'] === 'weekly'
    && str_contains($work, "[Money & You $run: Needs & wants] Is rent a need?\n") && str_contains($work, 'Opportunity cost'));
check('it is not sent worries, drafts, button presses or who asked', !preg_match('/uncle|Never mind|essay|Quiz me|Zubaydah|Quillfeather|Marigolden|userid/', json_encode($sent)));
$status = 400;
check('when the website cannot sort them the email still goes', weekly::send() === true && str_contains($notices()[0]->fullmessage, 'could not sort')
    && str_contains($notices()[0]->fullmessage, 'Budget sheet'));
$status = 200;
for ($i = 0; $i < 400; $i++) {
    $row($a, "Question $i " . str_repeat('x', 400));
}
weekly::send();
check('one busy student does not crowd out the others', substr_count(end($sent)['work'], 'Question ') === 15 && str_contains(end($sent)['work'], 'Is rent a need?'));

$task = \core\task\manager::get_scheduled_task('\local_ignite_sol\task\weekly_summary');
check('Moodle runs it on Mondays', $task && $task->get_day_of_week() === '1' && $task->get_hour() === '14' && date('N', $task->get_next_scheduled_time()) === '1');
$before = count($notices());
$task->execute();
check('the scheduled task sends it', count($notices()) === $before + 1);
check('email is on for it by default', str_contains((string)get_config('message', 'message_provider_local_ignite_sol_weekly_enabled'), 'email'));
$set(['weekly' => 0]);

if ($failures) {
    echo 'FAILED ' . count($failures) . " of $checks checks:\n - " . implode("\n - ", $failures) . "\n";
    exit(1);
}
echo "ok: $checks checks\n";
