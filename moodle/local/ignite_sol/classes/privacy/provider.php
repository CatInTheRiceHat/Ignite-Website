<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol\privacy;

use core_privacy\local\metadata\collection;
use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\approved_userlist;
use core_privacy\local\request\contextlist;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;

defined('MOODLE_INTERNAL') || die();

final class provider implements \core_privacy\local\metadata\provider,
        \core_privacy\local\request\plugin\provider,
        \core_privacy\local\request\core_userlist_provider {
    public static function get_metadata(collection $collection): collection {
        $collection->add_database_table('local_ignite_sol_msg', [
            'userid' => 'privacy:userid', 'courseid' => 'privacy:courseid', 'cmid' => 'privacy:cmid',
            'question' => 'privacy:question', 'selection' => 'privacy:selection', 'answer' => 'privacy:answer',
            'concern' => 'privacy:concern', 'lang' => 'privacy:lang', 'timecreated' => 'privacy:timecreated',
        ], 'privacy:messages');
        $collection->add_database_table('local_ignite_sol_work', [
            'userid' => 'privacy:userid', 'courseid' => 'privacy:courseid', 'cmid' => 'privacy:cmid',
            'verdict' => 'privacy:verdict', 'feedback' => 'privacy:feedback', 'concern' => 'privacy:concern',
            'timemodified' => 'privacy:timecreated',
        ], 'privacy:work');
        $collection->add_user_preference('local_ignite_sol_notice', 'privacy:notice');
        $collection->add_user_preference('local_ignite_sol_lang', 'privacy:lang');
        $collection->add_user_preference(\local_ignite_sol\memory::PREFERENCE, 'privacy:memory');
        // No name, email address or account ID leaves Moodle: only the lesson, the student's own words and, when
        // staff switch it on, their progress in the course.
        $collection->add_external_location_link('solservice', [
            'question' => 'privacy:question', 'selection' => 'privacy:selection', 'work' => 'privacy:sentwork',
            'progress' => 'privacy:progress',
        ], 'privacy:service');
        return $collection;
    }

    public static function get_contexts_for_userid(int $userid): contextlist {
        global $DB;
        $list = new contextlist();
        if (self::has_data($userid)) {
            $list->add_user_context($userid);
        }
        return $list;
    }

    public static function get_users_in_context(userlist $userlist): void {
        global $DB;
        $context = $userlist->get_context();
        if ($context instanceof \context_user &&
                self::has_data((int)$context->instanceid)) {
            $userlist->add_user($context->instanceid);
        }
    }

    public static function export_user_data(approved_contextlist $contextlist): void {
        global $DB;
        $userid = (int)$contextlist->get_user()->id;
        $context = \context_user::instance($userid);
        if (!in_array($context->id, $contextlist->get_contextids())) {
            return;
        }
        $rows = $DB->get_records('local_ignite_sol_msg', ['userid' => $userid], 'id',
            'id, courseid, cmid, thread, mode, question, selection, answer, concern, lang, timecreated');
        foreach ($rows as $row) {
            unset($row->id);
        }
        $checked = $DB->get_records('local_ignite_sol_work', ['userid' => $userid], 'id',
            'id, kind, courseid, cmid, state, verdict, feedback, concern, timecreated, timemodified');
        foreach ($checked as $row) {
            unset($row->id);
        }
        writer::with_context($context)->export_data([get_string('pluginname', 'local_ignite_sol')],
            (object)['chats' => array_values($rows), 'checked' => array_values($checked)]);
    }

    public static function delete_data_for_all_users_in_context(\context $context): void {
        if ($context instanceof \context_user) {
            self::erase_user((int)$context->instanceid);
        }
    }

    public static function delete_data_for_user(approved_contextlist $contextlist): void {
        $userid = (int)$contextlist->get_user()->id;
        if (in_array(\context_user::instance($userid)->id, $contextlist->get_contextids())) {
            self::erase_user($userid);
        }
    }

    public static function delete_data_for_users(approved_userlist $userlist): void {
        $context = $userlist->get_context();
        if ($context instanceof \context_user && in_array($context->instanceid, $userlist->get_userids())) {
            self::erase_user((int)$context->instanceid);
        }
    }

    public static function erase_user(int $userid): void {
        global $DB;
        $DB->delete_records('local_ignite_sol_msg', ['userid' => $userid]);
        $DB->delete_records('local_ignite_sol_work', ['userid' => $userid]);
    }

    private static function has_data(int $userid): bool {
        global $DB;
        return $DB->record_exists('local_ignite_sol_msg', ['userid' => $userid])
            || $DB->record_exists('local_ignite_sol_work', ['userid' => $userid]);
    }

    /** A deleted account takes its chats with it. */
    public static function user_deleted(\core\event\user_deleted $event): void {
        self::erase_user((int)$event->objectid);
    }
}