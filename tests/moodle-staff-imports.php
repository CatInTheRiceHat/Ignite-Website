<?php
// Integration checks against a PRIVATE copy of Moodle, never the production database.
if (PHP_SAPI !== 'cli' || $argc !== 2) {
    exit("Usage: php moodle-staff-imports.php PRIVATE_MOODLE_ROOT\n");
}
define('CLI_SCRIPT', true);
require $argv[1] . '/config.php';
if (!str_contains($CFG->dbname, '_staffimports_test_') || empty($CFG->noemailever)) {
    throw new RuntimeException('Tests require a private staffimports test database with email disabled.');
}
require_once($CFG->libdir . '/csvlib.class.php');
require_once($CFG->dirroot . '/admin/tool/uploaduser/locallib.php');
require_once($CFG->dirroot . '/user/lib.php');
require_once($CFG->dirroot . '/local/ignite_staffimports/lib.php');

use local_ignite_staffimports\import_defaults;
use local_ignite_staffimports\signup_merge;

function check_import(bool $condition, string $message): void {
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function csv_upload(array $columns, array $rows, int $operation = UU_USER_ADDNEW, bool $finish = true): array {
    global $SCRIPT, $DB;
    $SCRIPT = '/admin/tool/uploaduser/index.php';
    $stream = fopen('php://temp', 'w+');
    fputcsv($stream, $columns, escape: '');
    foreach ($rows as $row) {
        fputcsv($stream, $row, escape: '');
    }
    rewind($stream);
    $content = stream_get_contents($stream);
    fclose($stream);
    $iid = csv_import_reader::get_new_iid('uploaduser');
    $reader = new csv_import_reader($iid, 'uploaduser');
    $reader->load_csv_content($content, 'UTF-8', 'comma');
    check_import($reader->get_error() === null, 'CSV reader rejected test data');
    $_POST['iid'] = $iid;
    $process = new \tool_uploaduser\process($reader);
    $process->get_file_columns();
    $process->set_form_data((object)[
        'uutype' => $operation, 'uuupdatetype' => UU_UPDATE_FILEOVERRIDE,
        'uupasswordnew' => 0, 'uuforcepasswordchange' => 0, 'uustandardusernames' => 1,
        'uubulk' => 0, 'uuallowsuspends' => 1, 'uunoemailduplicates' => 1,
        'auth' => 'manual', 'lang' => 'en', 'timezone' => '99',
    ]);
    ob_start();
    try {
        $process->process();
    } finally {
        ob_end_clean();
    }
    if ($finish) {
        import_defaults::finish_import();
    }
    $users = [];
    foreach ($rows as $row) {
        $username = core_user::clean_field($row[0], 'username');
        $users[$username] = $DB->get_record('user', ['username' => $username], '*', MUST_EXIST);
    }
    return $users;
}

function has_developer(int $userid): bool {
    global $DB;
    $roleid = (int)$DB->get_field('role', 'id', ['shortname' => 'ignite_course_developer']);
    return user_has_role_assignment($userid, $roleid, context_system::instance()->id);
}

\core\session\manager::set_user(get_admin());
$PAGE->set_context(context_system::instance());
set_config('enabled', 1, 'local_ignite_staffimports');
$tag = 'ignitecheck_' . bin2hex(random_bytes(4));
$courses = $DB->get_records_select('course', 'id <> ?', [$SITE->id], 'id', '*', 0, 1);
$course = reset($courses);
check_import((bool)$course, 'A test course is required');
$password = 'TestOnly!4829aZ';
$columns = ['username', 'firstname', 'lastname', 'email', 'password', 'sysrole1', 'course1', 'role1'];
$row = static fn(string $suffix, string $role = '', string $courseid = '', string $courserole = '') => [
    $tag . $suffix, 'Test', 'Import', $tag . $suffix . '@example.invalid', $password,
    $role, $courseid, $courserole,
];
$rows = [
    $row('_default'),
    $row('_manager', 'manager'),
    $row('_student', '', $course->shortname, 'student'),
    $row('_mentor', '', $course->shortname, 'ignite_asynchronous_mentor'),
    $row('_developer', 'ignite_course_developer'),
    $row('_removal', '-ignite_course_developer'),
    $row('_invalid', 'not_a_real_role'),
    $row('_learner', '', $course->shortname),
];
$users = csv_upload($columns, $rows);
check_import(has_developer((int)$users[$tag . '_default']->id), 'Role-free staff CSV row did not get Course Developer');
check_import(has_developer((int)$users[$tag . '_developer']->id), 'Explicit developer role was lost');
foreach (['_manager', '_student', '_mentor', '_removal', '_invalid', '_learner'] as $suffix) {
    check_import(!has_developer((int)$users[$tag . $suffix]->id), 'Explicit CSV intent was overridden: ' . $suffix);
}
$developerid = (int)$DB->get_field('role', 'id', ['shortname' => 'ignite_course_developer']);
check_import($DB->count_records('role_assignments', ['roleid' => $developerid,
    'userid' => $users[$tag . '_developer']->id]) === 1, 'Explicit role duplicated');

// A CSV with only standard account fields also gets the default; no special headers are needed.
$plain = array_slice($row('_plain'), 0, 5);
$plainusers = csv_upload(array_slice($columns, 0, 5), [$plain]);
$plainuserid = (int)$plainusers[$tag . '_plain']->id;
check_import(has_developer($plainuserid), 'CSV without role headers did not get the default');

$normalized = csv_upload(array_slice($columns, 0, 5), [array_slice($row('_Case(Name)'), 0, 5)]);
check_import(has_developer((int)$normalized[$tag . '_casename']->id), 'Normalized username did not get the default');

// Updating an existing student without repeating their role must not promote them.
$studentupdate = csv_upload(array_slice($columns, 0, 5), [array_slice($row('_student'), 0, 5)], UU_USER_ADD_UPDATE);
check_import(!has_developer((int)$studentupdate[$tag . '_student']->id), 'Updating an existing student granted developer');

// Disabled automation must be respected.
set_config('enabled', 0, 'local_ignite_staffimports');
$disabled = csv_upload(array_slice($columns, 0, 5), [array_slice($row('_disabled'), 0, 5)]);
check_import(!has_developer((int)$disabled[$tag . '_disabled']->id), 'Disabled automation still assigned a role');
set_config('enabled', 1, 'local_ignite_staffimports');

// A stale role-edit form must not turn this default into site-wide editing access.
$DB->set_field('role', 'archetype', 'editingteacher', ['id' => $developerid]);
try {
    $unsafe = csv_upload(array_slice($columns, 0, 5), [array_slice($row('_unsafe'), 0, 5)]);
    check_import(!has_developer((int)$unsafe[$tag . '_unsafe']->id), 'Unsafe role definition was assigned automatically');
} finally {
    $DB->set_field('role', 'archetype', 'coursecreator', ['id' => $developerid]);
}

// Public self-registration and manually adding a learner must never create a staff member.
foreach (['/login/signup.php' => '_public', '/user/editadvanced.php' => '_manual'] as $path => $suffix) {
    $SCRIPT = $path;
    $id = user_create_user((object)[
        'username' => $tag . $suffix, 'firstname' => 'Test', 'lastname' => 'Learner',
        'email' => $tag . $suffix . '@example.invalid', 'auth' => 'email',
        'confirmed' => 0, 'password' => AUTH_PASSWORD_NOT_CACHED,
        'mnethostid' => $CFG->mnet_localhost_id,
    ], false, true);
    import_defaults::finish_import();
    check_import(!has_developer($id), 'Account created outside staff uploads gained developer access');
}

// An unprivileged uploader cannot turn the fallback into a privilege escalation.
$student = $users[$tag . '_student'];
$actor = $USER;
\core\session\manager::set_user($student);
$SCRIPT = '/admin/tool/uploaduser/index.php';
$event = \core\event\user_created::create_from_userid($disabled[$tag . '_disabled']->id);
import_defaults::observe($event);
import_defaults::finish_import();
check_import(!has_developer((int)$disabled[$tag . '_disabled']->id), 'Unprivileged uploader could assign developer');
\core\session\manager::set_user($actor);

// Staff defaults must retain the existing create-own-course security model.
// These checks model the developer's next request, after the uploader request has finished.
accesslib_clear_all_caches(true);
$context = context_course::instance($course->id);
$newdeveloper = $plainuserid;
check_import(has_capability('moodle/course:create', context_system::instance(), $newdeveloper, false),
    'Default developer cannot create a course');
check_import(!has_capability('moodle/course:update', $context, $newdeveloper, false),
    'Default developer can edit an unrelated course');
check_import(!has_capability('moodle/site:config', context_system::instance(), $newdeveloper, false),
    'Default developer gained site administration');
check_import((int)$CFG->creatornewroleid === 3, 'Automatic local Teacher default changed');

// A repeat sign-up is connected to the one never-used staff-made account with that name.
$premade = static function (string $suffix, string $first, array $extra = []) use ($tag): stdClass {
    global $DB, $CFG;
    $id = user_create_user((object)($extra + [
        'username' => $tag . $suffix, 'firstname' => $first, 'lastname' => 'Merge' . $tag,
        'email' => $tag . $suffix . '@example.invalid', 'auth' => 'manual', 'confirmed' => 1,
        'password' => 'Premade!7391xQ', 'mnethostid' => $CFG->mnet_localhost_id,
    ]), true, false);
    set_user_preference('create_password', 1, $id);
    return $DB->get_record('user', ['id' => $id], '*', MUST_EXIST);
};
$signup = static fn(string $first, string $email): stdClass => (object)[
    'username' => 'signup' . bin2hex(random_bytes(3)), 'firstname' => $first, 'lastname' => 'merge' . strtoupper($tag),
    'email' => $email, 'password' => 'Chosen!5560bK',
];
$unchanged = static function (stdClass $before, string $message): void {
    global $DB;
    $after = $DB->get_record('user', ['id' => $before->id], '*', MUST_EXIST);
    check_import($after->email === $before->email && $after->password === $before->password, $message);
};
set_config('mergesignups', 1, 'local_ignite_staffimports');
$actor = $USER;
\core\session\manager::init_empty_session();
$mergeaccounts = $DB->count_records('user');

$target = $premade('_mergeok', 'Okay');
$merged = signup_merge::merge($signup('  OKAY ', $tag . '_new@example.invalid'));
check_import($merged && (int)$merged->id === (int)$target->id, 'Repeat sign-up was not connected to the unused account');
$after = $DB->get_record('user', ['id' => $target->id], '*', MUST_EXIST);
check_import($after->email === $tag . '_new@example.invalid' && $after->username === $target->username,
    'Connected account did not take the sign-up email, or lost its username');
check_import(validate_internal_user_password($after, 'Chosen!5560bK') &&
    !validate_internal_user_password($after, 'Premade!7391xQ'), 'Connected account did not take the sign-up password');
check_import(!$DB->record_exists('user_preferences', ['userid' => $target->id, 'name' => 'create_password']),
    'Pending generated password would overwrite the chosen one');
check_import($DB->count_records('user') === $mergeaccounts + 1, 'Connecting a sign-up created another account');
$notice = $DB->get_records('notifications', ['component' => 'local_ignite_staffimports',
    'eventtype' => 'signupmerged', 'useridto' => get_admin()->id], 'id DESC', '*', 0, 1);
check_import($notice && str_contains(reset($notice)->fullmessage, $target->email),
    'Administrators were not told which email address was replaced');

$used = $premade('_mergeused', 'Used', ['lastaccess' => time(), 'lastlogin' => time()]);
check_import(signup_merge::merge($signup('Used', $tag . '_used2@example.invalid')) === null, 'A used account was handed over');
$unchanged($used, 'A used account was changed');

$twin = $premade('_mergetwin1', 'Twin');
$premade('_mergetwin2', 'Twin');
check_import(signup_merge::merge($signup('Twin', $tag . '_twin3@example.invalid')) === null, 'An ambiguous name was connected');
$unchanged($twin, 'An ambiguous name changed an account');

$manager = $premade('_mergemanager', 'Manager');
role_assign((int)$DB->get_field('role', 'id', ['shortname' => 'manager'], MUST_EXIST), $manager->id,
    context_system::instance()->id);
check_import(signup_merge::merge($signup('Manager', $tag . '_manager2@example.invalid')) === null,
    'A site manager account was handed over');
$unchanged($manager, 'A site manager account was changed');

$suspended = $premade('_mergesuspended', 'Suspended', ['suspended' => 1]);
$selfmade = $premade('_mergeself', 'Selfmade', ['auth' => 'email']);
check_import(signup_merge::merge($signup('Suspended', $tag . '_suspended2@example.invalid')) === null &&
    signup_merge::merge($signup('Selfmade', $tag . '_self2@example.invalid')) === null,
    'A suspended or self-registered account was handed over');
$unchanged($suspended, 'A suspended account was changed');
$unchanged($selfmade, 'A self-registered account was changed');

$taken = $premade('_mergetaken', 'Taken');
check_import(signup_merge::merge($signup('Taken', strtoupper($used->email))) === null,
    'An email address that belongs to someone else was reused');
$unchanged($taken, 'A reused email address changed an account');

// Only the sign-up page triggers it, and the switch turns it off there.
$quiet = $premade('_mergequiet', 'Quiet');
$SCRIPT = '/user/editadvanced.php';
signup_merge::handle($signup('Quiet', $tag . '_quiet2@example.invalid'));
$SCRIPT = '/login/signup.php';
set_config('mergesignups', 0, 'local_ignite_staffimports');
local_ignite_staffimports_post_signup_requests($signup('Quiet', $tag . '_quiet3@example.invalid'));
set_config('mergesignups', 1, 'local_ignite_staffimports');
$unchanged($quiet, 'A sign-up was connected outside the sign-up page or while switched off');
\core\session\manager::set_user($actor);
echo "PASS: repeat sign-ups connect to the one unused staff-made account; used, shared-name, manager, suspended, "
    . "self-registered and switched-off cases are left alone.\n";

$shutdown = csv_upload(array_slice($columns, 0, 5), [array_slice($row('_shutdown'), 0, 5)], UU_USER_ADDNEW, false);
$shutdownid = (int)$shutdown[$tag . '_shutdown']->id;
check_import(!has_developer($shutdownid), 'Default was assigned before the importer finished');
core_shutdown_manager::register_function(static function () use ($shutdownid): void {
    if (!has_developer($shutdownid)) {
        fwrite(STDERR, "FAIL: automatic request-end assignment did not run.\n");
        exit(1);
    }
    echo "PASS: automatic request-end assignment runs after the native import completes.\n";
});

echo "PASS: native CSV imports default to Course Developer; explicit roles, students, public registration, "
    . "disabled automation, uploader permissions and course boundaries are preserved.\n";
