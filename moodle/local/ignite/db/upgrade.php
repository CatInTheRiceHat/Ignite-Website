<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

function xmldb_local_ignite_upgrade(int $oldversion): bool {
    global $DB;
    if ($oldversion < 2026110101) {
        // The initial schema is 2026110100. Never overwrite administrator edits.
        // Legacy identities are never recreated during upgrade.
        upgrade_plugin_savepoint(true, 2026110101, 'local', 'ignite');
    }
    if ($oldversion < 2026110200) {
        $dbman = $DB->get_manager();
        $table = new xmldb_table('local_ignite_prefs');
        $field = new xmldb_field('targetkey', XMLDB_TYPE_CHAR, '64', null, null, null, null, 'pathid');
        if (!$dbman->field_exists($table, $field)) {
            $dbman->add_field($table, $field);
        }
        $table = new xmldb_table('local_ignite_invite');
        $table->add_field('id', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL, XMLDB_SEQUENCE);
        $table->add_field('userid', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_field('state', XMLDB_TYPE_CHAR, '20', null, XMLDB_NOTNULL, null, 'pending');
        $table->add_field('startercmid', XMLDB_TYPE_INTEGER, '10');
        $table->add_field('timeshown', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL, null, '0');
        $table->add_field('timecreated', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_field('timemodified', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_key('primary', XMLDB_KEY_PRIMARY, ['id']);
        $table->add_key('user', XMLDB_KEY_FOREIGN_UNIQUE, ['userid'], 'user', ['id']);
        if (!$dbman->table_exists($table)) {
            $dbman->create_table($table);
        }
        upgrade_plugin_savepoint(true, 2026110200, 'local', 'ignite');
    }
    if ($oldversion < 2026110300) {
        $manager = $DB->get_manager();
        $file = new xmldb_file(__DIR__ . '/install.xml');
        $file->loadXMLStructure();
        $structure = $file->getStructure();
        $house = $structure->getTable('local_ignite_house');
        foreach (['shortname', 'personality', 'mascot'] as $name) {
            $field = $house->getField($name);
            if (!$manager->field_exists($house, $field)) {
                $manager->add_field($house, $field);
            }
        }
        foreach (['history', 'challenge', 'milestone', 'credit', 'total'] as $name) {
            $table = $structure->getTable('local_ignite_' . $name);
            if (!$manager->table_exists($table)) {
                $manager->create_table($table);
            }
        }
        // Earlier switches cannot be reconstructed. Start observation now, never backdate credit.
        $now = time();
        foreach ($DB->get_records('local_ignite_member') as $member) {
            if (!$DB->record_exists('local_ignite_history', ['userid' => $member->userid, 'timeend' => 0])) {
                $DB->insert_record('local_ignite_history', (object)[
                    'userid' => $member->userid, 'houseid' => $member->houseid,
                    'timebegin' => $now, 'timeend' => 0,
                ]);
            }
        }
        upgrade_plugin_savepoint(true, 2026110300, 'local', 'ignite');
    }
    if ($oldversion < 2026110400) {
        // Passport follows the reconciled onboarding and Hearth migrations.
        $table = new xmldb_table('local_ignite_feature');
        $table->add_field('id', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL, XMLDB_SEQUENCE);
        $table->add_field('userid', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_field('badgeid', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_field('issuedid', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_field('slot', XMLDB_TYPE_INTEGER, '1', null, XMLDB_NOTNULL);
        $table->add_field('timemodified', XMLDB_TYPE_INTEGER, '10', null, XMLDB_NOTNULL);
        $table->add_key('primary', XMLDB_KEY_PRIMARY, ['id']);
        $table->add_key('user', XMLDB_KEY_FOREIGN, ['userid'], 'user', ['id']);
        $table->add_index('userslot', XMLDB_INDEX_UNIQUE, ['userid', 'slot']);
        $table->add_index('userbadge', XMLDB_INDEX_UNIQUE, ['userid', 'badgeid']);
        if (!$DB->get_manager()->table_exists($table)) {
            $DB->get_manager()->create_table($table);
        }
        upgrade_plugin_savepoint(true, 2026110400, 'local', 'ignite');
    }
    if ($oldversion < 2026110500) {
        $table = new xmldb_table('local_ignite_credit');
        $index = new xmldb_index('shared', XMLDB_INDEX_NOTUNIQUE, ['challengeid', 'houseid', 'status']);
        if (!$DB->get_manager()->index_exists($table, $index)) {
            $DB->get_manager()->add_index($table, $index);
        }
        upgrade_plugin_savepoint(true, 2026110500, 'local', 'ignite');
    }
    if ($oldversion < 2026110501) {
        // The old levels switch was reserved, not consent to this experimental vocabulary.
        // Require a fresh administrator decision before exposing the newly implemented system.
        set_config('levels', 0, 'local_ignite');
        upgrade_plugin_savepoint(true, 2026110501, 'local', 'ignite');
    }
    foreach ([2026110600=>'local_ignite_mission',2026110700=>'local_ignite_report'] as $version=>$name) {
        if ($oldversion < $version) {
            $file=new xmldb_file(__DIR__.'/install.xml'); $file->loadXMLStructure();
            $table=$file->getStructure()->getTable($name);
            if (!$DB->get_manager()->table_exists($table)) { $DB->get_manager()->create_table($table); }
            upgrade_plugin_savepoint(true,$version,'local','ignite');
        }
    }
    if ($oldversion < 2026112400) {
        $file = new xmldb_file(__DIR__ . '/install.xml');
        $file->loadXMLStructure();
        $table = $file->getStructure()->getTable('local_ignite_xp');
        if (!$DB->get_manager()->table_exists($table)) {
            $DB->get_manager()->create_table($table);
        }
        set_config('xpstart', time(), 'local_ignite');
        upgrade_plugin_savepoint(true, 2026112400, 'local', 'ignite');
    }
    if ($oldversion < 2026112401) {
        \local_ignite\installation::seed_houses();
        // Correct Prompt 1's site-timezone month keys without touching any award amounts or membership.
        $range = $DB->get_record_sql('SELECT MIN(timeearned) AS oldest, MAX(timeearned) AS newest FROM {local_ignite_xp}');
        if ($range->oldest !== null) {
            $month = \local_ignite\campfire::period((int)$range->oldest);
            while ($month->getTimestamp() <= $range->newest) {
                $next = $month->modify('+1 month');
                $key = (int)$month->format('Ym');
                $DB->set_field_select('local_ignite_xp', 'earnmonth', $key,
                    'timeearned >= ? AND timeearned < ? AND earnmonth <> ?', [$month->getTimestamp(), $next->getTimestamp(), $key]);
                $month = $next;
            }
        }
        upgrade_plugin_savepoint(true, 2026112401, 'local', 'ignite');
    }
    if ($oldversion < 2026112402) {
        $file = new xmldb_file(__DIR__ . '/install.xml');
        $file->loadXMLStructure();
        foreach (['local_ignite_cup', 'local_ignite_cupbadge'] as $name) {
            $table = $file->getStructure()->getTable($name);
            if (!$DB->get_manager()->table_exists($table)) {
                $DB->get_manager()->create_table($table);
            }
        }
        upgrade_plugin_savepoint(true, 2026112402, 'local', 'ignite');
    }
    if ($oldversion < 2026112600) {
        \local_ignite\course_catalog::ensure_fields();
        upgrade_plugin_savepoint(true, 2026112600, 'local', 'ignite');
    }
    if ($oldversion < 2026122006) {
        // The account menu keeps Profile and Grades: Calendar, Private files and Reports leave Moodle's
        // "User menu items" setting. Staff can put a line back under Appearance > Navigation.
        $menu = (string)get_config('core', 'customusermenuitems');
        if (($trimmed = \local_ignite\navigation::menu_setting($menu)) !== $menu) {
            set_config('customusermenuitems', $trimmed);
        }
        upgrade_plugin_savepoint(true, 2026122006, 'local', 'ignite');
    }
    if ($oldversion < 2026122007) {
        // Badges began in December 2026. The fuse ran in November 2026 too: that month keeps its Embers and has no badge.
        set_config('fusebadgesfrom', 202612, 'local_ignite');
        upgrade_plugin_savepoint(true, 2026122007, 'local', 'ignite');
    }
    if ($oldversion < 2026122100) {
        // The Shop has a switch of its own, and it starts off: learners keep earning and seeing their Embers while the
        // prizes are still being decided. Staff switch it on in the plugin's settings.
        if (get_config('local_ignite', 'shop') === false) {
            set_config('shop', 0, 'local_ignite');
        }
        upgrade_plugin_savepoint(true, 2026122100, 'local', 'ignite');
    }
    if ($oldversion < 2026122103) {
        // Cashing in at the Shop: one row for each package a learner orders. It starts switched off, and the code
        // leaves the table alone until this step has said it is there.
        $file = new xmldb_file(__DIR__ . '/install.xml');
        $file->loadXMLStructure();
        $table = $file->getStructure()->getTable('local_ignite_order');
        if (!$DB->get_manager()->table_exists($table)) {
            $DB->get_manager()->create_table($table);
        }
        if (get_config('local_ignite', 'shopcashin') === false) {
            set_config('shopcashin', 0, 'local_ignite');
        }
        set_config('shoporders', 1, 'local_ignite');
        upgrade_plugin_savepoint(true, 2026122103, 'local', 'ignite');
    }
    if ($oldversion < 2026122300) {
        // The Torchboard: accounts may enter challenges and vote on the front page. Its tab starts switched off.
        \local_ignite\torchboard::open_front_page();
        if (get_config('local_ignite', 'torchboard') === false) {
            set_config('torchboard', 0, 'local_ignite');
        }
        // The Hall of Flames: one row for each Match's winner. The code leaves the table alone until this has run.
        $file = new xmldb_file(__DIR__ . '/install.xml');
        $file->loadXMLStructure();
        $table = $file->getStructure()->getTable('local_ignite_winner');
        if (!$DB->get_manager()->table_exists($table)) {
            $DB->get_manager()->create_table($table);
        }
        set_config('hallwinners', 1, 'local_ignite');
        upgrade_plugin_savepoint(true, 2026122300, 'local', 'ignite');
    }
    if ($oldversion < 2026122301) {
        // Every Match has a top three: one person to each place. Winners picked before this are in first place.
        $manager = $DB->get_manager();
        $table = new xmldb_table('local_ignite_winner');
        $field = new xmldb_field('place', XMLDB_TYPE_INTEGER, '2', null, XMLDB_NOTNULL, null, '1', 'userid');
        if (!$manager->field_exists($table, $field)) {
            $manager->add_field($table, $field);
        }
        $index = new xmldb_index('match', XMLDB_INDEX_UNIQUE, ['cmid']);
        if ($manager->index_exists($table, $index)) {
            $manager->drop_index($table, $index);
        }
        $index = new xmldb_index('matchplace', XMLDB_INDEX_UNIQUE, ['cmid', 'place']);
        if (!$manager->index_exists($table, $index)) {
            $manager->add_index($table, $index);
        }
        upgrade_plugin_savepoint(true, 2026122301, 'local', 'ignite');
    }
    if ($oldversion < 2026122302) {
        // A Match that has ended turns into the vote on its entries: the entries staff put up, and one vote for each person.
        // The code leaves the tables alone until this has run.
        $file = new xmldb_file(__DIR__ . '/install.xml');
        $file->loadXMLStructure();
        foreach (['local_ignite_ballot', 'local_ignite_vote'] as $name) {
            $table = $file->getStructure()->getTable($name);
            if (!$DB->get_manager()->table_exists($table)) {
                $DB->get_manager()->create_table($table);
            }
        }
        set_config('matchvotes', 1, 'local_ignite');
        upgrade_plugin_savepoint(true, 2026122302, 'local', 'ignite');
    }
    if ($oldversion < 2026122901) {
        // Donations on Givebutter: the gift codes they pay for, and the names for the website's Wall of Supporters. It starts
        // switched off, and the code leaves the tables alone until this has run.
        $file = new xmldb_file(__DIR__ . '/install.xml');
        $file->loadXMLStructure();
        foreach (['local_ignite_gift', 'local_ignite_supporter'] as $name) {
            $table = $file->getStructure()->getTable($name);
            if (!$DB->get_manager()->table_exists($table)) {
                $DB->get_manager()->create_table($table);
            }
        }
        if (get_config('local_ignite', 'gifts') === false) {
            set_config('gifts', 0, 'local_ignite');
        }
        set_config('gifttables', 1, 'local_ignite');
        upgrade_plugin_savepoint(true, 2026122901, 'local', 'ignite');
    }
    if ($oldversion < 2026123000) {
        // Bring a Friend to Campfire: the invite codes, who came through them, and the Embers given. It starts switched off,
        // and the code leaves the tables alone until this has run.
        $file = new xmldb_file(__DIR__ . '/install.xml');
        $file->loadXMLStructure();
        foreach (['local_ignite_refcode', 'local_ignite_referral', 'local_ignite_refgrant'] as $name) {
            $table = $file->getStructure()->getTable($name);
            if (!$DB->get_manager()->table_exists($table)) {
                $DB->get_manager()->create_table($table);
            }
        }
        if (get_config('local_ignite', 'referrals') === false) {
            set_config('referrals', 0, 'local_ignite');
        }
        set_config('referraltables', 1, 'local_ignite');
        upgrade_plugin_savepoint(true, 2026123000, 'local', 'ignite');
    }
    if ($oldversion < 2026123100) {
        // Ignite Family Referrals: the parents who were asked, their private links, and their gift cards. Both switches start
        // off, and the code leaves the tables alone until this has run.
        $file = new xmldb_file(__DIR__ . '/install.xml');
        $file->loadXMLStructure();
        foreach (['local_ignite_refparent', 'local_ignite_reftoken', 'local_ignite_refreward'] as $name) {
            $table = $file->getStructure()->getTable($name);
            if (!$DB->get_manager()->table_exists($table)) {
                $DB->get_manager()->create_table($table);
            }
        }
        foreach (['familyreferrals', 'giftcards'] as $name) {
            if (get_config('local_ignite', $name) === false) {
                set_config($name, 0, 'local_ignite');
            }
        }
        set_config('familytables', 1, 'local_ignite');
        upgrade_plugin_savepoint(true, 2026123100, 'local', 'ignite');
    }
    return true;
}