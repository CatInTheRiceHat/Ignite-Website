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
 * the site once it has answered. An account made by signing in with Google never saw the sign-up page at
 * all, so it is asked the same questions, and its country, the same way.
 *
 * Staff-made accounts and site administrators are never asked. It fails open: switched off, or with
 * nothing owed, it sends nobody anywhere.
 */
final class details {
    /** The page with the questions. */
    public const PAGE = '/local/ignite_signup/details.php';

    /** The sign-in method of an account made by an outside provider such as Google. */
    public const PROVIDER_AUTH = 'oauth2';

    /** The sign-in methods of accounts people make themselves: on the sign-up page, or through a provider. */
    public const SIGNUP_AUTHS = ['email', self::PROVIDER_AUTH];

    /**
     * The parent or guardian answers, by profile field short name, that the sign-up page insists on
     * unless Grade says college or adult. That rule lives in the sign-up page's own script (the
     * "ignite-signup-parent" block of the site's footer); this is the same rule for this page.
     */
    public const PARENT_NEEDED = ['parentname', 'parentrelationship', 'parentemail'];

    /** Every parent or guardian box. A college student or an adult is not shown them and saves them empty. */
    public const PARENT_ALL = ['parentname', 'parentrelationship', 'parentemail', 'parentphone'];

    /**
     * Questions of the sign-up page that this page leaves out, by profile field short name, so that it stays short:
     * most people who opened the full list on a phone left without answering. They stay unanswered, and nobody is
     * held up over them.
     */
    public const LATER = ['parentphone', 'heardabout', 'referredby'];

    /** The media permission, by profile field short name. A long drop-down on the sign-up page, two buttons here. */
    public const MEDIA = 'mediapermission';

    /** Answers to Grade that say nothing about the person and are off the list for good. Whoever has one picks again. */
    public const RETIRED = ['Other'];

    /** Pages that have their own job to finish first, or that hand out files: nobody is sent away from them. */
    private const LEFT_ALONE = ['/login/', '/admin/tool/policy/', '/admin/tool/mfa/', '/user/policy.php',
        '/pluginfile.php', '/tokenpluginfile.php', '/draftfile.php', '/webservice/'];

    /** Whether Grade names someone the sign-up page asks for no parent or guardian. */
    public static function grown(string $grade): bool {
        return preg_match('/^(college|master|phd|adult)/i', trim($grade)) === 1;
    }

    /** Whether Grade names someone who may be under 13. They are told to sign up with a parent's email, so the two may match. */
    public static function young(string $grade): bool {
        return preg_match('/^(kindergarten|[1-7](st|nd|rd|th) grade)/i', trim($grade)) === 1;
    }

    /**
     * Whether the parent or guardian's email is only the student's own again. The sign-up page's own script has this
     * rule too, in the same block as the one above.
     */
    public static function same_email(string $grade, string $own, string $parent): bool {
        $own = strtolower(trim($own));
        return $own !== '' && $own === strtolower(trim($parent)) && !self::young($grade);
    }

    /**
     * What a mistyped email address, such as name@gamil.com, should have been. email-typo.js has this rule too, and offers the
     * right address while the person is still typing.
     *
     * @return string|null null when nothing looks wrong, and '' when it is wrong but the right one cannot be told
     */
    public static function email_typo(string $email): ?string {
        $big = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com'];
        $odd = ['gaiml.com', 'gnaisl.com', 'gamiel.com', 'ganil.com', 'gml.com', 'gmal.come'];
        $parts = explode('@', strtolower(trim($email)));
        if (count($parts) !== 2 || $parts[0] === '' || $parts[1] === '') {
            return null; // Not an address yet: the form's own check says so.
        }
        [$name, $at] = $parts;
        // Real providers one letter away from Gmail or iCloud. Only letters beside the g on a keyboard count as a slip.
        if (in_array($at, $big, true) || preg_match('/^([^hjbvft]?mail|cloud)\.com$/D', $at)) {
            return null;
        }
        $right = '';
        if (preg_match('/^(\d+)\.?gmail\.com$/D', $at, $number)) { // A number that slid past the @.
            $name .= $number[1];
            $right = 'gmail.com';
        } else if (in_array($at, $odd, true)) {
            $right = 'gmail.com';
        } else {
            foreach ($big as $provider) {
                if (self::one_off($at, $provider) || preg_match('/^' . preg_quote($provider, '/') . '(\.com|[a-z]+)$/D', $at)) {
                    $right = $provider;
                    break;
                }
            }
            if ($right === '' && preg_match('/\.(con|comm|cpm|vom|xom|ocm|cmo)$/D', $at)) {
                $right = preg_replace('/\.[a-z]+$/D', '.com', $at);
            }
        }
        if ($right === '') {
            return null;
        }
        // Gmail names have 6 to 30 letters.
        return $right === 'gmail.com' && !preg_match('/^[a-z0-9.]{6,30}(\+.*)?$/D', $name) ? '' : "$name@$right";
    }

