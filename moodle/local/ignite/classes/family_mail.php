<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * The six emails of Ignite Family Referrals. Their words are drawn from Email Studio's starters into the emails plugin (see
 * \local_ignite_emails\mail::family). This decides who gets which, and makes the link that goes into it.
 *
 * They go out from a task a minute later, never from a page: a page would have to wait for the mail server, and how long it took
 * would tell whether an address is known here.
 *
 *   verify     asks a parent whether they want to take part, when it was not them who asked for the page
 *   welcome    after they said yes or typed their address on the page: how it works, and the link to share
 *   access     a fresh private link they asked for
 *   milestone  a gift card is waiting. There is no email for each single friend
 *   claim      proves once more that the address is theirs, for one gift card
 *   sent       the gift card is on its way
 */
final class family_mail {
    /** An email that staff or a parent asked for goes out even after they said "no more emails". These wait for a yes. */
    private const NEWS = ['welcome', 'milestone'];

    public static function queue(string $kind, int $parentid, int $rewardid = 0): void {
        self::later(['kind' => $kind, 'parentid' => $parentid, 'rewardid' => $rewardid]);
    }

    /** An address somebody typed on the page. It is looked up by the task. */
    public static function request(string $email): void {
        self::later(['kind' => 'request', 'email' => $email]);
    }

    private static function later(array $data): void {
        $task = new task\family_mail();
        $task->set_component('local_ignite');
        $task->set_custom_data((object)$data);
        \core\task\manager::queue_adhoc_task($task, true);
    }

    /** The task. If the mail server refuses, this throws and Moodle runs it again later. */
    public static function run(\stdClass $data): void {
        global $DB;
        if ($data->kind === 'request') {
            family::requested((string)$data->email);
        } else if ($parent = family::installed() ? $DB->get_record('local_ignite_refparent', ['id' => $data->parentid]) : false) {
            self::send($data->kind, $parent, (int)$data->rewardid);
        }
    }

    public static function send(string $kind, \stdClass $parent, int $rewardid = 0): void {
        global $DB;
        $sender = '\local_ignite_emails\mail';
        // A gift card that went out is told about also when the program has been switched off since.
        if ((!family::on() && $kind !== 'sent') || !family::current($parent) || (in_array($kind, self::NEWS, true) && !$parent->mail)) {
            return;
        }
        $student = $DB->get_record('user', ['id' => $parent->userid], '*', MUST_EXIST);
        // A college student who takes part themselves gets the same emails, worded for them.
        $own = family::college((int)$parent->userid, $parent->email) !== '';
        $values = ['student_name' => $sender::name((string)$student->firstname)];
        $purpose = ['verify' => 'verify', 'claim' => 'claim'][$kind] ?? 'view';
        // Marked before it goes, so that a crash can lose one but never send it twice. Unmarked if the mail server refuses it.
        $mark = null;
        switch ($kind) {
            case 'verify':
                if ($parent->state === family::JOINED) {
                    return;
                }
                break;
            case 'welcome':
                if ($parent->timewelcomed) {
                    return;
                }
                $mark = ['local_ignite_refparent', 'timewelcomed', [(int)$parent->id]];
                $values += ['first_name' => $own ? $sender::name((string)$student->firstname) : self::parent_name($parent), 'referral_link' => referrals::link(referrals::code((int)$parent->userid)),
                    'gift_milestones' => self::milestones($own)];
                break;
            case 'milestone':
                $new = family_rewards::on() ? $DB->get_records('local_ignite_refreward', ['userid' => $parent->userid, 'state' => 'available', 'timenotified' => 0], 'friends') : [];
                if (!$new) {
                    return;
                }
                $mark = ['local_ignite_refreward', 'timenotified', array_map('intval', array_keys($new))];
                $values += ['gift_reward' => self::phrase($new), 'friend_count' => (string)referrals::numbers((int)$parent->userid)[0]];
                break;
            case 'claim':
            case 'sent':
                $reward = $DB->get_record('local_ignite_refreward', ['id' => $rewardid, 'userid' => $parent->userid, 'state' => $kind === 'claim' ? 'available' : 'sent']);
                if (!$reward || ($kind === 'claim' ? !family_rewards::on() : (int)$reward->timemailed)) {
                    return;
                }
                $values += ['gift_reward' => self::phrase([$reward])];
                if ($kind === 'sent') {
                    $mark = ['local_ignite_refreward', 'timemailed', [$rewardid]];
                    $values += ['gift_sender' => giftcards\routes::get((string)$reward->route)?->sender() ?? ''];
                }
                break;
        }
        if (in_array($kind, ['verify', 'access', 'claim'], true) && family_links::busy((int)$parent->id, $purpose, $kind === 'claim' ? $rewardid : 0)) {
            return;
        }
        $link = family_links::issue($parent, $purpose, $kind === 'claim' ? $rewardid : 0);
        $stop = family_links::issue($parent, 'stop');
        $name = ['verify' => 'confirm_link', 'claim' => 'claim_link'][$kind] ?? 'progress_link';
        $values[$name] = family_links::url($kind === 'claim' ? 'claim' : 'key', $link);
        self::mark($mark, time());
        $sent = false;
        try {
            $sent = $sender::family($kind . ($own ? '-student' : ''), $parent->email, $values, family_links::url('stop', $stop));
        } finally {
            if (!$sent) {
                self::mark($mark, 0);
                family_links::forget($link);
                family_links::forget($stop);
            }
        }
        if (!$sent) {
            throw new \RuntimeException('The mail server did not take a family email');
        }
    }

