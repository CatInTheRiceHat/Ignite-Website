<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * Donations on Givebutter and the gift codes they pay for. A donor who asks for Embers is emailed one code, and any learner
 * can redeem it once, at the Shop. No donor's name, email address or billing details are kept here: only Givebutter's number
 * for the donation, what was given, and the code.
 */
final class gifts {
    /** Every $1 gives 10 Embers. The website says the same, in src/lib/donations.ts. */
    public const EMBERS_PER_DOLLAR = 10;
    /** What a code is made of: nothing that is easily read as something else, so no 0, O, 1, I or L. */
    private const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
    private const LENGTH = 12;
    /** An email the mail server refuses is tried again after these many seconds, and then left for staff. */
    private const AGAIN = [300, 900, 3600, 14400, 43200, 86400, 86400];
    /** At most this many emails in a run, and this many refusals in a row mean the mail server or Givebutter is down. */
    private const AT_ONCE = 20;
    private const GIVE_UP = 3;
    /** Givebutter is asked for new and changed donations this often, in case a webhook never came. */
    private const LOOK = 600;
    /** Each look goes back this much further than the last one, so nothing falls between two. */
    private const OVERLAP = 3600;
    /** Wrong codes one person may try in an hour. */
    private const TRIES = 10;
    /** A code staff made has this and its batch where the others have Givebutter's number for the donation. */
    private const MADE = 'made-';
    /** The most Embers a code made by staff can hold, and the most codes made at once. */
    public const MOST_EMBERS = 5000;
    public const MOST_CODES = 100;
    /** The thank-you page can ask about a donation for this long. */
    private const FRESH = 86400;

    /** Whether the tables are there. The upgrade that adds them says so. */
    public static function installed(): bool {
        return (bool)get_config('local_ignite', 'gifttables');
    }

    /** Whether donations are taken in and codes can be redeemed. */
    public static function on(): bool {
        return access::enabled('gifts') && self::installed();
    }

    /** Embers for what was given, in cents. Part of an Ember is dropped, so $12.79 gives 127. */
    public static function embers_for(int $cents): int {
        return intdiv($cents * self::EMBERS_PER_DOLLAR, 100);
    }

    /**
     * Take in one donation as Givebutter has it now. It can be called any number of times for the same one: the first time
     * makes the code, and later ones only notice what changed. Donations that are not ours, not paid or still pending are left out.
     */
    public static function record(array $donation): void {
        global $DB;
        if (!self::on() || $donation['id'] === '' || strlen($donation['id']) > 64 || $donation['campaign'] !== givebutter::setting('givebuttercampaign')) {
            return;
        }
        access::locked('gift:' . sha1($donation['id']), static function() use ($DB, $donation): void {
            $row = $DB->get_record('local_ignite_gift', ['txn' => $donation['id']]);
            if (!$donation['paid']) {
                // Refunded, or a bank payment that fell through after it was counted.
                if ($row && $row->state === 'paid') {
                    self::change($row, ['state' => 'refunded', 'mailnext' => 0]);
                    supporters::refunded((int)$row->id);
                }
                return;
            }
            $now = time();
            $embers = self::embers_for($donation['cents']);
            $wants = $donation['embers'] === null ? 2 : (int)$donation['embers'];
            if (!$row) {
                $row = (object)['txn' => $donation['id'], 'ref' => self::reference($donation['reference']), 'cents' => $donation['cents'],
                    'embers' => $embers, 'wants' => $wants, 'state' => 'paid', 'codehash' => null, 'code' => null, 'redeemedby' => 0,
                    'timeredeemed' => 0, 'mailtries' => 0, 'mailnext' => 0, 'timemailed' => 0, 'timecreated' => $now, 'timemodified' => $now];
                $row->id = $DB->insert_record('local_ignite_gift', $row);
            } else if ($row->state !== 'paid') {
                return;
            } else if (!(int)$row->redeemedby && ((int)$row->cents !== $donation['cents'] || ($wants === 1 && (int)$row->wants !== 1))) {
                // Part of it was given back, or the answer was put right on Givebutter. A code nobody has used follows.
                self::change($row, ['cents' => $donation['cents'], 'embers' => $embers, 'wants' => $wants === 1 ? 1 : (int)$row->wants]);
            }
            if ((int)$row->wants === 1 && (int)$row->embers > 0 && $row->codehash === null) {
                $code = self::code();
                self::change($row, ['codehash' => hash('sha256', $code), 'code' => \core\encryption::encrypt($code), 'mailnext' => $now]);
            }
            supporters::add((int)$row->id, $donation['wall'], $donation['name']);
        });
    }

