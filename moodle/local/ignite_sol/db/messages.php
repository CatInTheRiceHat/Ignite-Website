<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$both = ['defaults' => [
    'popup' => MESSAGE_PERMITTED + MESSAGE_DEFAULT_ENABLED,
    'email' => MESSAGE_PERMITTED + MESSAGE_DEFAULT_ENABLED,
]];
$messageproviders = [
    // Tells the safeguarding lead that a student's words to Sol suggested harm, abuse or a crisis.
    'safeguarding' => $both,
    // Tells site administrators that Sol is close to, or over, its monthly budget.
    'budget' => $both,
    // Tells staff that a piece of work or a forum post needs a person.
    'review' => $both,
    // Tells the safeguarding lead once a week how Sol was used, with no student named.
    'weekly' => $both,
    // Tells a student that Sol has checked their work and it is not complete yet.
    'feedback' => $both,
    // Tells a student that their forum post needs a change before classmates can see it.
    'moderation' => $both,
];
