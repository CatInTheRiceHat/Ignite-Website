<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * All the agreements on one page.
 *
 * Moodle first walks a person through every agreement on a page of its own, then asks for the check marks on one more
 * page. That last page already has each agreement's short version, a link to its full text and its check box, so
 * people go straight there. Every box still has to be checked, and Moodle records the answers as before.
 */
final class agreements {
    /** Moodle's page with the check boxes. */
    public const SCRIPT = '/admin/tool/policy/index.php';

    /** On the page until something has been sent, so that the "you need to acknowledge" warning can wait (styles.css). */
    public const FRESH = 'ignite-agreements-fresh';

    /** Hook: the start of every page. Counts the agreements as shown, which is all Moodle waits for before the check boxes. */
    public static function one_page(\core\hook\after_config $hook): void {
        global $CFG, $PAGE, $SCRIPT;
        if (($SCRIPT ?? '') !== self::SCRIPT || ($CFG->sitepolicyhandler ?? '') !== 'tool_policy') {
            return;
        }
        // An agreement set to be accepted on its own page is still shown on its own page.
        $versions = \tool_policy\api::get_current_versions_ids(\tool_policy\policy_version::AUDIENCE_LOGGEDIN);
        $cache = \cache::make('core', 'presignup');
        $cache->set('tool_policy_viewedpolicies', array_map('intval', array_values($versions)));
        // A visitor is only ever here on the way to Create Account. Moodle forgets that at the first accepted press, so a
        // second tap on the button led to the login page.
        if (!isloggedin() || isguestuser()) {
            $cache->set('tool_policy_issignup', 1);
        }
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
            $PAGE->add_body_class(self::FRESH);
        }
    }
}
