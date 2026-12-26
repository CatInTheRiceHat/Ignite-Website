<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_forum\privacy;

use core_privacy\local\metadata\collection;
use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\approved_userlist;
use core_privacy\local\request\contextlist;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;
use local_ignite_forum\board;

defined('MOODLE_INTERNAL') || die();

/** The forum belongs to the whole site, so everything a person did in it is in the site's own context. */
final class provider implements \core_privacy\local\metadata\provider,
        \core_privacy\local\request\plugin\provider,
        \core_privacy\local\request\core_userlist_provider {
    /** Tables with a person in them, and the column that names the person. */
    private const TABLES = ['local_ignite_forum' => 'userid', 'local_ignite_forum_vote' => 'userid', 'local_ignite_forum_choice' => 'userid', 'local_ignite_forum_flag' => 'userid',
        'local_ignite_forum_member' => 'userid'];

    public static function get_metadata(collection $collection): collection {
        $collection->add_database_table('local_ignite_forum', ['userid' => 'privacy:userid', 'title' => 'privacy:title', 'topic' => 'privacy:topic', 'room' => 'privacy:room', 'content' => 'privacy:content',
            'state' => 'privacy:state', 'reason' => 'privacy:reason', 'timecreated' => 'privacy:timecreated'], 'privacy:posts');
        $collection->add_database_table('local_ignite_forum_vote', ['userid' => 'privacy:userid', 'postid' => 'privacy:postid',
            'timecreated' => 'privacy:timecreated'], 'privacy:votes');
        $collection->add_database_table('local_ignite_forum_option', ['postid' => 'privacy:postid', 'words' => 'privacy:words'], 'privacy:options');
        $collection->add_database_table('local_ignite_forum_choice', ['userid' => 'privacy:userid', 'postid' => 'privacy:postid', 'optionid' => 'privacy:optionid',
            'timecreated' => 'privacy:timecreated'], 'privacy:choices');
        $collection->add_database_table('local_ignite_forum_flag', ['userid' => 'privacy:userid', 'postid' => 'privacy:postid', 'kind' => 'privacy:kind',
            'note' => 'privacy:note', 'byid' => 'privacy:byid', 'timecreated' => 'privacy:timecreated'], 'privacy:flags');
        $collection->add_database_table('local_ignite_forum_member', ['userid' => 'privacy:userid', 'paused' => 'privacy:paused',
            'noreport' => 'privacy:noreport', 'nophoto' => 'privacy:nophoto'], 'privacy:members');
        return $collection;
    }

    public static function get_contexts_for_userid(int $userid): contextlist {
        global $DB;
        $list = new contextlist();
        foreach (self::TABLES as $table => $column) {
            if ($DB->record_exists($table, [$column => $userid])) {
                $list->add_system_context();
                break;
            }
        }
        return $list;
    }

    public static function get_users_in_context(userlist $userlist): void {
        if ($userlist->get_context() instanceof \context_system) {
            foreach (self::TABLES as $table => $column) {
                $userlist->add_from_sql($column, "SELECT $column FROM {" . $table . "} WHERE $column <> 0", []);
            }
        }
    }

    public static function export_user_data(approved_contextlist $contextlist): void {
        global $DB;
        $userid = (int)$contextlist->get_user()->id;
        foreach ($contextlist->get_contexts() as $context) {
            if (!$context instanceof \context_system) {
                continue;
            }
            $posts = $DB->get_records('local_ignite_forum', ['userid' => $userid], 'id', 'id, parent, room, title, topic, content, state, reason, votes, timecreated, timeedited');
            foreach (board::polls(array_keys($posts)) as $id => $options) {
                $posts[$id]->poll = array_values($options);
            }
            // Who reported a post is left out: that is about someone else.
            writer::with_context($context)->export_data([get_string('pluginname', 'local_ignite_forum')], (object)[
                'posts' => array_values($posts),
                'upvoted' => array_values($DB->get_records('local_ignite_forum_vote', ['userid' => $userid], 'id', 'id, postid, timecreated')),
                'pollvotes' => array_values($DB->get_records_sql('SELECT c.id, c.postid, o.words, c.timecreated FROM {local_ignite_forum_choice} c
                      JOIN {local_ignite_forum_option} o ON o.id = c.optionid WHERE c.userid = :userid ORDER BY c.id', ['userid' => $userid])),
                'notes' => array_values($DB->get_records('local_ignite_forum_flag', ['userid' => $userid], 'id', 'id, postid, kind, timecreated, timesettled')),
                'switchedoff' => array_values($DB->get_records('local_ignite_forum_member', ['userid' => $userid], 'id', 'id, paused, noreport, nophoto')),
            ]);
        }
    }

    public static function delete_data_for_all_users_in_context(\context $context): void {
        global $DB;
        if ($context instanceof \context_system) {
            foreach (array_merge(array_keys(self::TABLES), ['local_ignite_forum_option']) as $table) {
                $DB->delete_records($table);
            }
        }
    }

    public static function delete_data_for_user(approved_contextlist $contextlist): void {
        foreach ($contextlist->get_contexts() as $context) {
            if ($context instanceof \context_system) {
                board::erase_user((int)$contextlist->get_user()->id);
            }
        }
    }

    public static function delete_data_for_users(approved_userlist $userlist): void {
        if ($userlist->get_context() instanceof \context_system) {
            foreach ($userlist->get_userids() as $userid) {
                board::erase_user((int)$userid);
            }
        }
    }
}
