<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

/** Native callback on every page that needs a sign-in, so a student who was already signed in is covered too. */
function local_ignite_launchgate_after_require_login($courseorid, $autologinguest, $cm, $setwantsurltome, $preventredirect): void {
    \local_ignite_launchgate\gate::enforce((bool)$preventredirect);
}

/** Native callback before every web service function, which is how the Moodle app uses the site. */
function local_ignite_launchgate_override_webservice_execution($function, $params) {
    \local_ignite_launchgate\gate::refuse_service((string)($function->name ?? ''));
    return false; // Nothing is overridden: Moodle goes on to run the real function.
}
