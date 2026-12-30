<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * What a new friend must have done before a referral counts, read from Moodle's own records each time: an account of their own
 * with its questions answered and its email address proven, and the opening lesson of one course together with its quiz.
 */
final class referral_proof {
    /** The sign-in methods of accounts people make for themselves. Staff-made and imported accounts have others. */
    public const SIGNUPS = ['email', 'oauth2'];
    public const EMPTY = '{}';

    /** The course in which this referral is complete, or 0 while something is missing. */
    public static function course(\stdClass $referral): int {
        global $DB;
        $user = $DB->get_record('user', ['id' => $referral->userid, 'deleted' => 0, 'suspended' => 0, 'confirmed' => 1]);
        if (!$user || !in_array($user->auth, self::SIGNUPS, true) || !self::owned($referral, $user) || self::owes($user)) {
            return 0;
        }
        foreach (enrol_get_users_courses($user->id, true, 'id, enablecompletion') as $course) {
            $course = get_course($course->id);
            $pair = self::pair($course);
            if ($pair && self::done($pair, $course, (int)$user->id, (int)$referral->timecreated)) {
                $inviter = $DB->get_record('user', ['id' => $referral->inviterid]);
                return $inviter && referrals::eligible($inviter) && referrals::eligible($user) && !self::known($user) ? (int)$course->id : 0;
            }
        }
        return 0;
    }

