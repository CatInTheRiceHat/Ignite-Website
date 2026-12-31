<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

use local_ignite\giftcards\order;
use local_ignite\giftcards\outcome;
use local_ignite\giftcards\routes;

defined('MOODLE_INTERNAL') || die();

/**
 * Gift cards for parents: one for each milestone of a learner's referrals, once in a lifetime. They stand beside the learner's
 * Embers and never touch them. The count is the one in referrals.
 *
 *   available -> review or approved -> sending -> sent
 *                review -> rejected    sending -> pending, unsure or failed
 *
 * How it never pays twice: the database allows one row for a learner and a milestone, whichever parent claims it. Each step is
 * an update that only takes the row in the state before. The order's number is saved before the provider hears of it and is the
 * same for every try. When no answer comes the row is "unsure": it counts as spent, and it is asked about, never ordered anew.
 */
final class family_rewards {
    /**
     * The milestones to start with, for staff to change. They end at 5,000 friends and come to $2,500 in all, the most for one
     * learner's family. The website's /referrals page names them too, in src/data/referrals.ts.
     */
    public const USUAL = [['friends' => 5, 'amount' => 5, 'currency' => 'USD', 'on' => true], ['friends' => 10, 'amount' => 10, 'currency' => 'USD', 'on' => true],
        ['friends' => 25, 'amount' => 25, 'currency' => 'USD', 'on' => true], ['friends' => 50, 'amount' => 50, 'currency' => 'USD', 'on' => true],
        ['friends' => 100, 'amount' => 100, 'currency' => 'USD', 'on' => true], ['friends' => 250, 'amount' => 110, 'currency' => 'USD', 'on' => true],
        ['friends' => 500, 'amount' => 200, 'currency' => 'USD', 'on' => true], ['friends' => 1000, 'amount' => 300, 'currency' => 'USD', 'on' => true],
        ['friends' => 2000, 'amount' => 400, 'currency' => 'USD', 'on' => true], ['friends' => 3000, 'amount' => 400, 'currency' => 'USD', 'on' => true],
        ['friends' => 4000, 'amount' => 400, 'currency' => 'USD', 'on' => true], ['friends' => 5000, 'amount' => 500, 'currency' => 'USD', 'on' => true]];
    public const CURRENCIES = ['USD' => '$', 'CAD' => 'CA$', 'EUR' => '€', 'GBP' => '£', 'AUD' => 'A$'];
    /** The most one gift card can be worth, so that a slip of the finger in the settings stays small. */
    public const MOST = 500;
    /** Money that is gone or may be. These count in the monthly limit. */
    public const SPENT = ['sending', 'pending', 'unsure', 'sent'];
    /** Gift cards that may still have to be paid for. */
    public const OWED = ['available', 'review', 'approved'];
    /** What staff see as one: it was reached or claimed, and somebody or something still has to deal with it. */
    public const PROCESSING = ['review', 'approved', 'sending', 'pending', 'unsure'];
    /** An order without an answer for this long had its process die under it. */
    private const LOST = 600;
    /** When an order is asked about again, by how often that was done. After the last one it waits for staff. */
    private const AGAIN = [60, 300, 900, 3600, 14400, 43200, 86400, 86400, 86400];
    /** After it went out it is asked about for this long, in case the email bounces. */
    private const WATCH = 7 * DAYSECS;
    private const AT_ONCE = 20;

    /** Whether gift cards are offered. The switch has nothing to do with the learners' Embers. */
    public static function on(): bool {
        return family::on() && access::enabled('giftcards');
    }

    /** @return array[] the milestones with a gift card, by number of friends. $all has those that are not offered as well */
    public static function milestones(bool $all = false): array {
        $kept = json_decode((string)get_config('local_ignite', 'giftmilestones'), true);
        $list = [];
        foreach (is_array($kept) ? $kept : self::USUAL as $one) {
            if ($all || !empty($one['on'])) {
                $list[(int)$one['friends']] = ['friends' => (int)$one['friends'], 'amount' => (int)$one['amount'], 'currency' => (string)$one['currency'], 'on' => !empty($one['on'])];
            }
        }
        ksort($list);
        return $list;
    }

