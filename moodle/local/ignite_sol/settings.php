<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $settings = new admin_settingpage('local_ignite_sol', get_string('pluginname', 'local_ignite_sol'));
    if ($ADMIN->fulltree) {
        $name = static fn(string $key): string => get_string($key, 'local_ignite_sol');
        // First on the page: whether students can see Sol, and what is still missing if they cannot.
        try {
            $missing = \local_ignite_sol\access::missing();
            $status = $missing ? $name('status_blocked') . html_writer::alist(array_map(
                    static fn(string $key): string => $name('missing_' . $key), $missing))
                : $name(!get_config('local_ignite_sol', 'enabled') ? 'status_off'
                    : (\local_ignite_sol\access::everyone() ? 'status_ready_everyone' : 'status_ready'));
        } catch (\Throwable $error) {
            $status = '';
        }
        $settings->add(new admin_setting_heading('local_ignite_sol/status', $name('status_title'), $status));

        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/enabled',
            $name('enabled'), $name('enabled_desc'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/grading',
            $name('grading'), $name('grading_desc'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/aiproof',
            $name('aiproof'), $name('aiproof_desc'), 1));
        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/moderation',
            $name('moderation'), $name('moderation_desc'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/answers',
            $name('answers'), $name('answers_desc'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/pastchats',
            $name('pastchats'), $name('pastchats_desc'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/progress',
            $name('progress'), $name('progress_desc'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/weekly',
            $name('weekly'), $name('weekly_desc'), 0));
        $settings->add(new admin_setting_configtext('local_ignite_sol/graderaccount',
            $name('graderaccount'), $name('graderaccount_desc'), '', PARAM_RAW_TRIMMED, 40));
        $settings->add(new admin_setting_configtext('local_ignite_sol/backendurl',
            $name('backendurl'), $name('backendurl_desc'), 'https://ignitefindyourfire.org/api/mentor', PARAM_URL, 60));
        $settings->add(new admin_setting_configpasswordunmask('local_ignite_sol/secret',
            $name('secret'), $name('secret_desc'), ''));

        $courses = [];
        foreach ($DB->get_records_select('course', 'id <> ?', [SITEID], 'fullname', 'id, fullname') as $course) {
            $courses[$course->id] = format_string($course->fullname, true, ['context' => context_system::instance()]);
        }
        $settings->add(new admin_setting_configmultiselect('local_ignite_sol/courses',
            $name('courses'), $name('courses_desc'), [], $courses));
        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/allcourses',
            $name('allcourses'), $name('allcourses_desc'), 0));
        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/everyone',
            $name('everyone'), $name('everyone_desc'), 0));
        $cohorts = [0 => $name('pilotcohort_none')];
        foreach ($DB->get_records_menu('cohort', null, 'name', 'id, name') as $id => $cohort) {
            $cohorts[$id] = format_string($cohort, true, ['context' => context_system::instance()]);
        }
        $settings->add(new admin_setting_configselect('local_ignite_sol/pilotcohort',
            $name('pilotcohort'), $name('pilotcohort_desc'), 0, $cohorts));

        $settings->add(new admin_setting_configtext('local_ignite_sol/safeguardinglead',
            $name('safeguardinglead'), $name('safeguardinglead_desc'), '', PARAM_RAW_TRIMMED, 40));
        $settings->add(new \local_ignite_sol\admin\helplines_setting('local_ignite_sol/helplines',
            $name('helplines'), $name('helplines_desc'), \local_ignite_sol\help::DEFAULT, PARAM_RAW, 80, 16));
        $settings->add(new admin_setting_configcheckbox('local_ignite_sol/helpconfirmed',
            $name('helpconfirmed'), $name('helpconfirmed_desc'), 0));
        $settings->add(new admin_setting_configtext('local_ignite_sol/humanhelp',
            $name('humanhelp'), $name('humanhelp_desc'), 'mailto:contact@ignitefindyourfire.org', PARAM_RAW_TRIMMED, 60));

        $settings->add(new admin_setting_configtext('local_ignite_sol/dailylimit', $name('dailylimit'),
            $name('dailylimit_desc'), \local_ignite_sol\limits::DEFAULT_DAILY, '/^[0-9]{1,4}$/', 5));
        $settings->add(new admin_setting_configtext('local_ignite_sol/monthlybudget', $name('monthlybudget'),
            $name('monthlybudget_desc'), \local_ignite_sol\limits::DEFAULT_BUDGET, '/^[0-9]{1,6}$/', 7));
        $settings->add(new admin_setting_configtext('local_ignite_sol/retentiondays', $name('retentiondays'),
            $name('retentiondays_desc'), \local_ignite_sol\task\cleanup::DEFAULT_DAYS, '/^[1-9][0-9]{0,3}$/', 5));
    }
    $ADMIN->add('localplugins', $settings);
}