    private static function change(\stdClass $row, array $fields): void {
        global $DB;
        $fields['timemodified'] = time();
        foreach ($fields as $name => $value) {
            $row->$name = $value;
        }
        $DB->update_record('local_ignite_gift', (object)(['id' => $row->id] + $fields));
    }

    /** The part of a query that takes only the codes staff made, or only the donations. */
    private static function kind(bool $made): string {
        return 'txn ' . ($made ? '' : 'NOT ') . "LIKE '" . self::MADE . "%'";
    }

    private static function code(): string {
        $code = '';
        while (strlen($code) < self::LENGTH) {
            $code .= self::LETTERS[random_int(0, strlen(self::LETTERS) - 1)];
        }
        return $code;
    }

    /** A code as people read it: ABCD-EFGH-JKMN. */
    private static function spaced(string $code): string {
        return implode('-', str_split($code, 4));
    }

    /** The website's label for one checkout, 32 random hexadecimal digits, as it is kept: only its fingerprint. */
    private static function reference(string $typed): ?string {
        return preg_match('/^[0-9a-f]{32}$/', $typed) ? hash('sha256', $typed) : null;
    }

    /**
     * What the thank-you page may say about the checkout with this label: that Givebutter confirmed it, and whether Embers were
     * asked for. The label is random and known only to the donor's own browser, and nothing about the donor is said.
     */
    public static function status(string $typed): array {
        global $DB;
        $ref = self::reference($typed);
        if (!self::on() || $ref === null) {
            return ['state' => 'unknown'];
        }
        $rows = $DB->get_records_select('local_ignite_gift', "ref = ? AND state = 'paid' AND timecreated > ?", [$ref, time() - self::FRESH],
            'id DESC', 'id, wants, embers', 0, 1);
        if (!$row = reset($rows)) {
            return ['state' => 'waiting'];
        }
        // Null: they answered, and staff have to look at what.
        return ['state' => 'confirmed', 'embers' => (int)$row->wants === 2 ? null : (int)$row->wants === 1 && (int)$row->embers > 0];
    }

    /** Every minute: look for donations a webhook missed when it is time, then send the emails that are due. Returns both counts. */
    public static function tick(int $now): array {
        if (!self::on() || !givebutter::ready()) {
            return [0, 0];
        }
        $seen = 0;
        if ($now >= (int)get_config('local_ignite', 'givebutternext')) {
            $seen = self::look($now);
        }
        return [$seen, self::post($now)];
    }

    /** Ask for the next look now, because a webhook came that could not be followed up. */
    public static function hurry(): void {
        set_config('givebutternext', 0, 'local_ignite');
    }

    private static function look(int $now): int {
        set_config('givebutternext', $now + self::LOOK, 'local_ignite');
        $last = (int)get_config('local_ignite', 'givebutterseen');
        $seen = 0;
        try {
            foreach (givebutter::changed($last ? $last - self::OVERLAP : 0) as $transaction) {
                self::record(givebutter::read($transaction));
                $seen++;
            }
            set_config('givebutterseen', $now, 'local_ignite');
            set_config('givebutterproblem', '', 'local_ignite');
        } catch (\Throwable $error) {
            // Nothing is lost: the next look starts from the last one that worked.
            set_config('givebutterproblem', $error->getMessage(), 'local_ignite');
            mtrace('Givebutter could not be read: ' . $error->getMessage());
        }
        return $seen;
    }