    public static function money(int $amount, string $currency): string {
        return (self::CURRENCIES[$currency] ?? $currency . ' ') . number_format($amount);
    }

    /** @return int[] the most to spend in a calendar month, by currency. A currency that is not there has none, so nothing goes out in it */
    public static function limits(): array {
        return array_map('intval', array_intersect_key((array)json_decode((string)get_config('local_ignite', 'giftlimits'), true), self::CURRENCIES));
    }

    /** @return int[] what was spent since a moment, by currency */
    public static function spent(int $since): array {
        return self::sums(self::SPENT, 'timespent >= ' . $since);
    }

    /** @return int[] by currency */
    public static function sums(array $states, string $where = '1 = 1'): array {
        global $DB;
        [$in, $params] = $DB->get_in_or_equal($states);
        return array_map('intval', $DB->get_records_sql_menu("SELECT currency, SUM(amount) FROM {local_ignite_refreward} WHERE state $in AND $where GROUP BY currency ORDER BY currency", $params));
    }

    /** The first moment of a month, by the site's clock. */
    public static function month(int $now): int {
        return (new \DateTimeImmutable('@' . $now))->setTimezone(\core_date::get_server_timezone_object())->modify('first day of this month midnight')->getTimestamp();
    }

    /** Whether staff approve every gift card by hand. Without the setting they do. One that looks unusual always waits for them. */
    public static function reviewed(): bool {
        return get_config('local_ignite', 'giftreview') !== '0';
    }

    // Unlocking.

    /** A friend of this learner has just qualified. Whatever goes wrong here, the learner's Embers are safe, and the task tries again. */
    public static function reached(int $userid): void {
        try {
            self::unlock($userid);
        } catch (\Throwable $problem) {
            error_log('Ignite family referrals: a gift card could not be unlocked and will be tried again (' . get_class($problem) . ').');
        }
    }

    /**
     * Make the gift cards a learner's count has reached, if a parent has joined. It can be called any number of times. Each keeps
     * what it was worth on its day. They go to staff first, and the parent can claim them once staff approve. Returns how many are new.
     */
    public static function unlock(int $userid): int {
        global $DB;
        $parent = self::on() ? family::of($userid) : null;
        if (!$parent || $parent->state !== family::JOINED) {
            return 0;
        }
        // The lock a new friend is counted under, so that the count cannot move meanwhile.
        $new = access::locked('referral:' . $userid, static function() use ($DB, $userid, $parent): int {
            $count = referrals::numbers($userid)[0];
            $have = $DB->get_records_menu('local_ignite_refreward', ['userid' => $userid], '', 'friends, id');
            $new = 0;
            foreach (self::milestones() as $friends => $one) {
                if ($friends <= $count && !isset($have[$friends])) {
                    $flags = family_signals::of($userid, $friends, $parent->email);
                    $state = $flags || self::reviewed() ? 'review' : 'available';
                    $id = $DB->insert_record('local_ignite_refreward', (object)['userid' => $userid, 'friends' => $friends, 'amount' => $one['amount'],
                        'currency' => $one['currency'], 'state' => $state, 'flags' => implode(',', $flags), 'timecreated' => time(), 'timemodified' => time()]);
                    self::log((int)$id, $userid, '', $state);
                    $new++;
                }
            }
            return $new;
        });
        if ($new) {
            self::tell($userid);
        }
        return $new;
    }

    /** One email about the gift cards that can be claimed now and were not in an email before. Without any, none is sent. */
    private static function tell(int $userid): void {
        global $DB;
        $parent = family::of($userid);
        if ($parent && $parent->state === family::JOINED && $parent->mail &&
                $DB->record_exists('local_ignite_refreward', ['userid' => $userid, 'state' => 'available', 'timenotified' => 0])) {
            family_mail::queue('milestone', (int)$parent->id);
        }
    }

