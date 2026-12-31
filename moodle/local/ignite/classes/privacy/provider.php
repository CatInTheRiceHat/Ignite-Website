<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\privacy;

use core_privacy\local\metadata\collection;
use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\approved_userlist;
use core_privacy\local\request\contextlist;
use core_privacy\local\request\userlist;
use core_privacy\local\request\writer;

defined('MOODLE_INTERNAL') || die();

final class provider implements \core_privacy\local\metadata\provider,
        \core_privacy\local\request\plugin\provider,
        \core_privacy\local\request\user_preference_provider,
        \core_privacy\local\request\core_userlist_provider {
    public static function get_metadata(collection $collection): collection {
        $collection->add_database_table('local_ignite_prefs', [
            'userid' => 'privacy:userid', 'interests' => 'privacy:interests', 'goals' => 'privacy:goals',
            'targetkey' => 'privacy:targetkey', 'status' => 'privacy:status', 'currentstep' => 'privacy:currentstep', 'pathid' => 'privacy:pathid',
            'timecreated' => 'privacy:timecreated', 'timemodified' => 'privacy:timemodified',
        ], 'privacy:preferences');
        $collection->add_database_table('local_ignite_member', [
            'userid' => 'privacy:userid', 'houseid' => 'privacy:houseid',
            'timecreated' => 'privacy:timecreated', 'timemodified' => 'privacy:timemodified',
        ], 'privacy:membership');
        $collection->add_database_table('local_ignite_history', [
            'userid' => 'privacy:userid', 'houseid' => 'privacy:houseid',
            'timebegin' => 'privacy:timebegin', 'timeend' => 'privacy:timeend',
        ], 'privacy:history');
        $collection->add_database_table('local_ignite_credit', [
            'userid' => 'privacy:userid', 'houseid' => 'privacy:houseid',
            'challengeid' => 'privacy:challengeid', 'cmid' => 'privacy:cmid',
            'timequalified' => 'privacy:timequalified', 'status' => 'privacy:creditstatus',
            'timemodified' => 'privacy:timemodified',
        ], 'privacy:credit');
        $collection->add_database_table('local_ignite_invite', [
            'userid' => 'privacy:userid', 'state' => 'privacy:invitestate', 'startercmid' => 'privacy:startercmid',
            'timeshown' => 'privacy:timeshown', 'timecreated' => 'privacy:timecreated',
            'timemodified' => 'privacy:timemodified',
        ], 'privacy:invitation');
        $collection->add_database_table('local_ignite_feature', [
            'userid' => 'privacy:userid', 'badgeid' => 'privacy:passportbadgeid',
            'issuedid' => 'privacy:passportissuedid', 'slot' => 'privacy:passportslot',
            'timemodified' => 'privacy:timemodified',
        ], 'privacy:passportfeatures');
        $collection->add_database_table('local_ignite_xp', [
            'userid' => 'privacy:userid', 'cmid' => 'privacy:cmid', 'completionid' => 'privacy:completionid',
            'conditiontype' => 'privacy:conditiontype', 'regularxp' => 'privacy:regularxp', 'houseid' => 'privacy:houseid',
            'timeearned' => 'privacy:timequalified', 'earnmonth' => 'privacy:earnmonth', 'reversed' => 'privacy:reversed',
        ], 'privacy:xp');
        $collection->add_database_table('local_ignite_order', [
            'userid' => 'privacy:userid', 'items' => 'privacy:orderitems', 'embers' => 'privacy:orderembers',
            'status' => 'privacy:orderstatus', 'address' => 'privacy:orderaddress',
            'timecreated' => 'privacy:timecreated', 'timemodified' => 'privacy:timemodified',
        ], 'privacy:order');
        $collection->add_database_table('local_ignite_gift', ['redeemedby' => 'privacy:userid', 'embers' => 'privacy:giftembers',
            'timeredeemed' => 'privacy:gifttime'], 'privacy:gift');
        // A donor has no account here. The name is the one they asked to have on the website.
        $collection->add_database_table('local_ignite_supporter', ['name' => 'privacy:supportername',
            'timecreated' => 'privacy:timecreated'], 'privacy:supporter');
        $collection->add_external_location_link('givebutter', ['transaction' => 'privacy:givebutterid'], 'privacy:givebutter');
        $collection->add_user_preference('local_ignite_gifttries', 'privacy:gifttries');
        $collection->add_database_table('local_ignite_winner', ['userid' => 'privacy:userid', 'cmid' => 'privacy:cmid',
            'place' => 'privacy:winnerplace', 'title' => 'privacy:winnertitle', 'timecreated' => 'privacy:timecreated'], 'privacy:winner');
        $collection->add_database_table('local_ignite_ballot', ['userid' => 'privacy:userid', 'cmid' => 'privacy:cmid',
            'submissionid' => 'privacy:ballotentry', 'timecreated' => 'privacy:timecreated'], 'privacy:ballot');
        $collection->add_database_table('local_ignite_vote', ['userid' => 'privacy:userid', 'cmid' => 'privacy:cmid',
            'ballotid' => 'privacy:votechoice', 'staff' => 'privacy:votestaff', 'timemodified' => 'privacy:timemodified'], 'privacy:vote');
        $collection->add_database_table('local_ignite_refcode', ['userid' => 'privacy:userid', 'code' => 'privacy:refcode',
            'timecreated' => 'privacy:timecreated'], 'privacy:refcodes');
        $collection->add_database_table('local_ignite_referral', ['userid' => 'privacy:userid', 'inviterid' => 'privacy:inviterid',
            'state' => 'privacy:referralstate', 'timeverified' => 'privacy:referralverified',
            'timequalified' => 'privacy:timequalified', 'timecreated' => 'privacy:timecreated'], 'privacy:referral');
        $collection->add_database_table('local_ignite_refgrant', ['userid' => 'privacy:userid', 'friends' => 'privacy:refgrantfriends',
            'embers' => 'privacy:refgrantembers', 'timecreated' => 'privacy:timecreated'], 'privacy:refgrant');
        $collection->add_user_preference(\local_ignite\referrals::SEEN, 'privacy:refseen');
        $collection->add_database_table('local_ignite_refparent', ['userid' => 'privacy:userid', 'email' => 'privacy:refparentemail',
            'state' => 'privacy:refparentstate', 'mail' => 'privacy:refparentmail', 'timejoined' => 'privacy:refparentjoined',
            'timecreated' => 'privacy:timecreated'], 'privacy:refparent');
        $collection->add_database_table('local_ignite_refreward', ['userid' => 'privacy:userid', 'friends' => 'privacy:refrewardfriends',
            'amount' => 'privacy:refrewardamount', 'state' => 'privacy:refrewardstate', 'email' => 'privacy:refrewardemail', 'flags' => 'privacy:refrewardflags',
            'timeclaimed' => 'privacy:refrewardclaimed', 'timecreated' => 'privacy:timecreated'], 'privacy:refreward');
        $collection->add_external_location_link('giftogram', ['email' => 'privacy:giftogramemail', 'amount' => 'privacy:giftogramamount'], 'privacy:giftogram');
        $collection->add_user_preference(\local_ignite\certificate::EARNED, 'privacy:certificate');
        return $collection;
    }

    /** When the person finished each course they have a certificate for. */
    public static function export_user_preferences(int $userid): void {
        if ($seen = get_user_preferences(\local_ignite\referrals::SEEN, null, $userid)) {
            writer::export_user_preference('local_ignite', \local_ignite\referrals::SEEN, $seen, get_string('privacy:refseen', 'local_ignite'));
        }
        foreach (get_user_preferences(null, null, $userid) as $name => $value) {
            if (str_starts_with($name, \local_ignite\certificate::EARNED)) {
                writer::export_user_preference('local_ignite', $name, \core_privacy\local\request\transform::datetime((int)$value),
                    get_string('privacy:certificate', 'local_ignite'));
            }
        }
    }

    public static function get_contexts_for_userid(int $userid): contextlist {
        global $DB;
        $list = new contextlist();
        if ($DB->record_exists('local_ignite_prefs', ['userid' => $userid]) ||
                $DB->record_exists('local_ignite_member', ['userid' => $userid]) ||
                $DB->record_exists('local_ignite_invite', ['userid' => $userid]) ||
                $DB->record_exists('local_ignite_history', ['userid' => $userid]) ||
                $DB->record_exists('local_ignite_feature', ['userid' => $userid]) ||
                $DB->record_exists('local_ignite_xp', ['userid' => $userid]) ||
                $DB->record_exists('local_ignite_credit', ['userid' => $userid]) ||
                (\local_ignite\hall::installed() && $DB->record_exists('local_ignite_winner', ['userid' => $userid])) ||
                \local_ignite\ballot::has($userid) ||
                \local_ignite\gifts::has($userid) ||
                \local_ignite\referrals::has($userid) ||
                \local_ignite\family::has($userid) ||
                (\local_ignite\shop::installed() && $DB->record_exists('local_ignite_order', ['userid' => $userid]))) {
            $list->add_user_context($userid);
        }
        return $list;
    }

    public static function get_users_in_context(userlist $userlist): void {
        global $DB;
        $context = $userlist->get_context();
        if ($context instanceof \context_user &&
                ($DB->record_exists('local_ignite_prefs', ['userid' => $context->instanceid]) ||
                $DB->record_exists('local_ignite_member', ['userid' => $context->instanceid]) ||
                $DB->record_exists('local_ignite_invite', ['userid' => $context->instanceid]) ||
                $DB->record_exists('local_ignite_history', ['userid' => $context->instanceid]) ||
                $DB->record_exists('local_ignite_feature', ['userid' => $context->instanceid]) ||
                $DB->record_exists('local_ignite_xp', ['userid' => $context->instanceid]) ||
                $DB->record_exists('local_ignite_credit', ['userid' => $context->instanceid]) ||
                (\local_ignite\hall::installed() &&
                    $DB->record_exists('local_ignite_winner', ['userid' => $context->instanceid])) ||
                \local_ignite\ballot::has((int)$context->instanceid) ||
                \local_ignite\gifts::has((int)$context->instanceid) ||
                \local_ignite\referrals::has((int)$context->instanceid) ||
                \local_ignite\family::has((int)$context->instanceid) ||
                (\local_ignite\shop::installed() &&
                    $DB->record_exists('local_ignite_order', ['userid' => $context->instanceid])))) {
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
        $data = (object)[];
        if ($prefs = $DB->get_record('local_ignite_prefs', ['userid' => $userid])) {
            unset($prefs->id, $prefs->userid);
            $prefs->interests = json_decode($prefs->interests, true);
            $data->preferences = $prefs;
        }
        if ($membership = $DB->get_record('local_ignite_member', ['userid' => $userid])) {
            unset($membership->id, $membership->userid);
            $house = $DB->get_record('local_ignite_house', ['id' => $membership->houseid]);
            $membership->housename = $house ? $house->name : null;
            $data->membership = $membership;
        }
        if ($invitation = $DB->get_record('local_ignite_invite', ['userid' => $userid])) {
            unset($invitation->id, $invitation->userid);
            $data->invitation = $invitation;
        }
        foreach (['history', 'credit', 'xp'] as $table) {
            $records = $DB->get_records('local_ignite_' . $table, ['userid' => $userid], 'id');
            foreach ($records as $record) {
                unset($record->id, $record->userid);
            }
            $data->$table = array_values($records);
        }
        // Shop packages, each with its mailing address for as long as that is still kept.
        if (\local_ignite\shop::installed()) {
            $orders = $DB->get_records('local_ignite_order', ['userid' => $userid], 'id');
            foreach ($orders as $order) {
                unset($order->id, $order->userid);
                $order->items = json_decode($order->items, true);
                $order->address = json_decode((string)$order->address, true);
            }
            $data->orders = array_values($orders);
        }
        if (\local_ignite\gifts::installed()) {
            $data->giftcodes = array_values($DB->get_records('local_ignite_gift', ['redeemedby' => $userid], 'id', 'timeredeemed, embers'));
        }
        if (\local_ignite\referrals::installed()) {
            $data->referrals = \local_ignite\referrals::export($userid);
        }
        if (\local_ignite\family::installed()) {
            $data->familyreferrals = \local_ignite\family::export($userid);
        }
        // The picture on the wall is a copy of the entry, which Moodle exports with the assignment.
        if (\local_ignite\hall::installed()) {
            $data->matcheswon = array_values($DB->get_records('local_ignite_winner', ['userid' => $userid], 'id', 'cmid, place, title, timecreated'));
        }
        if (\local_ignite\ballot::installed()) {
            $data->entriesupforvote = array_values($DB->get_records('local_ignite_ballot', ['userid' => $userid], 'id', 'submissionid, cmid, timecreated'));
            $data->votes = array_values($DB->get_records('local_ignite_vote', ['userid' => $userid], 'id', 'cmid, ballotid, staff, timemodified'));
        }
        $features = $DB->get_records('local_ignite_feature', ['userid' => $userid], 'slot',
            'id, badgeid, issuedid, slot, timemodified');
        $data->passportfeatures = array_values(array_map(static function($feature) {
            unset($feature->id);
            return $feature;
        }, $features));
        writer::with_context($context)->export_data([get_string('pluginname', 'local_ignite')], $data);
    }

    public static function delete_data_for_all_users_in_context(\context $context): void {
        if ($context instanceof \context_user) {
            self::erase_user((int)$context->instanceid);
        }
    }

    public static function delete_data_for_user(approved_contextlist $contextlist): void {
        $userid = (int)$contextlist->get_user()->id;
        $context = \context_user::instance($userid);
        if (in_array($context->id, $contextlist->get_contextids())) {
            self::erase_user($userid);
        }
    }

    public static function delete_data_for_users(approved_userlist $userlist): void {
        $context = $userlist->get_context();
        if ($context instanceof \context_user && in_array($context->instanceid, $userlist->get_userids())) {
            self::erase_user((int)$context->instanceid);
        }
    }

    /** Privacy requests and account deletion must work even while features are disabled. */
    public static function erase_user(int $userid): void {
        global $DB;
        \local_ignite\access::locked('hearth-accounting', static function() use ($DB, $userid) {
            \local_ignite\access::locked('user:' . $userid, static function() use ($DB, $userid) {
                $DB->delete_records('local_ignite_invite', ['userid' => $userid]);
                $DB->delete_records('local_ignite_feature', ['userid' => $userid]);
                $DB->delete_records('local_ignite_prefs', ['userid' => $userid]);
                $DB->delete_records('local_ignite_member', ['userid' => $userid]);
                $DB->delete_records('local_ignite_history', ['userid' => $userid]);
                $DB->delete_records('local_ignite_xp', ['userid' => $userid]);
                $DB->delete_records('local_ignite_credit', ['userid' => $userid]);
                if (\local_ignite\shop::installed()) {
                    $DB->delete_records('local_ignite_order', ['userid' => $userid]);
                }
                \local_ignite\hall::clear(['userid' => $userid]);
                \local_ignite\ballot::erase($userid);
                \local_ignite\gifts::erase($userid);
                \local_ignite\referrals::erase($userid);
                \local_ignite\family::erase($userid);
                // Do not serve stale totals containing erased contributions. The next task republishes totals.
                $DB->delete_records('local_ignite_total');
                \local_ignite\reports::invalidate();
            });
        });
    }
}
