<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_comments\privacy;

use core_privacy\local\metadata\collection;
use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\approved_userlist;
use core_privacy\local\request\contextlist;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;
use local_ignite_comments\thread;

defined('MOODLE_INTERNAL') || die();

/** A person's comments and upvotes belong to the activities they were made under. */
final class provider implements \core_privacy\local\metadata\provider,
        \core_privacy\local\request\plugin\provider,
        \core_privacy\local\request\core_userlist_provider {
    public static function get_metadata(collection $collection): collection {
        $collection->add_database_table('local_ignite_comments', [
            'userid' => 'privacy:userid', 'cmid' => 'privacy:cmid', 'content' => 'privacy:content', 'state' => 'privacy:state',
            'reason' => 'privacy:reason', 'timecreated' => 'privacy:timecreated', 'timeedited' => 'privacy:timeedited',
        ], 'privacy:comments');
        $collection->add_database_table('local_ignite_comments_vote', [
            'userid' => 'privacy:voter', 'commentid' => 'privacy:commentid', 'timecreated' => 'privacy:timevoted',
        ], 'privacy:votes');
        return $collection;
    }

    public static function get_contexts_for_userid(int $userid): contextlist {
        $list = new contextlist();
        $params = ['level' => CONTEXT_MODULE, 'userid' => $userid];
        $list->add_from_sql("SELECT ctx.id FROM {context} ctx
              JOIN {local_ignite_comments} c ON c.cmid = ctx.instanceid
             WHERE ctx.contextlevel = :level AND c.userid = :userid", $params);
        $list->add_from_sql("SELECT ctx.id FROM {context} ctx
              JOIN {local_ignite_comments} c ON c.cmid = ctx.instanceid
              JOIN {local_ignite_comments_vote} v ON v.commentid = c.id
             WHERE ctx.contextlevel = :level AND v.userid = :userid", $params);
        return $list;
    }

    public static function get_users_in_context(userlist $userlist): void {
        $context = $userlist->get_context();
        if (!$context instanceof \context_module) {
            return;
        }
        $params = ['cmid' => (int)$context->instanceid];
        $userlist->add_from_sql('userid', 'SELECT userid FROM {local_ignite_comments} WHERE cmid = :cmid AND userid <> 0', $params);
        $userlist->add_from_sql('userid', 'SELECT v.userid FROM {local_ignite_comments_vote} v
              JOIN {local_ignite_comments} c ON c.id = v.commentid WHERE c.cmid = :cmid', $params);
    }

    public static function export_user_data(approved_contextlist $contextlist): void {
        global $DB;
        $userid = (int)$contextlist->get_user()->id;
        foreach ($contextlist->get_contexts() as $context) {
            if (!$context instanceof \context_module) {
                continue;
            }
            $cmid = (int)$context->instanceid;
            $comments = $DB->get_records('local_ignite_comments', ['cmid' => $cmid, 'userid' => $userid], 'id',
                'id, parent, content, state, reason, votes, timecreated, timeedited');
            $upvoted = $DB->get_records_sql('SELECT v.id, v.commentid, v.timecreated FROM {local_ignite_comments_vote} v
                  JOIN {local_ignite_comments} c ON c.id = v.commentid
                 WHERE c.cmid = :cmid AND v.userid = :userid ORDER BY v.id', ['cmid' => $cmid, 'userid' => $userid]);
            foreach ($upvoted as $row) {
                unset($row->id);
            }
            if ($comments || $upvoted) {
                writer::with_context($context)->export_data([get_string('pluginname', 'local_ignite_comments')],
                    (object)['comments' => array_values($comments), 'upvoted' => array_values($upvoted)]);
            }
        }
    }

    public static function delete_data_for_all_users_in_context(\context $context): void {
        if ($context instanceof \context_module) {
            thread::purge('cmid', (int)$context->instanceid);
        }
    }

    public static function delete_data_for_user(approved_contextlist $contextlist): void {
        $userid = (int)$contextlist->get_user()->id;
        foreach ($contextlist->get_contexts() as $context) {
            if ($context instanceof \context_module) {
                thread::erase_user($userid, (int)$context->instanceid);
            }
        }
    }

    public static function delete_data_for_users(approved_userlist $userlist): void {
        $context = $userlist->get_context();
        if ($context instanceof \context_module) {
            foreach ($userlist->get_userids() as $userid) {
                thread::erase_user((int)$userid, (int)$context->instanceid);
            }
        }
    }
}