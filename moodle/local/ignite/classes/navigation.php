<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

final class navigation {
    public static function items(): array {
        global $CFG;
        if (!isloggedin() || isguestuser() || !access::enabled() ||
                !has_capability('local/ignite:use', \context_system::instance())) { return []; }
        $items = ['local_ignite' => ['label' => get_string('dash_dashboard', 'local_ignite'), 'path' => !empty($CFG->enabledashboard) ? '/my/' : '/local/ignite/index.php'],
            'local_ignite_explore' => ['label' => get_string('nav_explore', 'local_ignite'), 'path' => '/course/index.php']];
        if (access::enabled('passport')) { $items['local_ignite_passport'] = ['label' => get_string('passport', 'local_ignite'), 'path' => '/local/ignite/passport.php']; }
        if (access::enabled('torchboard')) { $items['local_ignite_torchboard'] = ['label' => get_string('torchboard', 'local_ignite'), 'path' => '/local/ignite/torchboard.php']; }
        if (access::enabled('fuse') && access::enabled('shop')) { $items['local_ignite_shop'] = ['label' => get_string('shop', 'local_ignite'), 'path' => '/local/ignite/shop.php']; }
        return $items;
    }
    public static function primary(\core\hook\navigation\primary_extend $hook): void {
        global $SCRIPT;
        $items = self::items();
        if (!$items) { return; }
        foreach (['home', 'myhome', 'mycourses', 'siteadminnode'] as $key) {
            if ($node = $hook->primaryview->get($key)) { $node->remove(); }
        }
        foreach ($items as $key => $item) {
            $node = $hook->primaryview->add($item['label'], new \moodle_url($item['path']), \navigation_node::TYPE_CUSTOM, null, $key);
            if ($key === 'local_ignite' && $SCRIPT === '/local/ignite/index.php') { $node->make_active(); }
        }
    }
    /** The signed-in learner's lifetime level, linking to the profile that explains it. */
    public static function level(\renderer_base $renderer): string {
        if (!self::items() || \core_user::awaiting_action()) { return ''; }
        $progress = xp::profile_current();
        return $renderer->render_from_template('local_ignite/nav_level', [
            'label' => get_string('navlevel', 'local_ignite', $progress->level),
            'detail' => get_string('xpnextlevel', 'local_ignite', $progress),
            'percent' => (int)floor(100 * $progress->withinlevel / max(1, $progress->levelstep)),
            'url' => (new \moodle_url('/user/profile.php'))->out(false),
        ]);
    }
    /** The lines of Moodle's "User menu items" setting that Ignite's account menu leaves out. Profile and Grades stay. */
    public const HIDDEN_MENU = ['calendar,core_calendar|/calendar/view.php?view=month', 'privatefiles,moodle|/user/files.php',
        'reports,core_reportbuilder|/reportbuilder/index.php'];

    /** That setting without those lines. A line staff have added or reworded is not one of them, so it is kept. */
    public static function menu_setting(string $setting): string {
        return implode("\n", array_filter(preg_split('/\R/', $setting),
            static fn(string $line): bool => !in_array(trim($line), self::HIDDEN_MENU, true)));
    }

    /** Site administration stays in Moodle's account menu for the people allowed to open it. Home lists the courses. */
    public static function user_menu(\core_user\hook\extend_user_menu $hook): void {
        global $PAGE;
        if (!self::items()) { return; }
        $node = $PAGE->settingsnav->find('siteadministration', \navigation_node::TYPE_SITE_ADMIN);
        if (!$node) { $node = $PAGE->settingsnav->find('root', \navigation_node::TYPE_SITE_ADMIN); }
        if ($node) {
            $hook->add_navitem((object)['itemtype' => 'link', 'title' => (string)$node->text, 'url' => $node->action()]);
        }
    }
}
