<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol;

defined('MOODLE_INTERNAL') || die();

/** Notices to adults: the safeguarding lead about a worrying conversation, administrators about the budget. */
final class alerts {
    /**
     * Tell the safeguarding lead that a conversation needs them. The notice carries a link only: the student's
     * name and words stay in Moodle, behind sign-in.
     */
    public static function safeguarding(int $thread, string $coursename): void {
        $lead = access::lead();
        if (!$lead) {
            error_log('Ignite Sol: a conversation needs the safeguarding lead, but nobody is named in the settings.');
            return;
        }
        self::send($lead, 'safeguarding', get_string('alert_subject', 'local_ignite_sol'),
            get_string('alert_body', 'local_ignite_sol', $coursename),
            new \moodle_url('/local/ignite_sol/logs.php', ['thread' => $thread]));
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

    private static function send(\stdClass $to, string $name, string $subject, string $body, \moodle_url $url): void {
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
        $message->fullmessagehtml = text_to_html($body, false, false, true);
        $message->contexturl = $url->out(false);
        $message->contexturlname = get_string('logs', 'local_ignite_sol');
        try {
            message_send($message);
        } catch (\Throwable $error) {
            // The student already has their answer and the help card. The flag stays in the chat log.
            error_log('Ignite Sol: could not send a ' . $name . ' notice.');
        }
    }
}