    // Claiming.

    /** A parent pressed Claim on their page. This only sends them an email. Returns sent, wait or closed. */
    public static function start(\stdClass $parent, int $friends): string {
        global $DB;
        $reward = $DB->get_record('local_ignite_refreward', ['userid' => $parent->userid, 'friends' => $friends, 'state' => 'available']);
        if (!self::on() || !$reward || $parent->state !== family::JOINED || !family::current($parent)) {
            return 'closed';
        }
        if (family_links::busy((int)$parent->id, 'claim', (int)$reward->id)) {
            return 'wait';
        }
        family_mail::queue('claim', (int)$parent->id, (int)$reward->id);
        return 'sent';
    }

    /** The gift card a claim link is for, while it can still be claimed. */
    public static function claimable(?\stdClass $token): ?\stdClass {
        global $DB;
        return $token && self::on() && $token->parent->state === family::JOINED ?
            ($DB->get_record('local_ignite_refreward', ['id' => $token->rewardid, 'userid' => $token->parent->userid, 'state' => 'available']) ?: null) : null;
    }

    /**
     * They opened the link in the claim email and pressed the button there. Opening it is not enough, and nor is the button
     * without the box that says they are an adult and, for a parent, the parent or guardian. Returns claimed, adult, or gone.
     */
    public static function claim(string $token, bool $adult): string {
        global $DB;
        $seen = family_links::read($token, 'claim');
        if (!self::claimable($seen)) {
            return 'gone';
        }
        if (!$adult) {
            return 'adult';
        }
        return access::locked('giftclaim:' . $seen->rewardid, static function() use ($DB, $token): string {
            // Everything is read again now that nobody else can change it. The link works once.
            $row = family_links::read($token, 'claim');
            if (!$reward = self::claimable($row)) {
                return 'gone';
            }
            // Staff have approved it already. They see it again if something is unusual now that was not then.
            $known = array_filter(explode(',', (string)$reward->flags));
            $flags = array_unique([...$known, ...family_signals::of((int)$reward->userid, (int)$reward->friends, $row->parent->email)]);
            $again = array_diff($flags, $known) || (self::reviewed() && !$reward->approvedby);
            $key = 'ignite-' . bin2hex(random_bytes(16));
            $now = time();
            $moved = self::move($reward, ['available'], $again ? 'review' : 'approved', ['email' => $row->parent->email,
                'flags' => implode(',', $flags), 'requestkey' => $key, 'timeclaimed' => $now, 'timenext' => $now]);
            family_links::end((int)$row->parent->id, 'claim', (int)$reward->id);
            return $moved ? 'claimed' : 'gone';
        });
    }

    /**
     * Take a gift card from one state to the next, if it is still in one of the states it should come from. Whoever calls this
     * holds a lock: the claim's for one that is available, and the one of alone() from then on. Every step goes to Moodle's log.
     */
    private static function move(\stdClass $reward, array $from, string $to, array $fields = []): bool {
        global $DB;
        $row = $DB->get_record('local_ignite_refreward', ['id' => $reward->id]);
        if (!$row || !in_array($row->state, $from, true)) {
            return false;
        }
        $DB->update_record('local_ignite_refreward', (object)(['id' => $row->id, 'state' => $to, 'timemodified' => time()] + $fields));
        if ($row->state !== $to) {
            self::log((int)$row->id, (int)$row->userid, $row->state, $to);
        }
        return true;
    }

    private static function log(int $id, int $userid, string $from, string $to): void {
        \local_ignite\event\gift_card_updated::create(['context' => \context_system::instance(), 'objectid' => $id,
            'relateduserid' => $userid > 0 ? $userid : null, 'other' => ['from' => $from, 'to' => $to]])->trigger();
    }

    // Sending.