    /**
     * Whether this person has an account already, the inviter's own included: the same name with the same email address. One of
     * the two alone says nothing, because brothers and sisters share a parent's address and two people can share a name. A
     * sign-up that was never confirmed is no account yet, so somebody may start again. Of two such accounts only one counts.
     */
    public static function known(\stdClass $user): bool {
        global $DB;
        $name = static fn(string $text): string => \core_text::strtolower(trim(preg_replace('/\s+/u', ' ', $text) ?? ''));
        // name+anything@example.com is delivered to name@example.com.
        $mailbox = static fn(string $email): string => preg_replace('/\+[^@]*@/', '@', \core_text::strtolower(trim($email)));
        foreach ($DB->get_records_sql("SELECT u.id, u.email FROM {user} u LEFT JOIN {local_ignite_referral} r ON r.userid = u.id
                WHERE u.deleted = 0 AND u.confirmed = 1 AND u.id <> ? AND (u.id < ? OR r.state = 'qualified')
                      AND LOWER(TRIM(u.firstname)) = ? AND LOWER(TRIM(u.lastname)) = ?",
                [$user->id, $user->id, $name($user->firstname), $name($user->lastname)]) as $other) {
            if ($mailbox($other->email) === $mailbox($user->email)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Whether the email address is known to be theirs. A confirmed account alone does not say so: with the confirmation email
     * switched off every sign-up starts confirmed. Either the link in that email was opened, or a provider Moodle trusts
     * without such an email, such as Google, vouches for this very address.
     */
    private static function owned(\stdClass $referral, \stdClass $user): bool {
        global $DB;
        return $referral->timeverified || $DB->record_exists_sql("SELECT 1 FROM {auth_oauth2_linked_login} l
            JOIN {oauth2_issuer} i ON i.id = l.issuerid
            WHERE l.userid = ? AND l.confirmtoken = '' AND i.requireconfirmation = 0 AND LOWER(l.email) = LOWER(?)", [$user->id, $user->email]);
    }

    /** Whether they still have required questions to answer, or policies to agree to. */
    private static function owes(\stdClass $user): bool {
        if (user_not_fully_set_up($user, true) ||
                (class_exists(\local_ignite_signup\details::class) && \local_ignite_signup\details::owes($user))) {
            return true;
        }
        return !$user->policyagreed && (new \core_privacy\local\sitepolicy\manager())->is_defined();
    }

    /**
     * The opening lesson of a course and the quiz that goes with it, or null while that is not certain. What an administrator
     * has set for the course comes first. Without that it is only taken from a course that leaves no doubt.
     */
    public static function pair(\stdClass $course): ?array {
        $set = self::pairs()[(int)$course->id] ?? null;
        $modinfo = get_fast_modinfo($course);
        if ($set) {
            $cms = $modinfo->get_cms();
            [$lesson, $quiz] = [$cms[$set['lesson']] ?? null, $cms[$set['quiz']] ?? null];
            return $lesson && $quiz && self::fits($lesson, $quiz, $course) ? [$lesson, $quiz] : null;
        }
        foreach ($modinfo->get_listed_section_info_all() as $section) {
            $cms = [];
            foreach ($section->sectionnum && $section->visible ? $section->get_sequence_cm_infos() : [] as $cm) {
                if ($cm->get_delegated_section_info()) {
                    return null;
                }
                if ($cm->url && $cm->visible && !$cm->deletioninprogress) {
                    $cms[] = $cm;
                }
            }
            if ($cms) {
                // The first week that has anything in it: what it opens with, and its one quiz. With two quizzes nobody can say
                // which is meant, and a lesson that is done as soon as it is opened needs an administrator's word.
                $quizzes = array_values(array_filter($cms, static fn(\cm_info $cm): bool => $cm->modname === 'quiz'));
                return count($quizzes) === 1 && self::fits($cms[0], $quizzes[0], $course) && recommendations::substantive_starter($cms[0])
                    ? [$cms[0], $quizzes[0]] : null;
            }
        }
        return null;
    }

    /** Whether two activities can be a lesson and its quiz: Moodle itself records when each is done, not the learner's own tick. */
    private static function fits(\cm_info $lesson, \cm_info $quiz, \stdClass $course): bool {
        return $quiz->modname === 'quiz' && $lesson->modname !== 'quiz' && (int)$lesson->completion === 2 && (int)$quiz->completion === 2 &&
            milestone_eligibility::configured($lesson, $course, 'complete') && milestone_eligibility::configured($quiz, $course, 'complete');
    }

    /** Whether both were really done since the friend joined: the lesson complete, and the quiz handed in, graded and passed. */
    private static function done(array $pair, \stdClass $course, int $userid, int $since): bool {
        global $DB;
        [$lesson, $quiz] = $pair;
        $rows = $DB->get_records_select('course_modules_completion', 'userid = ? AND coursemoduleid IN (?, ?)', [$userid, $lesson->id, $quiz->id],
            '', 'coursemoduleid, completionstate, overrideby, timemodified');
        [$read, $taken] = [$rows[$lesson->id] ?? null, $rows[$quiz->id] ?? null];
        // A lesson that staff marked as done was not done by the learner.
        if (!$read || !$taken || $read->overrideby || $read->timemodified < $since ||
                !activity_evidence::valid($lesson, $course, (int)$read->completionstate, $userid)) {
            return false;
        }
        $pass = $DB->record_exists_select('grade_items', "itemtype = 'mod' AND itemmodule = 'quiz' AND iteminstance = ? AND itemnumber = 0 AND gradepass > 0",
            [$quiz->instance]);
        return activity_evidence::valid($quiz, $course, (int)$taken->completionstate, $userid, $pass) &&
            $DB->record_exists_select('quiz_attempts', "quiz = ? AND userid = ? AND preview = 0 AND state = 'finished'
                AND sumgrades IS NOT NULL AND timestart >= ?", [$quiz->instance, $userid, $since]);
    }

    /** For administrators, on the setup page: what keeps the program off, and which courses count. */
    public static function review(): array {
        global $DB;
        $messages = [];
        if (!referrals::redeemable()) {
            $messages[] = 'Bring a Friend cannot be switched on: no Sol accessory costs Embers yet, so learners would have nowhere to use what they earn.';
        }
        $set = self::pairs();
        foreach ($DB->get_records_select('course', 'id <> ? AND visible = 1', [SITEID], 'sortorder') as $course) {
            $name = 'Bring a Friend, course ' . $course->id . ' (' . dashboard::plain($course->fullname) . '): ';
            if (!$pair = self::pair($course)) {
                $messages[] = $name . 'no opening lesson and quiz, so friends who study here stay pending. Set the two in the Ignite configuration.';
                continue;
            }
            $messages[] = $name . dashboard::plain($pair[0]->name) . ' (' . $pair[0]->id . ') and ' . dashboard::plain($pair[1]->name) . ' (' . $pair[1]->id . '), ' .
                (isset($set[(int)$course->id]) ? 'as set by you.' : 'the only choice this course leaves.') .
                (recommendations::substantive_starter($pair[0]) ? '' : ' Moodle marks this lesson as done when it is opened, so here the quiz is the real test.');
        }
        return $messages;
    }

    /** The lesson and quiz set for each course, by course id. */
    public static function pairs(): array {
        try {
            return self::parse(get_config('local_ignite', 'referralpairs') ?: self::EMPTY, false);
        } catch (\invalid_parameter_exception $broken) {
            return []; // Changed by hand. Nothing counts until it is right again.
        }
    }

    /** Read the setting. $check also looks up every activity it names, for when an administrator saves it. */
    public static function parse(string $json, bool $check = true): array {
        global $DB;
        $data = json_decode($json, true);
        if (!is_array($data) || strlen($json) > 30000) {
            throw new \invalid_parameter_exception('This is not valid JSON.');
        }
        $pairs = [];
        foreach ($data as $courseid => $pair) {
            if (!is_int($courseid) || $courseid < 1 || !is_array($pair) || count($pair) !== 2 ||
                    !is_int($pair['lesson'] ?? null) || !is_int($pair['quiz'] ?? null)) {
                throw new \invalid_parameter_exception('Each course needs its id, and the course-module ids of one lesson and one quiz.');
            }
            if ($check) {
                $course = $courseid === (int)SITEID ? false : $DB->get_record('course', ['id' => $courseid]);
                $cms = $course ? get_fast_modinfo($course)->get_cms() : [];
                if (!isset($cms[$pair['lesson']], $cms[$pair['quiz']]) || !self::fits($cms[$pair['lesson']], $cms[$pair['quiz']], $course)) {
                    throw new \invalid_parameter_exception("Course $courseid needs a lesson and a quiz of its own that Moodle marks as done by itself.");
                }
            }
            $pairs[$courseid] = $pair;
        }
        return $pairs;
    }
}
