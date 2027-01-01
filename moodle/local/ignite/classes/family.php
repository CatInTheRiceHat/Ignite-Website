<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * Ignite Family Referrals: a learner's parent or guardian shares the learner's invite link and follows its count, without an
 * account. This is who they are and whether they said yes. The friends themselves are counted in referrals and nowhere else.
 *
 * The address is the one given at sign-up. That proves nothing, so nobody sees anything before they open a link sent to it and
 * say yes. Being an adult and the parent or guardian is asked again for each gift card, see family_rewards.
 *
 * A row is for one learner and one address. When the address on the account changes, the old row simply stops counting and the
 * new address has to be asked. Brothers and sisters who share a parent's address have a row each and share one page.
 *
 * The sign-up page asks a college student for no parent, so they take part themselves, with the address they sign in with. If
 * there is a parent on the account as well, either can, and whoever says yes first is the one: the same friends never pay twice.
 *
 * With "familyopen" on, somebody who isn't on Ignite at all can take part as well. The code calls them a guest. They have a link, a
 * count and gift cards like everyone else, but no learner, so no Embers. Staff take part the same way, because their accounts are no
 * learner's either.
 */
final class family {
    /** The parent or guardian's address, by profile field short name. It comes from the sign-up page. */
    private const FIELD = 'parentemail';
    /** Only until the welcome is on its way, a moment later. */
    public const ASKED = 'asked';
    public const JOINED = 'joined';
    /** With emails to parents going out by themselves: this many in a run of the task, which runs every minute. */
    private const AT_ONCE = 2;
    /** How many brothers and sisters get the same Embers as the learner a parent's account began with. */
    private const SIBLINGS = 4;
    /** A guest has a number of their own where others have the learner's: this much and the number of their row. No account gets near it. */
    private const GUESTS = 1000000000;
    /** This many new guests in 24 hours. Anyone can type anyone's address, and too many emails to wrong ones would stop all of the site's mail. */
    private const DAILY = 300;

    /** Whether the tables are there. The upgrade that adds them says so, and until then nothing reads or writes them. */
    public static function installed(): bool {
        return (bool)get_config('local_ignite', 'familytables');
    }

    /**
     * Whether parents can take part. The learners' own card, Bring a Friend, can be off meanwhile. It needs an emails plugin
     * (local_ignite_emails) that is new enough to have these emails.
     */
    public static function on(): bool {
        return access::enabled('familyreferrals') && self::installed() && referrals::installed() && method_exists('\local_ignite_emails\mail', 'family');
    }

    /** Whether people who aren't on Ignite can start. Those who have started go on when this is switched off. */
    public static function open(): bool {
        return self::on() && (bool)get_config('local_ignite', 'familyopen');
    }

    /** Whether this number stands for a guest, and not for a learner. */
    public static function guest(int $userid): bool {
        return $userid > self::GUESTS;
    }

    /** @return \stdClass[] the confirmed accounts that sign in with this address. Brothers and sisters can share one */
    private static function accounts(string $email): array {
        global $DB;
        return $email === '' ? [] : $DB->get_records_select('user', 'LOWER(TRIM(email)) = ? AND deleted = 0 AND confirmed = 1', [$email], 'id');
    }

    /** Whether this is a staff account: an open one that is not a learner's. */
    private static function works(\stdClass $user): bool {
        return !$user->suspended && !isguestuser($user) && !referrals::eligible($user);
    }

    /** The account of the staff member behind a guest's number, or null when it is somebody who isn't on Ignite. */
    public static function staff(int $userid): ?\stdClass {
        $staff = array_filter(self::guest($userid) ? self::accounts(self::address($userid)) : [], [self::class, 'works']);
        return reset($staff) ?: null;
    }

    /** An address as it is kept and compared, or nothing if it is not one. */
    public static function normal(string $email): string {
        $email = \core_text::strtolower(trim($email));
        return strlen($email) <= 100 && validate_email($email) ? $email : '';
    }

