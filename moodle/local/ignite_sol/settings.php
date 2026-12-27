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
    $ADMIN->add('reports', new admin_externalpage('local_ignite_sol_logs', get_string('logs', 'local_ignite_sol'),
        new moodle_url('/local/ignite_sol/logs.php'), 'local/ignite_sol:viewlogs'));
    $ADMIN->add('reports', new admin_externalpage('local_ignite_sol_queue', get_string('queue', 'local_ignite_sol'),
        new moodle_url('/local/ignite_sol/queue.php'), 'local/ignite_sol:viewlogs'));
}