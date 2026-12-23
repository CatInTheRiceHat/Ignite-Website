<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/** Who may talk to Sol, and whether Sol may be shown to anyone yet. */
final class access {
    /** Raise this by 2 when the first-use notice changes, so that every student reads the new one. */
    public const NOTICE_VERSION = 1;
    /** The site agreement, accepted when signing up, that tells a student what the first-use notice does. */
    public const AGREEMENT = 'Sol AI Mentor Notice';
    /** The newest notice that agreement stands in for. Raise it only once the agreement says what the newer notice says. */
    public const AGREEMENT_COVERS = 2;

    /** @var array What is still missing, worked out once for each page. */
    private static $missing = [];

    /** IDs of the chosen courses: where Sol checks work and forum posts, and where Ask Sol shows unless it shows everywhere. */
    public static function courses(): array {
        return array_values(array_filter(array_map('intval', explode(',', (string)get_config('local_ignite_sol', 'courses')))));
    }

    /** Whether Ask Sol shows in every course, including ones added later. Checking work and posts keeps to the chosen courses. */
    public static function everywhere(): bool {
        return (bool)get_config('local_ignite_sol', 'allcourses');
    }

    /** Whether Sol is for everyone who may use it in a course, with no pilot group to join. */
    public static function everyone(): bool {
        return (bool)get_config('local_ignite_sol', 'everyone');
    }

    /** The adult who is told when a student's words suggest harm, or null while nobody is named. */
    public static function lead(): ?\stdClass {
        $value = trim((string)get_config('local_ignite_sol', 'safeguardinglead'));
        if ($value === '') {
            return null;
        }
        $user = \core_user::get_user_by_username($value) ?: \core_user::get_user_by_email($value);
        return $user && !$user->deleted && !$user->suspended ? $user : null;
    }

    /**
     * What must be in place before any student sees Sol: a reachable service, chosen courses, a pilot group
     * (unless Sol is for everyone), a named safeguarding lead, and a help list that an adult has confirmed.
     * Empty when Sol is ready.
     * With $chat false: what Sol needs before it checks handed-in work and forum posts.
     */
    public static function missing(bool $chat = true): array {
        global $CFG, $DB;
        if (isset(self::$missing[(int)$chat])) {
            return self::$missing[(int)$chat];
        }
        $missing = [];
        if (!preg_match('~^https://[^\s/]+/\S*$~D', (string)get_config('local_ignite_sol', 'backendurl')) ||
                strlen((string)get_config('local_ignite_sol', 'secret')) < 32) {
            $missing[] = 'backend';
        }
        // Ask Sol can show in every course. Checking work and forum posts always needs chosen courses.
        if (!self::courses() && !($chat && self::everywhere())) {
            $missing[] = 'courses';
        }
        // Checking work and forum posts covers every student in the course, so the pilot group and the help list
        // gate the chat only.
        $cohort = (int)get_config('local_ignite_sol', 'pilotcohort');
        if ($chat && !self::everyone() && ($cohort < 1 || !$DB->record_exists('cohort', ['id' => $cohort]))) {
            $missing[] = 'cohort';
        }
        if (!self::lead()) {
            $missing[] = 'lead';
        }
        if ($chat && (!get_config('local_ignite_sol', 'helpconfirmed') || help::parse(help::configured())['errors'])) {
            $missing[] = 'help';
        }
        // A new discussion is held with a start date, which the forum only respects while its timed posts setting is on.
        if (get_config('local_ignite_sol', 'moderation') && empty($CFG->forum_enabletimedposts)) {
            $missing[] = 'timedposts';
        }
        return self::$missing[(int)$chat] = $missing;
    }

    /** Staff who may read the chat log can also try Sol without joining the pilot group. */
    public static function staff(): bool {
        return has_capability('local/ignite_sol:viewlogs', \context_system::instance());
    }

    /** Whether the signed-in person may talk to Sol in this course or activity. */
    public static function can_use(\context $context): bool {
        global $CFG, $USER;
        if (!get_config('local_ignite_sol', 'enabled') || !isloggedin() || isguestuser()) {
            return false;
        }
        $course = $context->get_course_context(false);
        // The site's front page is a course to Moodle, but it is not one of Ignite's. Moodle holds its ID as text.
        $here = $course && (in_array((int)$course->instanceid, self::courses(), true) ||
            (self::everywhere() && (int)$course->instanceid !== (int)SITEID));
        if (!$here || !has_capability('local/ignite_sol:use', $context) || self::missing()) {
            return false;
        }
        if (self::staff() || self::everyone()) {
            return true;
        }
        // Students are added to the pilot group by staff, once their parent or guardian has opted in.
        require_once($CFG->dirroot . '/cohort/lib.php');
        return cohort_is_member((int)get_config('local_ignite_sol', 'pilotcohort'), $USER->id);
    }

    public static function require_use(\context $context): void {
        if (!self::can_use($context)) {
            throw new \moodle_exception('notavailable', 'local_ignite_sol');
        }
    }

    /** The notice a student must have read: the one that says Sol sees their progress counts as newer. */
    public static function notice(): int {
        return self::NOTICE_VERSION + (progress::enabled() ? 1 : 0);
    }

    /** Whether the signed-in student has read that Sol is an AI and that chats are saved, here or in the agreement for the site. */
    public static function acknowledged(): bool {
        return (int)get_user_preferences('local_ignite_sol_notice', 0) >= self::notice() ||
            (self::notice() <= self::AGREEMENT_COVERS && self::agreed());
    }

    /** Whether they have accepted the agreement about Sol as it now stands. Without one of that name, Sol shows its own notice. */
    private static function agreed(): bool {
        global $CFG, $DB, $USER;
        if (($CFG->sitepolicyhandler ?? '') !== 'tool_policy') {
            return false;
        }
        return $DB->record_exists_sql('SELECT 1
              FROM {tool_policy_acceptances} a
              JOIN {tool_policy} p ON p.currentversionid = a.policyversionid
              JOIN {tool_policy_versions} v ON v.id = p.currentversionid
             WHERE a.userid = ? AND a.status = 1 AND v.name = ?', [(int)$USER->id, self::AGREEMENT]);
    }
}