    /** Send the codes that are due. Returns how many went out. */
    private static function post(int $now): int {
        global $DB;
        $due = $DB->get_records_select('local_ignite_gift', "mailnext > 0 AND mailnext <= ? AND state = 'paid'", [$now], 'mailnext, id', 'id', 0, self::AT_ONCE);
        $sent = $refused = 0;
        foreach ($due as $one) {
            $took = self::mail((int)$one->id, $now);
            $sent += (int)$took;
            $refused = $took ? 0 : $refused + 1;
            if ($refused >= self::GIVE_UP) {
                break;
            }
        }
        return $sent;
    }

    /**
     * Email one donor their code. The address is asked from Givebutter at that moment and is not kept. It is marked as sent
     * afterwards: if this stops halfway the same code may arrive twice, which is better than never.
     */
    private static function mail(int $id, int $now): bool {
        global $DB;
        $txn = (string)$DB->get_field('local_ignite_gift', 'txn', ['id' => $id]);
        try {
            $found = givebutter::fetch($txn);
            $donation = $found === null ? null : givebutter::read($found);
            if ($donation) {
                // Refunded since: this takes the email off the list.
                self::record($donation);
            }
        } catch (\Throwable $error) {
            $donation = null;
        }
        return access::locked('gift:' . sha1($txn), static function() use ($DB, $id, $now, $donation): bool {
            $row = $DB->get_record('local_ignite_gift', ['id' => $id]);
            if (!$row || $row->state !== 'paid' || !(int)$row->mailnext || $row->code === null) {
                return true;
            }
            $sender = '\local_ignite_emails\mail';
            $took = $donation && validate_email($donation['email']) && method_exists($sender, 'gift') &&
                $sender::gift($donation['email'], ['ember_count' => number_format((int)$row->embers),
                    'gift_code' => self::spaced(\core\encryption::decrypt($row->code)), 'redeem_link' => self::page()]);
            if ($took) {
                self::change($row, ['mailnext' => 0, 'timemailed' => $now]);
                return true;
            }
            $tries = (int)$row->mailtries + 1;
            self::change($row, ['mailtries' => $tries, 'mailnext' => isset(self::AGAIN[$tries - 1]) ? $now + self::AGAIN[$tries - 1] : 0]);
            return false;
        });
    }

    /** Where a code is redeemed: the box on the Shop. */
    public static function page(): string {
        return (new \moodle_url('/local/ignite/shop.php'))->out(false) . '#gift-code';
    }