    private static function mark(?array $mark, int $time): void {
        global $DB;
        if ($mark) {
            [$table, $field, $ids] = $mark;
            [$in, $params] = $DB->get_in_or_equal($ids);
            $DB->set_field_select($table, $field, $time, "id $in", $params);
        }
    }

    /** What to call the parent, from the name given at sign-up. */
    private static function parent_name(\stdClass $parent): string {
        global $DB;
        $name = (string)$DB->get_field_sql('SELECT d.data FROM {user_info_data} d JOIN {user_info_field} f ON f.id = d.fieldid WHERE f.shortname = ? AND d.userid = ?',
            ['parentname', $parent->userid]);
        return \local_ignite_emails\mail::first_name($name);
    }

    /** "$5 gift card", or "$5 and $10 gift cards" when several were unlocked at once. */
    public static function phrase(array $rewards): string {
        $amounts = array_map(static fn(\stdClass $reward): string => family_rewards::money((int)$reward->amount, $reward->currency), array_values($rewards));
        $last = array_pop($amounts);
        return $amounts ? get_string('family_giftcards', 'local_ignite', (object)['first' => implode(', ', $amounts), 'last' => $last]) :
            get_string('family_giftcard', 'local_ignite', $last);
    }

    /** The gift cards there are, in one sentence. */
    private static function milestones(bool $own): string {
        $parts = [];
        foreach (family_rewards::on() ? family_rewards::milestones() : [] as $friends => $one) {
            $parts[] = get_string($friends === 1 ? 'family_mail_step1' : 'family_mail_step', 'local_ignite',
                (object)['gift' => family_rewards::money($one['amount'], $one['currency']), 'friends' => number_format($friends)]);
        }
        $last = array_pop($parts);
        return match (true) {
            $last === null => get_string($own ? 'family_mail_nogifts_own' : 'family_mail_nogifts', 'local_ignite'),
            !$parts => get_string('family_mail_gift', 'local_ignite', $last),
            count($parts) > 5 => get_string('family_mail_range', 'local_ignite', (object)['first' => $parts[0], 'last' => $last]),
            default => get_string('family_mail_gifts', 'local_ignite', (object)['first' => implode(', ', $parts), 'last' => $last]),
        };
    }
}
