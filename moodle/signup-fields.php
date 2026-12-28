<?php
// Add Grade and School to Moodle's sign-up form, as custom profile fields.
//
// Moodle prints a profile field on the sign-up form when the field says so, saves what was typed
// with the new account and shows it on the person's profile. Both fields must be filled in to sign
// up. Both are locked: Moodle sends an account with an empty required field to its profile form at
// every login unless the field is locked, so locking is what keeps accounts made before these
// fields from being stopped. A locked field can be changed by staff who may edit users, not by the
// person. Only the person and staff who may see every profile detail see the values.
//
// moodle/authentication.html and moodle/raw.scss place the two rows by these short names. A field
// that is already there is left exactly as it is, so the list of grades can be edited in Site
// administration, Users, User profile fields. That page is also where a field is removed.
//
// CLI only: runs through SSH as the Moodle web-server user, outside the web root.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
define('CLI_SCRIPT', true);
if ($argc !== 3 || !in_array($argv[2], ['--check', '--apply'], true)) {
    fwrite(STDERR, "Usage: signup-fields.php MOODLE_ROOT --check|--apply\n");
    exit(1);
}
[$script, $root, $mode] = $argv;
require $root . '/config.php';
require_once $CFG->dirroot . '/user/profile/lib.php';
require_once $CFG->dirroot . '/user/profile/definelib.php';
if ($CFG->wwwroot !== 'https://learn.ignitefindyourfire.org') {
    throw new RuntimeException('Expected the Ignite Moodle site. Nothing was changed.');
}
$lock = \core\lock\lock_config::get_lock_factory('ignite_deploy')->get_lock('signup_fields', 10);
if (!$lock) {
    throw new RuntimeException('Another run of this script has not finished.');
}

$grades = ['Kindergarten', '1st Grade', '2nd Grade', '3rd Grade', '4th Grade', '5th Grade', '6th Grade', '7th Grade',
    '8th Grade', '9th Grade', '10th Grade', '11th Grade', '12th Grade',
    'College Freshman', 'College Sophomore', 'College Junior', 'College Senior', 'College 5th Year or Later',
    'Master\'s Student', 'PhD Student', 'Trade or Vocational School', 'Gap Year or Not in School'];
$wanted = [
    'grade' => ['name' => 'Grade', 'datatype' => 'menu', 'param1' => implode("\n", $grades)],
    'school' => ['name' => 'School', 'datatype' => 'text', 'param1' => 30, 'param2' => 120, 'param3' => 0],
];
$common = ['description' => '', 'descriptionformat' => FORMAT_HTML, 'defaultdata' => '', 'defaultdataformat' => FORMAT_MOODLE,
    'required' => 1, 'locked' => 1, 'visible' => PROFILE_VISIBLE_PRIVATE, 'forceunique' => 0, 'signup' => 1,
    'param1' => null, 'param2' => null, 'param3' => null, 'param4' => null, 'param5' => null];

try {
    $existing = [];
    foreach ($DB->get_records('user_info_field') as $field) {
        $existing[core_text::strtolower($field->shortname)] = $field;
    }
    $missing = array_diff_key($wanted, $existing);
    $result = ['mode' => $mode, 'url' => $CFG->wwwroot, 'fields' => [], 'changed' => false];
    foreach ($wanted as $shortname => $field) {
        $result['fields'][$shortname] = isset($existing[$shortname]) ? 'already there, left as it is'
            : ($mode === '--apply' ? 'created' : 'to create');
    }
    if ($mode === '--apply' && $missing) {
        $transaction = $DB->start_delegated_transaction();
        try {
            // Moodle's own first category, "Other fields" on a new site.
            $category = $DB->get_records('user_info_category', null, 'sortorder ASC', '*', 0, 1);
            $category = $category ? reset($category) : (object)['name' => get_string('profiledefaultcategory', 'admin')];
            if (empty($category->id)) {
                profile_save_category($category);
            }
            foreach ($missing as $shortname => $field) {
                require_once $CFG->dirroot . '/user/profile/field/' . $field['datatype'] . '/define.class.php';
                $definition = 'profile_define_' . $field['datatype'];
                (new $definition())->define_save((object)($field + $common +
                    ['shortname' => $shortname, 'categoryid' => $category->id]));
            }
            profile_reorder_fields();
            $transaction->allow_commit();
        } catch (Throwable $error) {
            $transaction->rollback($error);
        }
        $result['changed'] = true;
    }
    // What Moodle will print on the sign-up form now, in its order.
    $result['on_signup'] = array_map(static fn($field) => $field->object->field->shortname, profile_get_signup_fields());
    echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR), "\n";
} finally {
    $lock->release();
}