    /** The task, every minute: new gift cards, the orders that are due, and the ones to ask about. Returns how many went out. */
    public static function tick(int $now): int {
        global $DB;
        if (!family::installed()) {
            return 0;
        }
        if (self::on()) {
            self::catch_up();
        }
        // Whoever was placing these is gone. Nobody knows how far it came.
        foreach ($DB->get_records_select('local_ignite_refreward', "state = 'sending' AND timespent < ?", [$now - self::LOST], 'id', '*', 0, self::AT_ONCE) as $reward) {
            self::alone((int)$reward->id, static fn(): bool => self::move($reward, ['sending'], 'unsure', ['problem' => 'stopped halfway', 'timenext' => $now]));
        }
        $done = 0;
        $due = $DB->get_records_select('local_ignite_refreward', "state IN ('approved', 'pending', 'unsure', 'sent') AND timenext > 0 AND timenext <= ?", [$now], 'timenext, id', 'id, state', 0, self::AT_ONCE);
        foreach ($due as $one) {
            try {
                $done += (int)self::alone((int)$one->id, static fn(): bool => $one->state === 'approved' ? self::place((int)$one->id, $now) : self::ask((int)$one->id, $now));
            } catch (\Throwable $problem) {
                mtrace('A gift card could not be dealt with and will be tried again (' . get_class($problem) . ').');
            }
        }
        return $done;
    }

