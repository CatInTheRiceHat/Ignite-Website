<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/** Notices: to the safeguarding lead, to staff, to administrators about the budget, and to a student about their own work. */
final class alerts {
    /** How much of a student's words a notice to the safeguarding lead quotes. A chat message is never longer than this. */
    public const WORDS = 2000;

    /**
     * Tell the safeguarding lead that a conversation, a piece of work, a forum post or a comment needs them. The notice
     * names the student and quotes what they wrote, so the lead can judge it from the email, and links to the rest.
     * The student and words come last and may be left out, so a caller that does not have them still raises the alarm.
     */
    public static function safeguarding(int $id, string $coursename, bool $work = false, int $userid = 0, string $words = ''): void {
        $lead = access::lead();
        if (!$lead) {
            error_log('Ignite Sol: something needs the safeguarding lead, but nobody is named in the settings.');
            return;
        }
        $url = $work ? new \moodle_url('/local/ignite_sol/queue.php', ['id' => $id])
            : new \moodle_url('/local/ignite_sol/logs.php', ['thread' => $id]);
        $student = $userid ? \core_user::get_user($userid) : null;
        $words = trim($words);
        if ($words === '') {
            $words = get_string('alert_nowords', 'local_ignite_sol');
        } else if (text::units($words) > self::WORDS) {
            $words = text::clip($words, self::WORDS) . ' […]';
        }
        // The words go last: Moodle fills the places in this order, so a place name a student typed stays as typed.
        $detail = ['course' => $coursename,
            'student' => $student ? fullname($student) : get_string('alert_student', 'local_ignite_sol'),
            'url' => $url->out(false), 'message' => $words];
        // In the HTML copy every value is escaped: the student chose the words, and their own name.
        $escaped = array_map('s', $detail);
        $escaped['url'] = '<a href="' . $escaped['url'] . '">' . $escaped['url'] . '</a>';
        $key = $work ? 'alert_body_work' : 'alert_body';
        self::send($lead, 'safeguarding', get_string('alert_subject', 'local_ignite_sol'),
            get_string($key, 'local_ignite_sol', (object)$detail), $url, null,
            nl2br(get_string($key, 'local_ignite_sol', (object)$escaped)));
    }

    /** Tell administrators once when the month's spend passes four fifths of the budget, and once when it is spent. */
    public static function budget(int $spent, int $budget, ?int $now = null): void {
        $state = limits::state($spent, $budget);
        if ($state === 'ok') {
            return;
        }
        $month = gmdate('Ym', $now ?? time());
        $sent = (string)get_config('local_ignite_sol', 'budgetnotice');
        if ($sent === $month . ':over' || $sent === $month . ':' . $state) {
            return;
        }
        set_config('budgetnotice', $month . ':' . $state, 'local_ignite_sol');
        $detail = (object)['spent' => number_format($spent / 1000000, 2), 'budget' => number_format($budget / 1000000, 2)];
        foreach (get_admins() as $admin) {
            self::send($admin, 'budget', get_string('budget_subject_' . $state, 'local_ignite_sol', $detail),
                get_string('budget_body_' . $state, 'local_ignite_sol', $detail), new \moodle_url('/local/ignite_sol/logs.php'));
        }
    }

    /** Tell staff that a piece of work or a forum post is waiting for a person. */
    public static function review(int $id, string $kind, int $courseid, string $note, ?int $now = null): void {
        global $DB;
        // At most one notice every half hour: when the service is away or the budget is spent, many items arrive together.
        $now ??= time();
        if ((int)get_config('local_ignite_sol', 'reviewnotice') > $now - 1800) {
            return;
        }
        set_config('reviewnotice', $now, 'local_ignite_sol');
        $detail = (object)['count' => $DB->count_records('local_ignite_sol_work', ['state' => 'review']),
            'what' => get_string('kind_' . $kind, 'local_ignite_sol'),
            'course' => format_string((string)$DB->get_field('course', 'fullname', ['id' => $courseid])),
            'why' => get_string('note_' . $note, 'local_ignite_sol')];
        $staff = get_admins();
        foreach (get_users_by_capability(\context_system::instance(), 'local/ignite_sol:manage') as $user) {
            $staff[$user->id] = $user;
        }
        $told = [];
        foreach ($staff as $user) {
            if (empty($told[$user->id])) {
                $told[$user->id] = true;
                self::send($user, 'review', get_string('review_subject', 'local_ignite_sol'),
                    get_string('review_body', 'local_ignite_sol', $detail), new \moodle_url('/local/ignite_sol/queue.php', ['id' => $id]));
            }
        }
    }

    /** Send the week's summary to the person who handles safety notices. */
    public static function weekly(\stdClass $lead, string $body): void {
        $url = new \moodle_url('/local/ignite_sol/logs.php');
        // Escaped, because the topics come from students' words. Only the link to the chats is made to work.
        $link = s($url->out(false));
        self::send($lead, 'weekly', get_string('weekly_subject', 'local_ignite_sol'), $body, $url, null,
            str_replace($link, '<a href="' . $link . '">' . $link . '</a>', nl2br(s($body))));
    }

    /** Tell a student something about their own work or post. */
    public static function student(int $userid, string $name, string $subject, string $body, \moodle_url $url): void {
        $user = \core_user::get_user($userid);
        if ($user && !$user->deleted) {
            self::send($user, $name, $subject, $body, $url, get_string('open', 'local_ignite_sol'));
        }
    }

    private static function send(\stdClass $to, string $name, string $subject, string $body, \moodle_url $url, ?string $urlname = null,
            ?string $html = null): void {
        $message = new \core\message\message();
        $message->component = 'local_ignite_sol';
        $message->name = $name;
        $message->courseid = SITEID;
        $message->notification = 1;
        $message->userfrom = \core_user::get_noreply_user();
        $message->userto = $to;
        $message->subject = $subject;
        $message->smallmessage = $subject;
        $message->fullmessage = $body;
        $message->fullmessageformat = FORMAT_PLAIN;
        $message->fullmessagehtml = $html ?? text_to_html($body, false, false, true);
        $message->contexturl = $url->out(false);
        $message->contexturlname = $urlname ?? get_string('logs', 'local_ignite_sol');
        try {
            message_send($message);
        } catch (\Throwable $error) {
            // What was decided is already saved, and shows on the staff pages.
            error_log('Ignite Sol: could not send a ' . $name . ' notice.');
        }
    }
}