    /** The same check in the browser, on Moodle's own pages that ask for an address. The sign-up pages load it themselves. */
    public static function typo_script(\core\hook\output\before_footer_html_generation $hook): void {
        global $PAGE;
        if (in_array($PAGE->pagetype, ['login-forgot_password', 'user-edit', 'user-editadvanced', 'admin-user-editadvanced'], true)) {
            $PAGE->requires->js(new \moodle_url('/local/ignite_signup/email-typo.js', ['v' => filemtime(dirname(__DIR__) . '/email-typo.js')]));
        }
    }

    /** Whether two words differ by one letter wrong, missing or extra, or by two letters swapped. */
    private static function one_off(string $a, string $b): bool {
        if (abs(strlen($a) - strlen($b)) > 1) {
            return false;
        }
        for ($i = 0; $i < min(strlen($a), strlen($b)) && $a[$i] === $b[$i]; $i++);
        return substr($a, $i + 1) === substr($b, $i + 1) || substr($a, $i) === substr($b, $i + 1) || substr($a, $i + 1) === substr($b, $i) ||
            (substr($a, $i, 2) === strrev(substr($b, $i, 2)) && substr($a, $i + 2) === substr($b, $i + 2));
    }

    /** Whether an account made by a provider still has no country, which the sign-up page insists on. */
    public static function needs_country(\stdClass $user): bool {
        return ($user->auth ?? '') === self::PROVIDER_AUTH && trim((string)($user->country ?? '')) === '';
    }