    /** @return string[] what a learner's account says now: the parent's address, and for a college student their own address and their grade */
    private static function given(int $userid): array {
        global $DB;
        $user = $DB->get_record('user', ['id' => $userid, 'deleted' => 0, 'suspended' => 0], 'id, email');
        $said = $user ? $DB->get_records_sql_menu('SELECT f.shortname, d.data FROM {user_info_data} d JOIN {user_info_field} f ON f.id = d.fieldid
            WHERE d.userid = ? AND f.shortname IN (?, ?)', [$userid, self::FIELD, 'grade']) : [];
        $grade = trim((string)($said['grade'] ?? ''));
        // The sign-up plugin knows which grades have no parent on the form. Without it, or with an older one, nobody is in college.
        $details = '\local_ignite_signup\details';
        $college = method_exists($details, 'grown') && $details::grown($grade);
        return ['parent' => self::normal((string)($said[self::FIELD] ?? '')), 'own' => $college ? self::normal($user->email) : '', 'grade' => $college ? $grade : ''];
    }

    /** @return string[] the addresses that can take part for a learner now, the parent's first. Once one has said yes, only that one */
    private static function addresses(int $userid): array {
        global $DB;
        if (self::guest($userid)) {
            return array_values($DB->get_records_menu('local_ignite_refparent', ['id' => $userid - self::GUESTS, 'userid' => $userid], '', 'id, email'));
        }
        $given = self::given($userid);
        $all = array_values(array_unique(array_filter([$given['parent'], $given['own']])));
        if (count($all) > 1) {
            [$in, $params] = $DB->get_in_or_equal($all);
            $first = $DB->get_records_select('local_ignite_refparent', "userid = ? AND state = ? AND email $in", [$userid, self::JOINED, ...$params], 'timejoined, id', 'id, email', 0, 1);
            $all = $first ? [reset($first)->email] : $all;
        }
        return $all;
    }

    /** The address to ask for a learner now, or nothing. */
    private static function address(int $userid): string {
        return self::addresses($userid)[0] ?? '';
    }

    /** Whether this address can take part for this learner now. */
    public static function allowed(int $userid, string $email): bool {
        return $email !== '' && in_array($email, self::addresses($userid), true);
    }

    /** Whether this row is still for an address on the account. Every private link asks this each time. */
    public static function current(\stdClass $parent): bool {
        return self::allowed((int)$parent->userid, $parent->email);
    }

    /** The grade of a college student whose own address this is. Nothing when it is a parent's. */
    public static function college(int $userid, string $email): string {
        $given = self::given($userid);
        return $email !== '' && $given['own'] === $email ? $given['grade'] : '';
    }

    /** The row for the address on a learner's account now, if that address was ever asked. */
    public static function of(int $userid): ?\stdClass {
        global $DB;
        foreach (self::installed() ? self::addresses($userid) : [] as $email) {
            if ($row = $DB->get_record('local_ignite_refparent', ['userid' => $userid, 'email' => $email])) {
                return $row;
            }
        }
        return null;
    }

    /** @return \stdClass[] the learners this address can take part for: a college student whose own it is, then a parent's children, oldest first */
    private static function students(string $email): array {
        global $DB;
        if ($email === '') {
            return [];
        }
        $same = 'LOWER(TRIM(' . $DB->sql_compare_text('d.data', 255) . '))';
        $all = $DB->get_records_select('user', 'LOWER(TRIM(email)) = ? AND deleted = 0 AND suspended = 0', [$email]) +
            $DB->get_records_sql("SELECT u.* FROM {user_info_data} d JOIN {user_info_field} f ON f.id = d.fieldid JOIN {user} u ON u.id = d.userid
                WHERE f.shortname = ? AND u.deleted = 0 AND u.suspended = 0 AND $same = ?", [self::FIELD, $email]);
        $all = array_filter($all, static fn(\stdClass $user): bool => self::allowed((int)$user->id, $email) && referrals::eligible($user));
        $order = array_map(static fn(\stdClass $user): array => [self::college((int)$user->id, $email) === '', (int)$user->id], $all);
        uksort($all, static fn(int $a, int $b): int => $order[$a] <=> $order[$b]);
        return array_values($all);
    }

    /**
     * The one row that stands for this address, or null. A parent has one account here, however many of their children are on
     * Ignite: one link, one count and one set of gift cards, those of the child it began with. When that child's account closes or
     * gets another address, the parent can start again with the next one. If the address ever comes back, whoever joined first counts.
     */
    public static function account(string $email): ?\stdClass {
        global $DB;
        $rows = array_filter($DB->get_records('local_ignite_refparent', ['email' => $email]), [self::class, 'current']);
        $order = static fn(\stdClass $row): array => [$row->state !== self::JOINED, (int)$row->timejoined, (int)$row->id];
        usort($rows, static fn(\stdClass $a, \stdClass $b): int => $order($a) <=> $order($b));
        return $rows[0] ?? null;
    }

    /**
     * The brothers and sisters who get the same Embers as this learner: whoever else has this parent's address, once the parent has
     * said yes and if their account began with this learner. A few at most, because anyone can type any address at sign-up.
     *
     * @return int[]
     */
    public static function siblings(int $userid): array {
        $parent = self::on() ? self::of($userid) : null;
        if (!$parent || $parent->state !== self::JOINED || self::account($parent->email)->id !== $parent->id) {
            return [];
        }
        $ids = array_map(static fn(\stdClass $student): int => (int)$student->id, self::students($parent->email));
        return array_slice(array_values(array_diff($ids, [$userid])), 0, self::SIBLINGS);
    }

    /** Whether somebody has the referral page for this learner's link, a parent or a college student themselves, and so presses Redeem for the Embers. */
    public static function redeems(int $userid): bool {
        $row = self::on() && !self::guest($userid) ? self::of($userid) : null;
        return $row && $row->state === self::JOINED && self::account($row->email)?->id === $row->id;
    }

    /** Whether this address asked for no more emails. */
    private static function quiet(string $email): bool {
        global $DB;
        return $DB->record_exists('local_ignite_refparent', ['email' => $email, 'mail' => 0]);
    }

    /** The row of this address, begun with this child, or as a guest with 0, if there is none. Whoever calls this holds the lock. */
    private static function row(int $userid, string $email): \stdClass {
        global $DB;
        if (!$row = self::account($email)) {
            $now = time();
            $id = $DB->insert_record('local_ignite_refparent', (object)['userid' => $userid, 'email' => $email, 'state' => self::ASKED, 'mail' => 1,
                'asks' => 0, 'timeasked' => 0, 'timejoined' => 0, 'timewelcomed' => 0, 'timecreated' => $now, 'timemodified' => $now]);
            if (!$userid) {
                $DB->set_field('local_ignite_refparent', 'userid', self::GUESTS + $id, ['id' => $id]);
            }
            $row = $DB->get_record('local_ignite_refparent', ['id' => $id], '*', MUST_EXIST);
        }
        return $row;
    }

    private static function change(\stdClass $row, array $fields): void {
        global $DB;
        $fields['timemodified'] = time();
        foreach ($fields as $name => $value) {
            $row->$name = $value;
        }
        $DB->update_record('local_ignite_refparent', (object)(['id' => $row->id] + $fields));
    }

    /**
     * Send a learner's parent or guardian the welcome, with their link. The learner, the task or staff can do this, and staff can say
     * which address. Returns what happened: sent, or why not (off, address, joined or declined).
     */
    public static function ask(\stdClass $student, string $email = ''): string {
        if (!self::on() || !referrals::eligible($student)) {
            return 'off';
        }
        $email = $email !== '' ? $email : self::address((int)$student->id);
        if ($email === '') {
            return 'address';
        }
        $row = access::locked('family:' . sha1($email), static fn(): ?\stdClass => self::quiet($email) ? null : self::row((int)$student->id, $email));
        if (!$row) {
            return 'declined'; // Only they can change that, on the page itself.
        }
        if ($row->state === self::JOINED) {
            return 'joined';
        }
        self::join($row);
        return 'sent';
    }

    /**
     * Someone typed an address on the page to get a link. The page itself says the same whatever it was, and leaves the looking
     * up to the task, so that neither its words nor its speed tells who is a parent here. This is that task. With $guests, an
     * address that isn't on Ignite, or is a staff member's, starts as a guest. Returns false when there were too many new ones today and this one has to wait.
     */
    public static function requested(string $email, bool $guests = false): bool {
        global $DB;
        $email = self::normal($email);
        if (!self::on() || $email === '') {
            return true;
        }
        $row = self::account($email);
        if (!$row && ($students = self::students($email))) {
            $row = access::locked('family:' . sha1($email), static fn(): \stdClass => self::row((int)$students[0]->id, $email));
        }
        // A student below college has an account but can't take part with it, and is no guest either.
        if (!$row && $guests && self::open() && !array_filter(self::accounts($email), static fn(\stdClass $user): bool => !self::works($user))) {
            if ($DB->count_records_select('local_ignite_refparent', 'userid > ? AND timecreated > ?', [self::GUESTS, time() - DAYSECS]) >= self::DAILY) {
                return false;
            }
            $row = access::locked('family:' . sha1($email), static fn(): \stdClass => self::row(0, $email));
        }
        if (!$row) {
            return true;
        }
        if ($row->state !== self::JOINED) {
            // Typing the address is enough: the email goes to that address only, so nobody else can open the page with it. Somebody
            // else may have typed it, though, so whoever asked for no more emails gets this one link and nothing after it.
            $quiet = self::quiet($email);
            $row = self::join($row, !$quiet);
            if (!$quiet) {
                return true; // The welcome is on its way, with their link.
            }
        }
        family_mail::send('access', $row);
        return true;
    }

    /** From now on this address takes part, and gets the welcome unless it wants no emails. Returns the row of its account. */
    public static function join(\stdClass $parent, bool $mail = true): \stdClass {
        global $DB;
        $row = access::locked('family:' . sha1($parent->email), static function() use ($DB, $parent, $mail): \stdClass {
            $row = self::account($parent->email) ?? $parent;
            self::change($row, ['state' => self::JOINED, 'mail' => (int)$mail, 'timejoined' => (int)$row->timejoined ?: time()]);
            if ($mail) {
                // Older rows of this address, for children who have another one by now, only have their emails switched on again.
                $DB->set_field('local_ignite_refparent', 'mail', 1, ['email' => $parent->email]);
            }
            return $row;
        });
        family_mail::queue('welcome', (int)$row->id);
        family_rewards::unlock((int)$row->userid);
        return $row;
    }

    /** No more emails to this address, but for a link they ask for and a gift card they claim. */
    public static function stop(string $email): void {
        global $DB;
        access::locked('family:' . sha1($email), static function() use ($DB, $email): void {
            $DB->execute('UPDATE {local_ignite_refparent} SET mail = 0, timemodified = ? WHERE email = ?', [time(), $email]);
        });
    }

    public static function resume(string $email): void {
        global $DB;
        $DB->set_field('local_ignite_refparent', 'mail', 1, ['email' => $email]);
    }

    /** The task: ask the parents of learners, a few at a time, if staff have switched that on. */
    public static function invite(): int {
        global $DB;
        if (!self::on() || !get_config('local_ignite', 'familyauto')) {
            return 0;
        }
        $same = 'LOWER(TRIM(' . $DB->sql_compare_text('d.data', 255) . '))';
        $waiting = $DB->get_records_sql("SELECT u.* FROM {user} u
            JOIN {user_info_data} d ON d.userid = u.id JOIN {user_info_field} f ON f.id = d.fieldid AND f.shortname = ?
            WHERE u.deleted = 0 AND u.suspended = 0 AND $same LIKE '%_@_%'
                  AND NOT EXISTS (SELECT 1 FROM {local_ignite_refparent} p WHERE p.email = $same)
            ORDER BY u.id", [self::FIELD], 0, 500);
        $asked = 0;
        foreach ($waiting as $student) {
            $asked += (int)(self::ask($student) === 'sent');
            if ($asked >= self::AT_ONCE) {
                break;
            }
        }
        return $asked;
    }

    /** What the learner's own card says about their parent or guardian. Null when parents cannot take part. */
    public static function card(int $userid): ?array {
        if (!self::on()) {
            return null;
        }
        $say = static fn(string $key, $a = null): string => get_string('family_card_' . $key, 'local_ignite', $a);
        $email = self::address($userid);
        if ($email === '') {
            return ['text' => $say('address'), 'ask' => null];
        }
        if (self::college($userid, $email) !== '') {
            return null; // They take part themselves, so there is no parent to tell them about.
        }
        // Enough of the address to know it by, on a screen that others may see.
        $masked = \core_text::substr($email, 0, 1) . '•••' . strstr($email, '@');
        $row = self::account($email);
        $state = match (true) {
            $row && $row->state === self::JOINED => 'joined',
            self::quiet($email) => 'declined',
            default => 'ask',
        };
        return ['text' => $say($state, $masked), 'ask' => $state !== 'ask' ? null : ['url' => (new \moodle_url('/local/ignite/familyinvite.php'))->out(false), 'sesskey' => sesskey()]];
    }

    /** A learner's own answers. The address is on their profile, which exports it. */
    public static function has(int $userid): bool {
        global $DB;
        return self::installed() && ($DB->record_exists('local_ignite_refparent', ['userid' => $userid]) ||
            $DB->record_exists('local_ignite_refreward', ['userid' => $userid]));
    }

    public static function export(int $userid): array {
        global $DB;
        return ['parents' => array_values($DB->get_records('local_ignite_refparent', ['userid' => $userid], 'id', 'state, mail, timeasked, timejoined, timecreated')),
            'giftcards' => array_values($DB->get_records('local_ignite_refreward', ['userid' => $userid], 'friends',
                'friends, amount, currency, state, timeclaimed, timesent, timecreated'))];
    }

    /**
     * Forget a learner and their parents. A gift card that was ordered stays in the sums without a name or an address, because
     * the money is spent. One that was not is gone.
     */
    public static function erase(int $userid): void {
        global $DB;
        if (!self::installed()) {
            return;
        }
        $DB->delete_records_select('local_ignite_reftoken', 'parentid IN (SELECT id FROM {local_ignite_refparent} WHERE userid = ?)', [$userid]);
        $DB->delete_records('local_ignite_refparent', ['userid' => $userid]);
        [$spent, $params] = $DB->get_in_or_equal(family_rewards::SPENT);
        $DB->execute("UPDATE {local_ignite_refreward} SET userid = -id, email = NULL, flags = NULL WHERE userid = ? AND state $spent", [$userid, ...$params]);
        $DB->delete_records('local_ignite_refreward', ['userid' => $userid]);
    }
}
