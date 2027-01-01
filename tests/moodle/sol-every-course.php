<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// Checks, in a real, disposable copy of Moodle, that a hidden course nobody chose gets all of Sol: handed-in work is checked,
// a student can ask for a person, and a forum post is held. It makes courses and accounts and changes settings, so never run it on the live site.
// Run with: php tests/moodle/sol-every-course.php /path/to/moodle --disposable
if (PHP_SAPI !== 'cli' || ($argv[2] ?? '') !== '--disposable') {
    fwrite(STDERR, "Usage: php sol-every-course.php /path/to/moodle --disposable\n");
    exit(1);
}
define('CLI_SCRIPT', true);
require($argv[1] . '/config.php');
require_once($CFG->dirroot . '/course/lib.php');
require_once($CFG->libdir . '/testing/generator/lib.php');
require_once($CFG->dirroot . '/mod/assign/locallib.php');
require_once($CFG->dirroot . '/mod/forum/lib.php');

use local_ignite_sol\{access, client, work};

$failures = [];
$checks = 0;
function check(string $what, bool $passed): void {
    global $failures, $checks;
    $checks++;
    if (!$passed) {
        $failures[] = $what;
    }
}
$verdict = 'revise';
client::$transport = static function (string $url, string $body, bool $post) use (&$verdict): array {
    $grade = json_decode(json_decode($body, true)['payload'], true)['mode'] === 'grade';
    return [200, json_encode(['status' => 'ok', 'answer' => '', 'concern' => 'none', 'verdict' => $grade ? $verdict : 'approve', 'model' => 'm',
        'usage' => [], 'signs' => [], 'feedback' => $grade ? ['strength' => 'Clear list.', 'improve' => 'Add rent.', 'question' => 'Why?'] : null])];
};
$run = uniqid();
$make = new testing_data_generator();
$admin = get_admin();
\core\session\manager::set_user($admin);
$chosen = $make->create_course(['shortname' => 'c' . $run]);
$new = $make->create_course(['shortname' => 'n' . $run, 'fullname' => 'New course ' . $run, 'visible' => 0]);
$lead = $make->create_user(['username' => 'lead' . $run]);
$student = $make->create_user(['username' => 's' . $run]);
$make->enrol_user($student->id, $new->id, 'student');
$module = $make->create_module('assign', ['course' => $new->id, 'name' => 'First task', 'grade' => 100, 'assignsubmission_onlinetext_enabled' => 1,
    'assignfeedback_comments_enabled' => 1, 'submissiondrafts' => 0]);
$forum = $make->create_module('forum', ['course' => $new->id, 'name' => 'Talk', 'type' => 'general']);
$set = static function (array $values): void {
    array_walk($values, static fn($value, $name) => set_config($name, $value, 'local_ignite_sol'));
    (new ReflectionProperty(access::class, 'missing'))->setValue(null, []);
};
set_config('forum_enabletimedposts', 1);
$set(['enabled' => 1, 'grading' => 1, 'moderation' => 1, 'everyone' => 1, 'courses' => $chosen->id, 'allcourses' => 0, 'secret' => str_repeat('t', 40),
    'backendurl' => 'https://sol.invalid/api/mentor', 'safeguardinglead' => $lead->username, 'helpconfirmed' => 1, 'monthlybudget' => 0, 'graderaccount' => '']);
check('a course that is not chosen is left out while the box is not ticked', !work::enabled('grading', $new->id) && work::enabled('grading', $chosen->id));
$set(['allcourses' => 1]);
check('with the box ticked it is in, and the front page is not', work::enabled('grading', $new->id) && work::enabled('moderation', $new->id)
    && !work::enabled('grading', (int)SITEID));

$cm = get_coursemodule_from_id('assign', $module->cmid, 0, false, MUST_EXIST);
$context = context_module::instance($cm->id);
$handin = static function (string $words) use ($student, $context, $cm, $new, $admin): \stdClass {
    global $DB;
    \core\session\manager::set_user($DB->get_record('user', ['id' => $student->id]));
    $assign = new assign($context, $cm, $new);
    $notices = [];
    $assign->save_submission((object)['userid' => $student->id, 'onlinetext_editor' => ['text' => $words, 'format' => FORMAT_HTML, 'itemid' => 0]], $notices);
    \core\session\manager::set_user($admin);
    $submission = $assign->get_user_submission($student->id, false);
    return $DB->get_record('local_ignite_sol_work', ['kind' => 'assign', 'itemid' => $submission->id]) ?: new stdClass();
};
$reload = static fn(\stdClass $work): \stdClass => $DB->get_record('local_ignite_sol_work', ['id' => $work->id]);
$feedback = static fn(): string => (string)$DB->get_field_sql('SELECT c.commenttext FROM {assignfeedback_comments} c JOIN {assign_grades} g ON g.id = c.grade
    WHERE g.assignment = ? AND g.userid = ?', [$module->id, $student->id]);
// sol-memory.php leaves rows for work that was never handed in. Their numbers would clash with the work handed in here.
$DB->delete_records_select('local_ignite_sol_work', "kind = 'assign' AND itemid NOT IN (SELECT id FROM {assign_submission})");
$work = $handin('<p>My budget has food and travel in it.</p>');
check('handed-in work is queued', ($work->state ?? '') === 'queued');
work::run((int)$work->id);
$work = $reload($work);
check('and checked', $work->state === 'done' && $work->verdict === 'revise' && str_contains($feedback(), 'Add rent.'));
check('the feedback has the button to ask for a person', str_contains($feedback(), '/local/ignite_sol/person.php?id=' . $cm->id)
    && str_contains($feedback(), 'Want a Real Person to Grade This?') && work::askable($work));
check('asking puts it with staff', work::ask($work) && $reload($work)->state === 'review' && $reload($work)->note === work::ASKED);
$work = $handin('<p>My budget has food, travel and rent in it.</p>');
check('what they hand in next goes to a person too', $work->state === 'review' && $work->note === work::ASKED);
$assign = new assign($context, $cm, $new);
$grade = $assign->get_user_grade($student->id, true);
$grade->grade = 90;
$grade->grader = $admin->id;
$assign->update_grade($grade);
\mod_assign\event\submission_graded::create_from_grade($assign, $grade)->trigger();
check('a person grading it takes it off the list', $reload($work)->state === 'done' && (int)$reload($work)->decidedby === (int)$admin->id);

\core\session\manager::set_user($DB->get_record('user', ['id' => $student->id]));
$discussion = $make->get_plugin_generator('mod_forum')->create_discussion(['course' => $new->id, 'forum' => $forum->id, 'userid' => $student->id, 'message' => 'Hello all']);
\mod_forum\event\discussion_created::create(['context' => context_module::instance($forum->cmid), 'objectid' => $discussion->id,
    'other' => ['forumid' => $forum->id]])->trigger();
$post = $DB->get_record('local_ignite_sol_work', ['kind' => 'forum', 'itemid' => $discussion->firstpost]);
$start = static fn(): int => (int)$DB->get_field('forum_discussions', 'timestart', ['id' => $discussion->id]);
check('a forum post is held until Sol has read it', $post && $post->state === 'queued' && $start() === \local_ignite_sol\moderation::HOLD);
\core\session\manager::set_user($admin);
if ($post) {
    work::run((int)$post->id);
}
check('and shown when it is fine', $start() === 0);

if ($failures) {
    echo 'FAILED ' . count($failures) . " of $checks checks:\n - " . implode("\n - ", $failures) . "\n";
    exit(1);
}
echo "ok: $checks checks\n";