    /** Learners whose count has a milestone without its gift card: offered since, or missed. */
    private static function catch_up(): void {
        global $DB;
        foreach (self::milestones() as $friends => $one) {
            foreach ($DB->get_fieldset_sql("SELECT r.inviterid FROM {local_ignite_referral} r
                    WHERE r.state = 'qualified' AND r.inviterid > 0 AND EXISTS (SELECT 1 FROM {local_ignite_refparent} p WHERE p.userid = r.inviterid AND p.state = 'joined')
                          AND NOT EXISTS (SELECT 1 FROM {local_ignite_refreward} w WHERE w.userid = r.inviterid AND w.friends = ?)
                    GROUP BY r.inviterid HAVING COUNT(1) >= ?", [$friends, $friends]) as $userid) {
                self::reached((int)$userid);
            }
        }
    }

    /** One process at a time for each gift card. Not a transaction: the provider is asked in here, which can take a while. */
    private static function alone(int $id, callable $do): bool {
        $lock = \core\lock\lock_config::get_lock_factory('local_ignite')->get_lock('giftcard:' . $id, 0);
        if (!$lock) {
            return false;
        }
        try {
            return $do();
        } finally {
            $lock->release();
        }
    }

    /** Order an approved gift card. */
    private static function place(int $id, int $now): bool {
        $route = routes::current();
        $order = access::locked('giftbudget', static fn(): ?order => self::reserve($id, $route, $now));
        return $order !== null && self::settle($id, routes::get($route)->send($order), $now);
    }

    /**
     * The last look before money is spent, one gift card at a time so that two cannot both fit under the limit. It is marked as
     * sending and that is saved before the provider hears of it.
     */
    private static function reserve(int $id, string $route, int $now): ?order {
        global $DB;
        $reward = $DB->get_record('local_ignite_refreward', ['id' => $id, 'state' => 'approved']);
        if (!$reward || !self::on()) {
            return null;
        }
        $wait = static fn(string $why, int $until): bool => $DB->update_record('local_ignite_refreward', (object)['id' => $id, 'problem' => $why, 'timenext' => $until]);
        // The account is closed, or has another address by now. Staff decide.
        if (!family::allowed((int)$reward->userid, (string)$reward->email)) {
            self::move($reward, ['approved'], 'review', ['flags' => implode(',', array_unique([...array_filter(explode(',', (string)$reward->flags)), 'changed'])), 'approvedby' => 0, 'timeapproved' => 0]);
            return null;
        }
        if ($route === '' || !routes::get($route)->ready($reward->currency)) {
            $wait('route', $now + 300);
            return null;
        }
        $month = self::month($now);
        if ((self::spent($month)[$reward->currency] ?? 0) + $reward->amount > (self::limits()[$reward->currency] ?? 0)) {
            $wait('limit', $now + 3600);
            return null;
        }
        if (!self::move($reward, ['approved'], 'sending', ['route' => $route, 'problem' => null, 'tries' => 0, 'timespent' => $now, 'timenext' => 0])) {
            return null;
        }
        return new order($reward->requestkey, (int)$reward->amount, $reward->currency, $reward->email);
    }

    /** Ask what became of an order. */
    private static function ask(int $id, int $now): bool {
        global $DB;
        $reward = $DB->get_record('local_ignite_refreward', ['id' => $id]);
        if (!$reward || !in_array($reward->state, ['pending', 'unsure', 'sent'], true)) {
            return false;
        }
        $provider = routes::allowed((string)$reward->route) ? routes::get($reward->route) : null;
        // Without the provider's number, asking can mean sending the same order again. That has to wait while gift cards are
        // switched off, and cannot be done at all once the family's data is erased.
        if (!$provider || (!$reward->txn && (!self::on() || !$reward->email))) {
            $DB->set_field('local_ignite_refreward', 'timenext', $now + 3600, ['id' => $id]);
            return false;
        }
        $order = new order($reward->requestkey, (int)$reward->amount, $reward->currency, (string)$reward->email, (string)$reward->txn);
        $said = $provider->check($order);
        if ($reward->state === 'unsure' && $said->txn === '' && in_array($said->state, [outcome::REFUSED, outcome::LATER], true)) {
            // Turning down a second try does not say that the first one came to nothing. Only the order itself does, or staff.
            $said = outcome::unsure($said->problem);
        }
        return self::settle($id, $said, $now);
    }

    /** Write down what the provider said. Returns whether the gift card went out just now. */
    private static function settle(int $id, outcome $said, int $now): bool {
        global $DB;
        $reward = $DB->get_record('local_ignite_refreward', ['id' => $id], '*', MUST_EXIST);
        $before = $reward->state;
        $tries = (int)$reward->tries + 1;
        $next = isset(self::AGAIN[$tries - 1]) ? $now + self::AGAIN[$tries - 1] : 0;
        $fields = ['tries' => $tries, 'problem' => $said->problem === '' ? null : \core_text::substr($said->problem, 0, 255)] + ($said->txn === '' ? [] : ['txn' => $said->txn]);
        if ($before === 'sent' && !in_array($said->state, [outcome::SENT, outcome::REFUSED], true)) {
            // It did go out. That nobody can say whether it arrived does not change that.
            $DB->update_record('local_ignite_refreward', (object)['id' => $id, 'tries' => $tries, 'timenext' => $next && $next < $reward->timesent + self::WATCH ? $next : 0]);
            return false;
        }
        switch ($said->state) {
            case outcome::SENT:
                $watch = !$said->settled && $now < ((int)$reward->timesent ?: $now) + self::WATCH;
                self::move($reward, [$before], 'sent', ['timesent' => (int)$reward->timesent ?: $now, 'timenext' => $watch ? $now + HOURSECS * 6 : 0] + $fields);
                if ($before !== 'sent') {
                    self::receipt($reward);
                }
                return $before !== 'sent';
            case outcome::PENDING:
                self::move($reward, [$before], 'pending', ['timenext' => $next] + $fields);
                return false;
            case outcome::REFUSED:
                self::move($reward, [$before], 'failed', ['timenext' => 0, 'timesent' => 0] + $fields);
                return false;
            case outcome::LATER:
                // Nothing was made, so it is no longer spent, and it is ordered again with the same number.
                self::move($reward, [$before], 'approved', ['timespent' => 0, 'timenext' => $now + 900] + $fields);
                return false;
            default:
                self::move($reward, [$before], 'unsure', ['timenext' => $next] + $fields);
                return false;
        }
    }

    /** Tell the parent it is on its way, if the address is still theirs. */
    private static function receipt(\stdClass $reward): void {
        $parent = $reward->userid > 0 ? family::of((int)$reward->userid) : null;
        if ($parent && $parent->state === family::JOINED && $parent->email === $reward->email) {
            family_mail::queue('sent', (int)$parent->id, (int)$reward->id);
        }
    }

    // Staff. The page checks who they are, and so does each of these.

    private static function decide(int $id, array $from, string $to, callable $fields): bool {
        global $DB;
        access::administrator();
        require_sesskey();
        $reward = $DB->get_record('local_ignite_refreward', ['id' => $id], '*', MUST_EXIST);
        return self::alone($id, static fn(): bool => self::move($reward, $from, $to, $fields($reward)));
    }

    /** Let the parent claim a gift card or, if they have done that, let it go out. Also one that was turned down before. */
    public static function approve(int $id): bool {
        global $DB, $USER;
        $reward = $DB->get_record('local_ignite_refreward', ['id' => $id], 'id, userid, timeclaimed', MUST_EXIST);
        $claimed = (int)$reward->timeclaimed > 0;
        $done = self::decide($id, ['review', 'rejected'], $claimed ? 'approved' : 'available', static fn(): array => ['approvedby' => $USER->id,
            'timeapproved' => time(), 'timenext' => $claimed ? time() : 0, 'problem' => null]);
        if ($done && !$claimed) {
            self::tell((int)$reward->userid);
        }
        return $done;
    }

    public static function reject(int $id): bool {
        return self::decide($id, ['review', 'approved', 'failed'], 'rejected', static fn(): array => ['approvedby' => 0, 'timeapproved' => 0, 'timenext' => 0]);
    }

    /**
     * Order one that failed again. If the provider had made an order that came to nothing, this is a new order and needs a new
     * number. If it had not, the old number is the safer one: should there be an order after all, it is found and not repeated.
     */
    public static function retry(int $id): bool {
        global $USER;
        return self::decide($id, ['failed'], 'approved', static fn(\stdClass $reward): array => ($reward->txn ? ['requestkey' => 'ignite-' . bin2hex(random_bytes(16)), 'txn' => null] : []) +
            ['approvedby' => $USER->id, 'timeapproved' => time(), 'timespent' => 0, 'timenext' => time(), 'problem' => null]);
    }

    /** Ask the provider about an order now. */
    public static function look(int $id): bool {
        global $DB;
        $state = (string)$DB->get_field('local_ignite_refreward', 'state', ['id' => $id]);
        return in_array($state, ['pending', 'unsure'], true) && self::decide($id, [$state], $state, static fn(): array => ['timenext' => time(), 'tries' => 0]);
    }

    /** Staff looked it up with the provider: this order did go out. */
    public static function found(int $id, string $txn): bool {
        global $DB;
        $done = preg_match('/^[\w-]{1,100}$/', $txn) === 1 && self::decide($id, ['unsure', 'pending'], 'sent', static fn(): array => ['txn' => $txn, 'timesent' => time(), 'timenext' => 0, 'problem' => null]);
        if ($done) {
            self::receipt($DB->get_record('local_ignite_refreward', ['id' => $id], '*', MUST_EXIST));
        }
        return $done;
    }

    /** Whether staff buy the gift cards themselves: they do while no provider is chosen. */
    public static function by_hand(): bool {
        return routes::current() === '';
    }

    /** Staff bought this one and sent it to the parent. It counts as spent, and the parent is told that it is on its way. */
    public static function bought(int $id): bool {
        global $DB;
        $done = self::by_hand() && self::decide($id, ['approved'], 'sent', static fn(): array => ['route' => 'hand', 'timespent' => time(), 'timesent' => time(), 'timenext' => 0, 'problem' => null]);
        if ($done) {
            self::receipt($DB->get_record('local_ignite_refreward', ['id' => $id], '*', MUST_EXIST));
        }
        return $done;
    }

    /** Staff looked it up with the provider: it never went out. It can be ordered again from there. */
    public static function lost(int $id): bool {
        return self::decide($id, ['unsure', 'pending'], 'failed', static fn(): array => ['timenext' => 0, 'problem' => 'staff: never went out']);
    }
}
