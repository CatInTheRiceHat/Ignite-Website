<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig && has_capability('local/ignite:configure', context_system::instance())) {
    $settings = new admin_settingpage('local_ignite', get_string('pluginname', 'local_ignite'),
        ['moodle/site:config', 'local/ignite:configure']);
    $settings->add(new admin_setting_configcheckbox('local_ignite/enabled',
        get_string('enabled', 'local_ignite'), get_string('enabled_desc', 'local_ignite'), 0));
    foreach (\local_ignite\access::FEATURES as $feature) {
        $settings->add(new admin_setting_configcheckbox('local_ignite/' . $feature,
            get_string($feature, 'local_ignite'), get_string($feature . '_desc', 'local_ignite'), 0));
    }
    $settings->add(new \local_ignite\admin\catalog_setting('local_ignite/catalog',
        get_string('catalog', 'local_ignite'), get_string('catalog_desc', 'local_ignite'),
        \local_ignite\catalog::EMPTY, PARAM_RAW, 80, 16));
    $settings->add(new admin_setting_configselect('local_ignite/hearthtiming',
        get_string('hearthtiming', 'local_ignite'), get_string('hearthtiming_desc', 'local_ignite'),
        'afterchallenge', ['afterchallenge' => get_string('timing_afterchallenge', 'local_ignite'),
            'initial' => get_string('timing_initial', 'local_ignite')]));
    $settings->add(new \local_ignite\admin\selection_route_setting('local_ignite/hearthselectionroute',
        get_string('selectionroute', 'local_ignite'), get_string('selectionroute_desc', 'local_ignite'), '', PARAM_RAW));
    foreach (['xpaward' => \local_ignite\xp::DEFAULT_AWARD, 'xplevelstep' => \local_ignite\xp::DEFAULT_LEVEL_STEP,
            'fusegoal' => \local_ignite\fuse::DEFAULT_GOAL, 'fuseblast' => \local_ignite\fuse::DEFAULT_BLAST] as $key => $default) {
        $settings->add(new admin_setting_configtext('local_ignite/' . $key, get_string($key, 'local_ignite'),
            get_string($key . '_desc', 'local_ignite'), $default, '/^[1-9][0-9]{0,8}$/', 9));
    }
    // Zero switches off XP for activities without a grade.
    $settings->add(new admin_setting_configtext('local_ignite/xpopen', get_string('xpopen', 'local_ignite'),
        get_string('xpopen_desc', 'local_ignite'), \local_ignite\xp::DEFAULT_OPEN, '/^[0-9]{1,5}$/', 5));
    // Zero switches the monthly limit off.
    $settings->add(new admin_setting_configtext('local_ignite/xpopenmonth', get_string('xpopenmonth', 'local_ignite'),
        get_string('xpopenmonth_desc', 'local_ignite'), \local_ignite\xp::DEFAULT_OPEN_MONTH, '/^[0-9]{1,5}$/', 5));
    // The Shop's limits on cashing in. Zero switches a limit off.
    foreach (['shopminimum' => \local_ignite\shop::DEFAULT_MINIMUM, 'shopwait' => \local_ignite\shop::DEFAULT_WAIT] as $key => $default) {
        $settings->add(new admin_setting_configtext('local_ignite/' . $key, get_string($key, 'local_ignite'),
            get_string($key . '_desc', 'local_ignite'), $default, '/^[0-9]{1,5}$/', 5));
    }
    $onboardingsetting = new \local_ignite\admin\onboarding_setting('local_ignite/onboardingconfig',
        get_string('onboardingconfig', 'local_ignite'), get_string('onboardingconfig_desc', 'local_ignite'),
        \local_ignite\onboarding_config::EMPTY, PARAM_RAW, 80, 12);
    $onboardingsetting->set_updatedcallback('\\local_ignite\\reports::invalidate');
    $settings->add($onboardingsetting);
    // Optional recommendation quiz deliberately has no setting or stored traits in this phase.
    $settings->add(new \local_ignite\admin\passport_setting('local_ignite/passportcatalog',
        get_string('passport_catalog', 'local_ignite'), get_string('passport_catalog_desc', 'local_ignite'),
        \local_ignite\passport_catalog::EMPTY, PARAM_RAW, 80, 16));
    $settings->add(new admin_setting_configcheckbox('local_ignite/dashboardlanding',
        get_string('dash_landing', 'local_ignite'), get_string('dash_landing_desc', 'local_ignite'), 0));
    $settings->add(new \local_ignite\admin\heat_setting('local_ignite/heatconfig',
        get_string('dash_heatconfig', 'local_ignite'), get_string('dash_heatconfig_desc', 'local_ignite'),
        \local_ignite\heat_stages::EMPTY, PARAM_RAW, 80, 12));
    $policy=new \local_ignite\admin\policy_setting('local_ignite/onboardingpolicy',
        get_string('policy_title','local_ignite'),get_string('policy_desc','local_ignite'),
        \local_ignite\onboarding_policy::EMPTY,PARAM_RAW,80,12);
    $policy->set_updatedcallback('\\local_ignite\\reports::invalidate');
    $settings->add($policy);
    // Donations: the two secrets from Givebutter are kept encrypted. The rest only changes when the campaign's form does.
    $settings->add(new admin_setting_encryptedpassword('local_ignite/givebuttersecret',
        get_string('givebuttersecret', 'local_ignite'), get_string('givebuttersecret_desc', 'local_ignite',
            (new moodle_url('/local/ignite/givebutter.php'))->out(false))));
    $settings->add(new admin_setting_encryptedpassword('local_ignite/givebutterkey',
        get_string('givebutterkey', 'local_ignite'), get_string('givebutterkey_desc', 'local_ignite')));
    foreach (\local_ignite\givebutter::DEFAULTS as $key => $default) {
        $settings->add(new admin_setting_configtext('local_ignite/' . $key, get_string($key, 'local_ignite'),
            get_string($key . '_desc', 'local_ignite'), $default, '/^[A-Za-z0-9]{1,20}$/', 12));
    }
    // Gift cards for parents: who sends them. What they are worth and how much may be spent is on their own page.
    $settings->add(new admin_setting_configcheckbox('local_ignite/giftreview',
        get_string('giftreview', 'local_ignite'), get_string('giftreview_desc', 'local_ignite'), 1));
    $settings->add(new admin_setting_configcheckbox('local_ignite/familyopen',
        get_string('familyopen', 'local_ignite'), get_string('familyopen_desc', 'local_ignite'), 0));
    $settings->add(new admin_setting_configcheckbox('local_ignite/familyauto',
        get_string('familyauto', 'local_ignite'), get_string('familyauto_desc', 'local_ignite'), 0));
    $settings->add(new admin_setting_configcheckbox('local_ignite/giftreal',
        get_string('giftreal', 'local_ignite'), get_string('giftreal_desc', 'local_ignite'), 0));
    $routes = ['' => get_string('giftroute_none', 'local_ignite')];
    foreach (\local_ignite\giftcards\routes::choices() as $route) {
        $routes[$route] = get_string('giftroute_' . str_replace('-', '_', $route), 'local_ignite');
    }
    $settings->add(new admin_setting_configselect('local_ignite/giftroute',
        get_string('giftroute', 'local_ignite'), get_string('giftroute_desc', 'local_ignite'), '', $routes));
    foreach (['sandbox', 'production'] as $mode) {
        $settings->add(new admin_setting_encryptedpassword('local_ignite/giftogram' . $mode . 'key',
            get_string('giftogramkey_' . $mode, 'local_ignite'), get_string('giftogramkey_desc_' . $mode, 'local_ignite')));
        $settings->add(new admin_setting_configtextarea('local_ignite/giftogram' . $mode . 'campaigns',
            get_string('giftogramcampaigns_' . $mode, 'local_ignite'), get_string('giftogramcampaigns_desc', 'local_ignite'), '', PARAM_TEXT, 60, 3));
    }
    $ADMIN->add('localplugins', $settings);
    $ADMIN->add('reports',new admin_externalpage('local_ignite_report',get_string('report_title','local_ignite'),
        new moodle_url('/local/ignite/report.php'),'local/ignite:viewreport'));
    $ADMIN->add('localplugins',new admin_externalpage('local_ignite_setup',get_string('setup_title','local_ignite'),
        new moodle_url('/local/ignite/setup.php'),['moodle/site:config','local/ignite:configure']));
    foreach (['cupreview' => 'cupreview', 'hearthsetup' => 'draftsetup', 'hearthchallenges' => 'hearthchallenges'] as $route => $label) {
        $ADMIN->add('localplugins', new admin_externalpage('local_ignite_' . $route,
            get_string($label, 'local_ignite'), new moodle_url('/local/ignite/' . $route . '.php'),
            ['moodle/site:config', 'local/ignite:configure']));
    }
    $ADMIN->add('localplugins', new admin_externalpage('local_ignite_houses',
        get_string('managehouses', 'local_ignite'), new moodle_url('/local/ignite/houses.php'),
        ['moodle/site:config', 'local/ignite:configure']));
    $ADMIN->add('localplugins', new admin_externalpage('local_ignite_orders',
        get_string('shop_orders', 'local_ignite'), new moodle_url('/local/ignite/orders.php'),
        ['moodle/site:config', 'local/ignite:configure']));
    $ADMIN->add('localplugins', new admin_externalpage('local_ignite_gifts',
        get_string('gift_desk', 'local_ignite'), new moodle_url('/local/ignite/gifts.php'),
        ['moodle/site:config', 'local/ignite:configure']));
    $ADMIN->add('localplugins', new admin_externalpage('local_ignite_family',
        get_string('familydesk', 'local_ignite'), new moodle_url('/local/ignite/familydesk.php'),
        ['moodle/site:config', 'local/ignite:configure']));
    $ADMIN->add('localplugins', new admin_externalpage('local_ignite_viewas',
        get_string('viewas', 'local_ignite'), new moodle_url('/local/ignite/viewas.php'),
        ['moodle/site:config', 'local/ignite:configure']));
}

if (!$hassiteconfig && has_capability('local/ignite:viewreport',context_system::instance())) {
    $ADMIN->add('reports',new admin_externalpage('local_ignite_report',get_string('report_title','local_ignite'),
        new moodle_url('/local/ignite/report.php'),'local/ignite:viewreport'));
}
