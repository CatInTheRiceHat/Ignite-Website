<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$callbacks = [
    // Right after a sign-in with an outside account such as Google. Ahead of the launch gate (100), which signs
    // students out before launch: a wrong join must be undone first.
    ['hook' => \core_user\hook\after_login_completed::class,
        'callback' => '\local_ignite_signup\provider_login::after_login',
        'priority' => 200],
    // Right after any sign-in: the form, an emailed confirmation link, a new password. Before launch only staff stay in.
    ['hook' => \core_user\hook\after_login_completed::class,
        'callback' => '\local_ignite_signup\gate::after_login'],
    // The login page a refused student is sent back to says why.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_signup\gate::login_notice'],
    // Before the login page reads its form: an email that several accounts share becomes the one username the password fits.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_signup\resolver::before_login'],
    // The login page someone was turned back to says why.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_signup\provider_login::login_notice'],
    // A Google or Microsoft button that no longer works leads on instead of to an error page.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_signup\provider_login::stale_button'],
    // So does pressing No at Google or Microsoft.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_signup\provider_login::turned_away'],
    // The login page: someone already signed in goes to Home, a login is sent once, and a refused one says to make an account first.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_signup\login_page::arrive'],
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite_signup\login_page::finish'],
    // The agreements accepted before the sign-up page go with a new account made through the provider.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_signup\provider_login::remember_agreements'],
    // The agreements are all on one page, each with its check box.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_signup\agreements::one_page'],
    // Moodle's own profile form gives way to the short page with the sign-up questions.
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_signup\details::skip_profile_form'],
    // A new Google or Microsoft account may see Home first. After the launch gate (100) and a wrong join (200).
    ['hook' => \core_user\hook\after_login_completed::class,
        'callback' => '\local_ignite_signup\home_first::after_login',
        'priority' => 50],
    ['hook' => \core\hook\after_config::class,
        'callback' => '\local_ignite_signup\home_first::start'],
    // The login page's button goes above its form.
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite_signup\provider_login::login_page'],
    // A box left unchecked on the agreements page is pointed out on the spot.
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite_signup\agreements::missed_boxes'],
    // A mistyped email address is pointed out on Edit Profile and Forgot Password too.
    ['hook' => \core\hook\output\before_footer_html_generation::class,
        'callback' => '\local_ignite_signup\details::typo_script'],
];