if (has_capability('local/ignite_sol:viewlogs', context_system::instance())) {
    // A tab of its own in Site administration, right after General: what waits for a person comes first, with how many there are.
    $name = static fn(string $key): string => get_string($key, 'local_ignite_sol');
    $link = static fn(string $page, string $text, string $address, string $capability = 'local/ignite_sol:viewlogs'): admin_externalpage =>
        new admin_externalpage('local_ignite_sol_' . $page, $text, new moodle_url($address), $capability);
    try {
        $waiting = \local_ignite_sol\work::waiting();
        $waiting['campfire'] = class_exists(\local_ignite_forum\guard::class) ? count(\local_ignite_forum\guard::waiting()) : 0;
    } catch (\Throwable $error) {
        $waiting = []; // Not installed yet.
    }
    $count = static fn(string $what): string => empty($waiting[$what]) ? '' : " ($waiting[$what])";
    $ADMIN->add('root', new admin_category('local_ignite_sol_panel', $name('panel')), 'users');
    $ADMIN->add('local_ignite_sol_panel', $link('comments', $name('queue_comments') . $count('comments'), '/local/ignite_sol/queue.php?show=comments'));
    $ADMIN->add('local_ignite_sol_panel', $link('aboutai', $name('queue_aboutai') . $count('aboutai'), '/local/ignite_sol/queue.php?show=aboutai'));
    $ADMIN->add('local_ignite_sol_panel', $link('assignments', $name('queue_assignments') . $count('assignments'), '/local/ignite_sol/queue.php?show=assignments'));
    $ADMIN->add('local_ignite_sol_panel', $link('ai', $name('queue_ai') . $count('ai'), '/local/ignite_sol/queue.php?show=ai'));
    if (class_exists(\local_ignite_forum\guard::class)) {
        $ADMIN->add('local_ignite_sol_panel', $link('campfire', $name('panel_campfire') . $count('campfire'), '/local/ignite_forum/desk.php', 'local/ignite_forum:manage'));
    }
    $ADMIN->add('local_ignite_sol_panel', $link('queue', $name('panel_all'), '/local/ignite_sol/queue.php?show=all'));
    // Moodle gives a category a tab only when it has a group inside; without one it would sit under General.
    $ADMIN->add('local_ignite_sol_panel', new admin_category('local_ignite_sol_more', $name('panel_more')));
    $ADMIN->add('local_ignite_sol_more', $link('logs', $name('logs'), '/local/ignite_sol/logs.php'));
    $ADMIN->add('local_ignite_sol_more', $link('settings', $name('panel_settings'), '/admin/settings.php?section=local_ignite_sol', 'moodle/site:config'));
}

// A tab for teachers, right after Sol's: the work that waits for a mark in the courses where this person may mark. Course
// developers can open Site administration, and see this tab without seeing Sol's, which holds every student's chats. While Sol
// checks handed-in work there is no such tab.
try {
    $marking = \local_ignite_sol\marking::shown() ? \local_ignite_sol\marking::courses() : [];
    $tomark = $marking ? \local_ignite_sol\marking::counts(array_keys($marking)) : [];
} catch (\Throwable $error) {
    $marking = []; // Not installed yet.
}
if ($marking) {
    $number = static fn(int $waiting): string => $waiting ? " ($waiting)" : '';
    $ADMIN->add('root', new admin_category('local_ignite_sol_teachers', get_string('teachers', 'local_ignite_sol')), 'users');
    $ADMIN->add('local_ignite_sol_teachers', new admin_externalpage('local_ignite_sol_marking', get_string('marking', 'local_ignite_sol')
        . $number(array_sum($tomark)), new moodle_url('/local/ignite_sol/marking.php'), 'moodle/site:configview'));
    // The group inside is also what makes Moodle give this a tab of its own.
    $ADMIN->add('local_ignite_sol_teachers', new admin_category('local_ignite_sol_bycourse', get_string('marking_courses', 'local_ignite_sol')));
    foreach ($marking as $id => $coursename) {
        $ADMIN->add('local_ignite_sol_bycourse', new admin_externalpage('local_ignite_sol_marking' . $id, $coursename . $number($tomark[$id] ?? 0),
            new moodle_url('/local/ignite_sol/marking.php', ['course' => $id]), 'moodle/site:configview'));
    }
}
