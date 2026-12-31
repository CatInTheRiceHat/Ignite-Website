<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

$string['pluginname'] = 'Ignite Welcome';
$string['enabled'] = 'Welcome Screen and Tour';
$string['enabled_desc'] = 'The first time someone opens Home, a welcome screen greets them by name with their member number, '
    . 'then a short tour explains the fuse, badges, Courses, Campfire, Matches, the Shop and customizing Sol. It stops showing once they finish or skip it. '
    . 'To see it again, open /my/?welcome=1.';
$string['hello'] = 'Welcome to Ignite, {$a}!';
$string['number'] = 'You’re Ignite’s #{$a} Member';
$string['start'] = 'Show Me Around';
$string['skip'] = 'Skip Tour';
$string['next'] = 'Next';
$string['finish'] = 'Start Learning';
$string['finishfirst'] = 'Pick Your First Course';
$string['tour'] = 'Ignite Tour';
$string['count'] = '{$a->step} of {$a->steps}';
$string['inmenu'] = 'You’ll find it in this menu.';
// What the previews in the tour say.
$string['preview'] = 'Preview: {$a}';
$string['wholemonth'] = 'A Whole Month';
$string['boom'] = 'Boom! +{$a} Embers';
$string['embers'] = '{$a} Embers';
$string['weeks'] = '{$a} Weeks';
$string['step_fuse'] = 'Your Fuse';
$string['step_fuse_text'] = 'You get a new fuse every month. Passing quizzes and getting work graded earns XP, and XP burns the rope. '
    . 'It has three bombs, and the last one goes off at {$a} XP. Each bomb drops Embers, which you can spend on prizes.';
$string['step_badge'] = 'Your Monthly Badge';
$string['step_badge_text'] = 'Every month has its own badge. The first bomb gets you Bronze, the second Silver and the third Gold. '
    . 'The badges you earn stay on your profile.';
$string['step_courses'] = 'Courses';
$string['step_courses_text'] = 'Pick something you want to learn and enroll. Your courses then show up on Home, so you can carry on where you left off.';
$string['step_campfire'] = 'Campfire';
$string['step_campfire_text'] = 'A Campfire is your team. Choose one, and the XP you earn counts for the team too. '
    . 'Teams compete for the Campfire Cup every month, and their place earns members Embers.';
$string['step_matches'] = 'Matches';
$string['step_matches_text'] = 'Matches are contests between Ignite students. Send in your entry before the deadline, '
    . 'then vote for your favorite. The top three win Embers and a spot in the Hall of Flame.';
$string['step_shop'] = 'Shop';
$string['step_shop_text'] = 'Trade your Embers for real prizes, like a notebook, a Sol plush keychain and a tote bag.';
$string['step_shop_text_minimum'] = 'Trade your Embers for real prizes, like a notebook, a Sol plush keychain and a tote bag. '
    . 'Save up first: a package needs at least {$a} Embers of prizes in it.';
$string['step_sol'] = 'Customize Your Sol';
$string['step_sol_text'] = 'Your profile picture can be a Sol in any hat you like. Press your picture up here, open your profile, '
    . 'then choose Customize Your Sol.';
// A note staff left for one person.
$string['stop_alt'] = 'Sol sighing and holding up a stop sign';
$string['note_alt'] = 'Sol waving, with a tool belt and a toolbox';
$string['stop_close'] = 'Got It';
// The announcement of the translated courses.
$string['languages_title'] = 'Courses in Your Language';
$string['languages_text'] = 'The lessons and quizzes in our six open courses now come in 12 more languages. Press the globe at the top of the page to pick yours.';
$string['languages_left'] = 'Slides, videos, Kahoots, Quizlets and Google Docs are still in English for now.';
$string['languages_alt'] = 'Sol reading a book';
// The announcement about inviting friends.
$string['news_member'] = 'You have your own invite link now! When a new friend uses it to make an account and signs in, they get {$a->welcome} Embers. '
    . 'You get {$a->first} Embers for your first friend, and more as you bring more.';
$string['news_member_go'] = 'Get My Invite Link';
$string['news_noteam'] = 'Join a Campfire team to get your own invite link. When a new friend uses it to make an account and signs in, they get {$a->welcome} Embers. '
    . 'You get {$a->first} Embers for your first friend, and more as you bring more.';
$string['news_noteam_go'] = 'Pick a Campfire';
$string['news_close'] = 'Close';
$string['privacy:done'] = 'Whether the person has finished or skipped the welcome screen and tour.';
$string['privacy:number'] = 'The person’s member number, which is their place in the order accounts were made.';
$string['privacy:news'] = 'The announcements on Home that the person has closed.';
$string['privacy:stop'] = 'A note from Ignite staff that pops up on the person’s Home until they close it.';
