<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_avatar\privacy;

use core_privacy\local\metadata\collection;
use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\approved_userlist;
use core_privacy\local\request\contextlist;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;
use local_ignite_avatar\avatar;

defined('MOODLE_INTERNAL') || die();

/** What a person's Sol wears, and the photo they had before him, belong to their own account. */
final class provider implements \core_privacy\local\metadata\provider,
        \core_privacy\local\request\plugin\provider,
        \core_privacy\local\request\core_userlist_provider {
    public static function get_metadata(collection $collection): collection {
        $collection->add_database_table('local_ignite_avatar', ['userid' => 'privacy:userid', 'headwear' => 'privacy:headwear',
            'eyewear' => 'privacy:eyewear', 'colors' => 'privacy:colors', 'skin' => 'privacy:skin', 'given' => 'privacy:given', 'timemodified' => 'privacy:timemodified'], 'privacy:avatar');
        $collection->add_subsystem_link('core_files', [], 'privacy:photo');
        return $collection;
    }

    public static function get_contexts_for_userid(int $userid): contextlist {
        $list = new contextlist();
        $list->add_from_sql('SELECT ctx.id FROM {context} ctx JOIN {local_ignite_avatar} a ON a.userid = ctx.instanceid
             WHERE ctx.contextlevel = :level AND a.userid = :userid', ['level' => CONTEXT_USER, 'userid' => $userid]);
        return $list;
    }

    public static function get_users_in_context(userlist $userlist): void {
        $context = $userlist->get_context();
        if ($context instanceof \context_user) {
            $userlist->add_from_sql('userid', 'SELECT userid FROM {local_ignite_avatar} WHERE userid = :userid', ['userid' => $context->instanceid]);
        }
    }

    public static function export_user_data(approved_contextlist $contextlist): void {
        global $DB;
        $userid = (int)$contextlist->get_user()->id;
        foreach ($contextlist->get_contexts() as $context) {
            $row = $context instanceof \context_user && (int)$context->instanceid === $userid ?
                $DB->get_record('local_ignite_avatar', ['userid' => $userid], 'headwear, eyewear, colors, skin, given, timemodified') : null;
            if ($row) {
                $path = [get_string('pluginname', 'local_ignite_avatar')];
                writer::with_context($context)->export_data($path, $row)
                    ->export_area_files($path, 'local_ignite_avatar', 'photo', 0);
            }
        }
    }

    public static function delete_data_for_all_users_in_context(\context $context): void {
        if ($context instanceof \context_user) {
            avatar::forget((int)$context->instanceid);
        }
    }

    public static function delete_data_for_user(approved_contextlist $contextlist): void {
        $userid = (int)$contextlist->get_user()->id;
        foreach ($contextlist->get_contexts() as $context) {
            if ($context instanceof \context_user && (int)$context->instanceid === $userid) {
                avatar::forget($userid);
            }
        }
    }

    public static function delete_data_for_users(approved_userlist $userlist): void {
        $context = $userlist->get_context();
        if ($context instanceof \context_user && in_array((int)$context->instanceid, array_map('intval', $userlist->get_userids()), true)) {
            avatar::forget((int)$context->instanceid);
        }
    }
}