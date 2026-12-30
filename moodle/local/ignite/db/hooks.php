<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$callbacks = [
    // A learner's first visit to a course opens its first lesson.
    ['hook' => \core\hook\output\before_http_headers::class,
        'callback' => '\local_ignite\first_lesson::open'],
    ['hook' => \core\hook\output\before_http_headers::class,
        'callback' => '\local_ignite\course_pages::mark'],
    ['hook' => \core\hook\output\before_http_headers::class,
        'callback' => '\local_ignite\grading_screen::mark'],
    ['hook' => \core\hook\output\before_http_headers::class,
        'callback' => '\local_ignite\course_catalog::look'],
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite\first_lesson::footer'],
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite\xp::activity_receipt', 'priority' => 160],
    // After an activity's XP line and before its comments: the way to the next step.
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite\course_pages::footer', 'priority' => 150],
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite\grading_screen::footer'],
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite\course_catalog::footer'],
    // A higher priority runs first, which puts the course panels above the month's badge.
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite\my_courses::footer', 'priority' => 200],
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite\fuse::footer'],
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite\grades::footer'],
    ['hook' => \core_completion\hook\after_cm_completion_updated::class,
        'callback' => '\local_ignite\xp::completion_updated'],
    // Grades changed in bulk send no event, so a referral is looked at again from here.
    ['hook' => \core_completion\hook\after_cm_completion_updated::class,
        'callback' => '\local_ignite\referrals::completion_updated'],
    // The start of the pages where a sign-up is cancelled or an email address is confirmed.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite\referral_signup::page'],
    // Any sign-in uses up an invite link. Ahead of the sign-up plugin (200), which may send the person on from there.
    ['hook' => \core_user\hook\after_login_completed::class,
        'callback' => '\local_ignite\referral_signup::signed_in', 'priority' => 300],
    ['hook' => \core_user\hook\extend_user_menu::class,
        'callback' => '\local_ignite\navigation::user_menu'],
    ['hook' => \core\hook\navigation\primary_extend::class,
        'callback' => '\local_ignite\navigation::primary'],
];