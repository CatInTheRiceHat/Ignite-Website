<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * Sign-up without the confirmation email.
 *
 * Moodle's email sign-up makes the account, then emails a link the person must click before they can
 * log in, and shows an error when that email cannot be sent. This makes the same account already
 * confirmed, sends nothing, and shows the words Moodle uses once a link has been clicked. Nobody
 * checks the email address.
 *
 * It only decides whether an account is confirmed. Who may log in, and from when, is still up to the
 * launch gate and the login page.
 */
final class instant {
    /** Whether sign-ups are being created here. It stands in for the email method only. */
    public static function applies(): bool {
        global $CFG;
        $confirm = get_config('local_ignite_signup', 'confirmemail');
        // A switch that was never set counts as on: only someone who turned it off skips the email.
        return $confirm !== false && !$confirm && ($CFG->registerauth ?? '') === 'email';
    }

    /** Sign-up page entry point: called once the form is valid, before Moodle creates an account. */
    public static function handle(\stdClass $data): void {
        global $SCRIPT, $PAGE, $OUTPUT;

        // Only the sign-up page can show the result; app and service sign-ups stay native.
        if (($SCRIPT ?? '') !== '/login/signup.php' || !self::applies()) {
            return;
        }
        // Connecting a repeat sign-up to a staff-made account comes first: it ends the request when it does.
        signup_merge::handle($data);
        $user = self::create($data);

        $PAGE->set_pagelayout('login');
        $PAGE->set_title(get_string('confirmed'));
        $PAGE->set_heading($PAGE->course->fullname);
        echo $OUTPUT->header();
        // Moodle's own words for a confirmed account, "Thanks, name" and "Your registration has been
        // confirmed", centred like "Welcome back" on the login page, which is where Continue goes.
        echo $OUTPUT->heading(get_string('thanks') . ', ' . s(fullname($user)), 1, 'h2 text-center');
        echo \html_writer::tag('p', get_string('confirmed'), ['class' => 'text-center mb-4']);
        echo $OUTPUT->continue_button(new \moodle_url('/login/index.php'));
        echo $OUTPUT->footer();
        // The request ends here, so the native sign-up never runs and never tries to send its email.
        exit;
    }

    /**
     * Make the account the way the email sign-up does, but already confirmed and with no email.
     *
     * @param \stdClass $user validated sign-up form data, with the password as typed
     * @return \stdClass the same data with the new account's id
     */
    public static function create(\stdClass $user): \stdClass {
        global $CFG;
        require_once($CFG->dirroot . '/user/profile/lib.php');
        require_once($CFG->dirroot . '/user/lib.php');

        $plainpassword = $user->password;
        $user->password = hash_internal_user_password($plainpassword);
        $user->confirmed = 1;
        if (empty($user->calendartype)) {
            $user->calendartype = $CFG->calendartype;
        }
        $user->id = user_create_user($user, false, false);
        user_add_password_history($user->id, $plainpassword);
        profile_save_data($user);
        // Other plugins record the agreed policies and their own defaults from this event.
        \core\event\user_created::create_from_userid($user->id)->trigger();
        return $user;
    }
}