<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * Asks an earlier sign-up for the answers the sign-up page asks for now.
 *
 * Grade, School, the parent or guardian and the media permission were added to the sign-up page after
 * some people had already made their accounts. The required ones are locked profile fields, and Moodle
 * never sends anyone to fill in a locked field. This does: an account that was made on the sign-up page
 * and still owes a required answer is sent to one short page after signing in, and reaches the rest of
 * the site once it has answered.
 *
 * Staff-made accounts and site administrators are never asked. It fails open: switched off, or with
 * nothing owed, it sends nobody anywhere.
 */
final class details {
    /** The page with the questions. */
    public const PAGE = '/local/ignite_signup/details.php';

    /** The sign-in method of an account made on the sign-up page. */
    public const SIGNUP_AUTH = 'email';

    /**
     * The parent or guardian answers, by profile field short name, that the sign-up page insists on
     * unless Grade says college or adult. That rule lives in the sign-up page's own script (the
     * "ignite-signup-parent" block of the site's footer); this is the same rule for this page.
     */
    public const PARENT_NEEDED = ['parentname', 'parentrelationship', 'parentemail'];

    /** Every parent or guardian box. A college student or an adult is not shown them and saves them empty. */
    public const PARENT_ALL = ['parentname', 'parentrelationship', 'parentemail', 'parentphone'];

    /** Pages that have their own job to finish first, or that hand out files: nobody is sent away from them. */
    private const LEFT_ALONE = ['/login/', '/admin/tool/policy/', '/admin/tool/mfa/', '/user/policy.php',
        '/pluginfile.php', '/tokenpluginfile.php', '/draftfile.php', '/webservice/'];

    /** Whether Grade names someone the sign-up page asks for no parent or guardian. */
    public static function grown(string $grade): bool {
        return preg_match('/^(college|adult)/i', trim($grade)) === 1;
    }

    /** Whether an account was made on the sign-up page and has left a required sign-up question empty. */
    public static function owes(\stdClass $user): bool {
        global $DB;
        $id = (int)($user->id ?? 0);
        if (!get_config('local_ignite_signup', 'askdetails') || $id <= 0 || isguestuser($user) || is_siteadmin($user)) {
            return false;
        }
        if (($user->auth ?? '') !== self::SIGNUP_AUTH) {
            return false; // A staff-made account never saw the sign-up page.
        }
        $empty = $DB->sql_isempty('user_info_data', 'd.data', true, true);
        return $DB->record_exists_sql(
            "SELECT 'x'
               FROM {user_info_field} f
               JOIN {user_info_category} c ON c.id = f.categoryid
          LEFT JOIN {user_info_data} d ON d.fieldid = f.id AND d.userid = :userid
              WHERE f.signup = 1 AND f.required = 1 AND f.visible <> 0
                    AND (d.id IS NULL OR d.data IS NULL OR $empty)",
            ['userid' => $id]);
    }

    /**
     * Send the person signed in to the questions if they owe an answer. Runs on every page that needs a sign-in.
     *
     * @param bool $noredirect the request cannot follow a redirect, so it is left alone
     * @param bool $setwantsurl whether the page may be remembered as the place to go back to
     */
    public static function enforce(bool $noredirect = false, bool $setwantsurl = true): void {
        global $USER, $SESSION, $SCRIPT;

        if ($noredirect || self::flag('CLI_SCRIPT') || self::flag('WS_SERVER') || self::flag('AJAX_SCRIPT') ||
                self::flag('LOCAL_IGNITE_SIGNUP_DETAILS') || !isloggedin() || isguestuser() ||
                !empty($SESSION->local_ignite_signup_answered)) {
            return;
        }
        $script = (string)($SCRIPT ?? '');
        foreach (self::LEFT_ALONE as $start) {
            if (str_starts_with($script, $start)) {
                return;
            }
        }
        // Staff looking at the site as a student ("Log in as") are not asked on the student's behalf,
        // and a password that must be changed comes first.
        if (\core\session\manager::is_loggedinas() || get_user_preferences('auth_forcepasswordchange', false)) {
            return;
        }
        if (!get_config('local_ignite_signup', 'askdetails')) {
            return;
        }
        if (!self::owes($USER)) {
            // Asked once per sign-in, not on every page.
            $SESSION->local_ignite_signup_answered = true;
            return;
        }
        // Policies still to agree to come first, and their pages send people on by themselves.
        if (empty($USER->policyagreed) && (new \core_privacy\local\sitepolicy\manager())->get_redirect_url(false)) {
            return;
        }
        if ($setwantsurl && empty($SESSION->wantsurl)) {
            $SESSION->wantsurl = qualified_me();
        }
        redirect(new \moodle_url(self::PAGE));
    }

    /**
     * The questions of the sign-up page that are profile fields, with this account's answers, in the
     * order of the sign-up page.
     *
     * @return \profile_field_base[] by profile field short name
     */
    public static function fields(int $userid): array {
        global $CFG;
        require_once($CFG->dirroot . '/user/profile/lib.php');
        $fields = [];
        foreach (profile_get_user_fields_with_data($userid) as $field) {
            if ($field->is_signup_field() && (int)$field->field->visible !== 0 && $field->get_category_name() !== null) {
                $fields[$field->get_shortname()] = $field;
            }
        }
        return $fields;
    }

    /**
     * What is wrong with the parent or guardian answers, the way the sign-up page judges them.
     *
     * @param array $answers what was typed, by profile field short name; a question the site does not ask is absent
     * @return string[] the name of the message to show, by profile field short name
     */
    public static function parent_problems(array $answers): array {
        if (!array_key_exists('grade', $answers) || self::grown((string)$answers['grade'])) {
            return [];
        }
        $problems = [];
        foreach (self::PARENT_NEEDED as $name) {
            if (!array_key_exists($name, $answers)) {
                continue;
            }
            $value = trim((string)$answers[$name]);
            if ($value === '') {
                $problems[$name] = "details_{$name}_missing";
            } else if ($name === 'parentemail' && !validate_email($value)) {
                $problems[$name] = 'details_parentemail_invalid';
            }
        }
        return $problems;
    }

    /**
     * Save the answers on the account. The fields are locked for the person on their profile page, so
     * this page is the one place they can fill them in.
     *
     * @param \stdClass $user the account, which gets its fresh answers
     * @param \profile_field_base[] $fields from fields()
     * @param \stdClass $data the valid form
     */
    public static function save(\stdClass $user, array $fields, \stdClass $data): void {
        $data->id = (int)$user->id;
        foreach ($fields as $field) {
            if (isset($data->{$field->inputname}) && is_string($data->{$field->inputname})) {
                $data->{$field->inputname} = trim($data->{$field->inputname});
            }
        }
        if (isset($fields['grade']) && self::grown((string)($data->{$fields['grade']->inputname} ?? ''))) {
            foreach (self::PARENT_ALL as $name) {
                if (isset($fields[$name])) {
                    $data->{$fields[$name]->inputname} = '';
                }
            }
        }
        foreach ($fields as $field) {
            $field->edit_save_data($data);
        }
        profile_load_custom_fields($user);
        \core\event\user_updated::create_from_userid($data->id)->trigger();
    }

    private static function flag(string $constant): bool {
        return defined($constant) && constant($constant);
    }
}