    /**
     * The signed-in learner redeems a code. Returns what happened, as the ending of the message that says so. The code's own
     * lock lets one person at a time through, and the update itself only takes a code that nobody has.
     */
    public static function redeem(string $typed): string {
        global $DB;
        $userid = access::learner('fuse');
        if (!self::on() || !access::enabled('shop') || \core\session\manager::is_loggedinas()) {
            return 'closed';
        }
        if (fuse::pretend() !== null) {
            return 'pretend';
        }
        if (self::tries($userid) >= self::TRIES) {
            return 'slow';
        }
        $code = preg_replace('/[^A-Z0-9]/', '', strtoupper($typed));
        $id = strlen($code) === self::LENGTH ? (int)$DB->get_field('local_ignite_gift', 'id', ['codehash' => hash('sha256', $code)]) : 0;
        if (!$id) {
            self::tries($userid, 1);
            return 'wrong';
        }
        return access::locked('giftcode:' . $id, static function() use ($DB, $id, $userid): string {
            $row = $DB->get_record('local_ignite_gift', ['id' => $id], '*', MUST_EXIST);
            if ((int)$row->redeemedby) {
                return (int)$row->redeemedby === $userid ? 'mine' : 'used';
            }
            if ($row->state !== 'paid') {
                return 'cancelled';
            }
            $now = time();
            $DB->execute("UPDATE {local_ignite_gift} SET redeemedby = ?, timeredeemed = ?, timemodified = ?
                WHERE id = ? AND redeemedby = 0 AND state = 'paid'", [$userid, $now, $now, $id]);
            return (int)$DB->get_field('local_ignite_gift', 'redeemedby', ['id' => $id]) === $userid ? 'added' : 'used';
        });
    }

    /** How many wrong codes this person typed in the last hour, after counting another one if there was one. */
    private static function tries(int $userid, int $more = 0): int {
        [$from, $count] = array_map('intval', explode(':', get_user_preferences('local_ignite_gifttries', '0:0', $userid)));
        if ($from < time() - 3600) {
            [$from, $count] = [time(), 0];
        }
        if ($more) {
            $count += $more;
            set_user_preference('local_ignite_gifttries', $from . ':' . $count, $userid);
        }
        return $count;
    }

    /** The Embers a learner has from gift codes. A refund takes back only a code nobody used; staff can take back the rest. */
    public static function embers(int $userid): int {
        global $DB;
        return self::installed() ? (int)$DB->get_field_select('local_ignite_gift', 'COALESCE(SUM(embers), 0)',
            "redeemedby = ? AND state <> 'cancelled'", [$userid]) : 0;
    }

    /** The box on the Shop: what the last try did, if there was one. Null while gift codes are off. */
    public static function box(int $userid, string $result = ''): ?array {
        global $DB;
        if (!self::on()) {
            return null;
        }
        $added = 0;
        if ($result === 'added') {
            // Read back from the code itself, so the address of the page cannot claim anything.
            $rows = $DB->get_records_select('local_ignite_gift', 'redeemedby = ? AND timeredeemed > ?', [$userid, time() - 600], 'timeredeemed DESC, id DESC', 'id, embers', 0, 1);
            $added = (int)(reset($rows)->embers ?? 0);
        }
        $context = \context_system::instance();
        $look = has_capability('moodle/site:config', $context) && has_capability('local/ignite:configure', $context) ? self::waiting() : 0;
        $known = in_array($result, ['wrong', 'used', 'mine', 'cancelled', 'slow', 'pretend'], true);
        return ['url' => (new \moodle_url('/local/ignite/redeem.php'))->out(false), 'sesskey' => sesskey(),
            'added' => $added ? get_string('gift_added', 'local_ignite', number_format($added)) : '',
            'problem' => $known ? get_string('gift_problem_' . $result, 'local_ignite') : '',
            // Staff are told when a donation needs a person.
            'desk' => !$look ? null : ['url' => (new \moodle_url('/local/ignite/gifts.php'))->out(false),
                'label' => get_string($look === 1 ? 'gift_desk_link1' : 'gift_desk_link', 'local_ignite', $look)]];
    }

    /** How many things wait for staff: names for the wall, answers nobody could read, and emails that never went out. */
    private static function waiting(): int {
        global $DB;
        return $DB->count_records('local_ignite_supporter', ['state' => 'waiting']) + $DB->count_records_select('local_ignite_gift',
            self::kind(false) . " AND state = 'paid' AND (wants = 2 OR (code IS NOT NULL AND redeemedby = 0 AND mailnext = 0 AND timemailed = 0))");
    }

    /**
     * Staff: make codes to hand out. Each is worth the same, and each works once, for one learner: there is no code that several
     * people can use. Returns the batch, for the page that lists them, or nothing if the numbers are out of range.
     */
    public static function make(int $embers, int $count): string {
        global $DB;
        access::administrator();
        require_sesskey();
        if (!self::on() || $embers < 1 || $embers > self::MOST_EMBERS || $count < 1 || $count > self::MOST_CODES) {
            return '';
        }
        $batch = strtolower(self::code());
        $now = time();
        $rows = [];
        for ($i = 1; $i <= $count; $i++) {
            $code = self::code();
            $rows[] = (object)['txn' => self::MADE . $batch . '-' . $i, 'ref' => null, 'cents' => 0, 'embers' => $embers, 'wants' => 1, 'state' => 'paid',
                'codehash' => hash('sha256', $code), 'code' => \core\encryption::encrypt($code), 'redeemedby' => 0, 'timeredeemed' => 0,
                'mailtries' => 0, 'mailnext' => 0, 'timemailed' => 0, 'timecreated' => $now, 'timemodified' => $now];
        }
        $DB->insert_records('local_ignite_gift', $rows);
        return $batch;
    }

    /** Staff: the codes made by hand, the newest first. A code is shown until someone uses it. $batch is the one just made. */
    private static function handmade(string $batch): array {
        global $DB;
        $rows = self::installed() ? $DB->get_records_select('local_ignite_gift', self::kind(true), [], 'id DESC', '*', 0, 200) : [];
        $people = $DB->get_records_list('user', 'id', array_unique(array_filter(array_column($rows, 'redeemedby'), static fn($id): bool => $id > 0)));
        $made = $new = [];
        foreach ($rows as $row) {
            $used = (int)$row->redeemedby !== 0;
            $open = !$used && $row->state === 'paid';
            $code = $open ? self::spaced(\core\encryption::decrypt($row->code)) : '';
            if ($open && $batch !== '' && str_starts_with($row->txn, self::MADE . $batch . '-')) {
                array_unshift($new, $code);
            }
            $learner = $people[$row->redeemedby] ?? null;
            $made[] = ['id' => (int)$row->id, 'when' => userdate((int)$row->timecreated, get_string('strftimedatetimeshort', 'langconfig')),
                'embers' => get_string('fuse_embers', 'local_ignite', number_format((int)$row->embers)), 'code' => $code,
                'state' => get_string('gift_desk_code_' . ($row->state === 'cancelled' ? 'cancelled' : ($used ? 'used' : 'unused')), 'local_ignite'),
                'learner' => !$used ? null : ['name' => $learner ? fullname($learner) : get_string('shop_desk_gone', 'local_ignite'),
                    'url' => $learner ? (new \moodle_url('/user/profile.php', ['id' => $learner->id]))->out(false) : ''],
                'cancancel' => $row->state === 'paid'];
        }
        return ['made' => $made, 'hasmade' => (bool)$made, 'new' => implode("\n", $new), 'newrows' => min(count($new), 12),
            'mostembers' => self::MOST_EMBERS, 'mostcodes' => self::MOST_CODES];
    }

    /** Staff: send a donor their code again, to the address Givebutter has. */
    public static function resend(int $id): void {
        self::decide($id, static fn(\stdClass $row): array =>
            !str_starts_with($row->txn, self::MADE) && $row->state === 'paid' && $row->code !== null && !(int)$row->redeemedby ? ['mailnext' => time(), 'mailtries' => 0] : []);
    }

    /** Staff: this code is worth nothing from now on. If a learner has redeemed it, its Embers go too. */
    public static function cancel(int $id): void {
        self::decide($id, static fn(\stdClass $row): array => $row->code !== null ? ['state' => 'cancelled', 'mailnext' => 0] : []);
    }

    /** Staff: this donor did ask for Embers, though their answer could not be read. */
    public static function grant(int $id): void {
        self::decide($id, static function(\stdClass $row): array {
            if ($row->state !== 'paid' || (int)$row->wants !== 2 || $row->code !== null || !(int)$row->embers) {
                return [];
            }
            $code = self::code();
            return ['wants' => 1, 'codehash' => hash('sha256', $code), 'code' => \core\encryption::encrypt($code), 'mailnext' => time()];
        });
    }

    private static function decide(int $id, callable $choose): void {
        global $DB;
        access::administrator();
        require_sesskey();
        access::locked('giftcode:' . $id, static function() use ($DB, $id, $choose): void {
            $row = $DB->get_record('local_ignite_gift', ['id' => $id], '*', MUST_EXIST);
            if ($fields = $choose($row)) {
                self::change($row, $fields);
            }
        });
    }

    /** Staff: the codes made by hand, how the link with Givebutter is doing, the latest donations, and the names for the wall. */
    public static function desk(string $batch = ''): array {
        global $DB;
        access::administrator();
        $when = static fn(int $time): string => $time ? userdate($time, get_string('strftimedatetimeshort', 'langconfig')) : '';
        $say = static fn(string $id, $a = null): string => get_string('gift_desk_' . $id, 'local_ignite', $a);
        $rows = self::installed() ? $DB->get_records_select('local_ignite_gift', self::kind(false), [], 'id DESC', '*', 0, 200) : [];
        $people = $DB->get_records_list('user', 'id', array_unique(array_filter(array_column($rows, 'redeemedby'), static fn($id): bool => $id > 0)));
        $gifts = [];
        foreach ($rows as $row) {
            $used = (int)$row->redeemedby !== 0;
            $code = match (true) {
                (int)$row->wants === 2 && $row->state === 'paid' => 'unclear',
                $row->code === null => 'none',
                $row->state === 'cancelled' => 'cancelled',
                $row->state === 'refunded' => $used ? 'refundedused' : 'refunded',
                $used => 'used',
                default => 'unused',
            };
            $mail = match (true) {
                $row->code === null => '',
                (int)$row->mailnext > 0 && $row->state === 'paid' => $say((int)$row->mailtries ? 'mailagain' : 'mailsoon'),
                (int)$row->timemailed > 0 => $say('mailed', $when((int)$row->timemailed)),
                $row->state !== 'paid' => '',
                default => $say('mailfailed'),
            };
            $learner = $people[$row->redeemedby] ?? null;
            $gifts[] = ['id' => (int)$row->id, 'when' => $when((int)$row->timecreated), 'txn' => $row->txn,
                'amount' => '$' . number_format((int)$row->cents / 100, 2), 'refunded' => $row->state === 'refunded',
                'embers' => $row->code === null ? '' : get_string('fuse_embers', 'local_ignite', number_format((int)$row->embers)),
                'code' => $say('code_' . $code), 'attention' => in_array($code, ['unclear', 'refundedused'], true), 'mail' => $mail,
                'learner' => !$used ? null : ['name' => $learner ? fullname($learner) : get_string('shop_desk_gone', 'local_ignite'),
                    'url' => $learner ? (new \moodle_url('/user/profile.php', ['id' => $learner->id]))->out(false) : ''],
                'canresend' => $code === 'unused', 'cancancel' => in_array($code, ['unused', 'used', 'refundedused'], true), 'cangrant' => $code === 'unclear'];
        }
        $seen = (int)get_config('local_ignite', 'givebutterseen');
        $called = (int)get_config('local_ignite', 'givebuttercalled');
        $refused = (int)get_config('local_ignite', 'givebutterrefused');
        $problem = (string)get_config('local_ignite', 'givebutterproblem');
        return ['on' => self::on(), 'ready' => givebutter::ready(), 'problem' => $problem === '' ? '' : $say('problem', $problem),
            'seen' => $seen ? $say('seen', $when($seen)) : $say('neverseen'), 'called' => $called ? $say('called', $when($called)) : $say('nevercalled'),
            'refused' => $refused > $called ? $say('refused', $when($refused)) : '',
            'webhook' => $say('webhook', (new \moodle_url('/local/ignite/givebutter.php'))->out(false)),
            'gifts' => $gifts, 'hasgifts' => (bool)$gifts, 'sesskey' => sesskey(),
            'url' => (new \moodle_url('/local/ignite/gifts.php'))->out(false)] + self::handmade($batch) + supporters::desk();
    }

    /** Someone's account is erased. Their codes stay used, by nobody in particular. */
    public static function erase(int $userid): void {
        global $DB;
        if (self::installed()) {
            $DB->set_field('local_ignite_gift', 'redeemedby', -1, ['redeemedby' => $userid]);
        }
    }

    public static function has(int $userid): bool {
        global $DB;
        return self::installed() && $DB->record_exists('local_ignite_gift', ['redeemedby' => $userid]);
    }
}