    /** Whether someone answered Grade with a choice that has since been taken off the list. Everything else is answered. */
    public static function repick(\stdClass $user): bool {
        global $DB;
        $grade = $DB->get_field_sql(
            "SELECT d.data
               FROM {user_info_data} d
               JOIN {user_info_field} f ON f.id = d.fieldid
              WHERE f.shortname = 'grade' AND d.userid = :userid", ['userid' => (int)$user->id]);
        return in_array(trim((string)$grade), self::RETIRED, true);
    }

    /** Whether someone made their own account and has left a required question of this page empty, or has to pick a grade again. */
    public static function owes(\stdClass $user): bool {
        global $DB;
        $id = (int)($user->id ?? 0);
        if (!get_config('local_ignite_signup', 'askdetails') || $id <= 0 || isguestuser($user) || is_siteadmin($user)) {
            return false;
        }
        if (!in_array($user->auth ?? '', self::SIGNUP_AUTHS, true)) {
            return false; // A staff-made account never saw the sign-up page.
        }
        if (self::needs_country($user) || self::repick($user)) {
            return true;
        }
        $empty = $DB->sql_isempty('user_info_data', 'd.data', true, true);
        $later = "'" . implode("', '", self::LATER) . "'";
        return $DB->record_exists_sql(
            "SELECT 'x'
               FROM {user_info_field} f
               JOIN {user_info_category} c ON c.id = f.categoryid
          LEFT JOIN {user_info_data} d ON d.fieldid = f.id AND d.userid = :userid
              WHERE f.signup = 1 AND f.required = 1 AND f.visible <> 0 AND f.shortname NOT IN ($later)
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
        // A new Google or Microsoft account may look at Home and the course list before it answers.
        if (home_first::open($USER, $script)) {
            return;
        }
        $back = home_first::back($USER, $script);
        if ($setwantsurl && ($back !== null || empty($SESSION->wantsurl))) {
            $SESSION->wantsurl = $back ?? qualified_me();
        }
        redirect(new \moodle_url(self::PAGE));
    }

    /**
     * Who may see the questions: the checks of require_login() that matter here, in the same order. Moodle's own
     * would turn away anyone whose required profile questions are unanswered, which is everyone this page is for.
     */
    public static function admit(): void {
        global $USER, $SESSION;
        if (!isloggedin() || isguestuser()) {
            redirect(new \moodle_url('/login/index.php'));
        }
        $loggedinas = \core\session\manager::is_loggedinas();
        if (!$loggedinas && get_user_preferences('auth_forcepasswordchange', false)) {
            redirect(new \moodle_url('/login/change_password.php'));
        }
        gate::enforce();
        if (!$loggedinas && empty($USER->policyagreed)) {
            $policies = (new \core_privacy\local\sitepolicy\manager())->get_redirect_url(false);
            if ($policies) {
                $SESSION->wantsurl = (new \moodle_url(self::PAGE))->out(false);
                redirect($policies);
            }
        }
    }

    /**
     * Hook: the start of every page. Moodle sends an account with unanswered required questions to its own long
     * profile form, which also misses the parent or guardian rule. Such an account gets the short page instead.
     */
    public static function skip_profile_form(\core\hook\after_config $hook): void {
        global $SCRIPT, $USER;
        if (($SCRIPT ?? '') !== '/user/edit.php' || !isloggedin() || isguestuser() || \core\session\manager::is_loggedinas() ||
                !in_array(optional_param('id', (int)$USER->id, PARAM_INT), [0, (int)$USER->id], true) || !self::owes($USER)) {
            return;
        }
        redirect(new \moodle_url(self::PAGE));
    }

    /**
     * The questions of the sign-up page that are profile fields, with this account's answers, in the
     * order of the sign-up page and without the ones left for later.
     *
     * @return \profile_field_base[] by profile field short name
     */
    public static function fields(int $userid): array {
        global $CFG;
        require_once($CFG->dirroot . '/user/profile/lib.php');
        $fields = [];
        foreach (profile_get_user_fields_with_data($userid) as $field) {
            if ($field->is_signup_field() && (int)$field->field->visible !== 0 && $field->get_category_name() !== null &&
                    !in_array($field->get_shortname(), self::LATER, true)) {
                $fields[$field->get_shortname()] = $field;
            }
        }
        return $fields;
    }

    /**
     * The media permission's own two answers, yes first, as the Yes and No buttons save them.
     *
     * @param string[] $options the answers of that question
     * @return string[]|null null when it is not a plain Yes or No question any more, so it is drawn as it is
     */
    public static function media_answers(array $options): ?array {
        $found = [];
        foreach ($options as $answer) {
            $answer = (string)$answer;
            if (preg_match('/^(yes|no)\b/i', $answer, $word)) {
                $found[strtolower($word[1])] = $answer;
            }
        }
        return isset($found['yes'], $found['no']) ? [$found['yes'], $found['no']] : null;
    }

    /**
     * What is wrong with the parent or guardian answers, the way the sign-up page judges them.
     *
     * @param array $answers what was typed, by profile field short name; a question the site does not ask is absent
     * @param string $own the student's own email address
     * @return string[] the name of the message to show, by profile field short name
     */
    public static function parent_problems(array $answers, string $own = ''): array {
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
            } else if ($name === 'parentemail' && (!validate_email($value) || self::email_typo($value) !== null)) {
                $problems[$name] = 'details_parentemail_invalid';
            } else if ($name === 'parentemail' && self::same_email((string)$answers['grade'], $own, $value)) {
                $problems[$name] = 'details_parentemail_same';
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
        global $DB;
        $data->id = (int)$user->id;
        if (self::needs_country($user) && !empty($data->country)) {
            $DB->set_field('user', 'country', $data->country, ['id' => $data->id]);
            $user->country = $data->country;
        }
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