<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * Ignite Family Referrals: a learner's parent or guardian shares the same invite link and follows the same count, without an
 * account. This is who they are and whether they said yes. The friends themselves are counted in referrals and nowhere else.
 *
 * The address is the one given at sign-up. That proves nothing, so nobody sees anything before they open a link sent to it and
 * say yes. Being an adult and the parent or guardian is asked again for each gift card, see family_rewards.
 *
 * A row is for one learner and one address. When the address on the account changes, the old row simply stops counting and the
 * new address has to be asked. Brothers and sisters who share a parent's address have a row each and share one page.
 */
final class family {
    /** The parent or guardian's address, by profile field short name. It comes from the sign-up page. */
    private const FIELD = 'parentemail';
    public const ASKED = 'asked';
    public const JOINED = 'joined';
    public const DECLINED = 'declined';
    /** A learner can have the same address asked this often, and not twice in a day. */
    private const ASKS = 3;
    private const PAUSE = DAYSECS;
    /** With emails to parents going out by themselves: this many in a run of the task, which runs every minute. */
    private const AT_ONCE = 2;

    /** Whether the tables are there. The upgrade that adds them says so, and until then nothing reads or writes them. */
    public static function installed(): bool {
        return (bool)get_config('local_ignite', 'familytables');
    }

    /**
     * Whether parents can take part. It needs Bring a Friend to be on, because there is only that one program, and an emails
     * plugin (local_ignite_emails) that is new enough to have these emails.
     */
    public static function on(): bool {
        return access::enabled('familyreferrals') && self::installed() && referrals::on() && method_exists('\local_ignite_emails\mail', 'family');
    }

    /** An address as it is kept and compared, or nothing if it is not one. */
    public static function normal(string $email): string {
        $email = \core_text::strtolower(trim($email));
        return strlen($email) <= 100 && validate_email($email) ? $email : '';
    }

    /** The parent or guardian's address on a learner's account now, or nothing. */
    public static function address(int $userid): string {
        global $DB;
        return self::normal((string)$DB->get_field_sql('SELECT d.data FROM {user_info_data} d JOIN {user_info_field} f ON f.id = d.fieldid
            JOIN {user} u ON u.id = d.userid WHERE f.shortname = ? AND d.userid = ? AND u.deleted = 0 AND u.suspended = 0', [self::FIELD, $userid]));
    }

    /** Whether this row is still for the address on the account. Every private link asks this each time. */
    public static function current(\stdClass $parent): bool {
        return $parent->email !== '' && self::address((int)$parent->userid) === $parent->email;
    }

    /** The row for the address on a learner's account now, if that address was ever asked. */
    public static function of(int $userid): ?\stdClass {
        global $DB;
        $email = self::installed() ? self::address($userid) : '';
        return $email === '' ? null : ($DB->get_record('local_ignite_refparent', ['userid' => $userid, 'email' => $email]) ?: null);
    }

    /** @return \stdClass[] the learners who have this address for their parent or guardian and can invite friends, oldest first */
    private static function students(string $email): array {
        global $DB;
        $same = 'LOWER(TRIM(' . $DB->sql_compare_text('d.data', 255) . '))';
        return array_values(array_filter($email === '' ? [] : $DB->get_records_sql("SELECT u.* FROM {user_info_data} d
            JOIN {user_info_field} f ON f.id = d.fieldid JOIN {user} u ON u.id = d.userid
            WHERE f.shortname = ? AND u.deleted = 0 AND u.suspended = 0 AND $same = ? ORDER BY u.id", [self::FIELD, $email]), [referrals::class, 'invites']));
    }

    /** @return \stdClass[] a parent's own children: every row of this address that said yes and still counts, oldest first */
    public static function children(string $email): array {
        global $DB;
        return array_values(array_filter($DB->get_records('local_ignite_refparent', ['email' => $email, 'state' => self::JOINED], 'userid'), [self::class, 'current']));
    }

    /** Whether this address asked for no more emails, for any of its children. */
    private static function quiet(string $email): bool {
        global $DB;
        return $DB->record_exists('local_ignite_refparent', ['email' => $email, 'mail' => 0]);
    }

    private static function row(int $userid, string $email): \stdClass {
        global $DB;
        if (!$row = $DB->get_record('local_ignite_refparent', ['userid' => $userid, 'email' => $email])) {
            $now = time();
            $id = $DB->insert_record('local_ignite_refparent', (object)['userid' => $userid, 'email' => $email, 'state' => self::ASKED, 'mail' => 1,
                'asks' => 0, 'timeasked' => 0, 'timejoined' => 0, 'timewelcomed' => 0, 'timecreated' => $now, 'timemodified' => $now]);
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
     * Ask a learner's parent or guardian whether they want to take part. The learner, the task or staff can do this. Returns
     * what happened: sent, or why not (off, team, address, joined, declined, enough or wait).
     */
    public static function ask(\stdClass $student, bool $staff = false): string {
        if (!self::on()) {
            return 'off';
        }
        if (!referrals::invites($student)) {
            return 'team';
        }
        $email = self::address((int)$student->id);
        if ($email === '') {
            return 'address';
        }
        return access::locked('family:' . sha1($email), static function() use ($student, $staff, $email): string {
            if (self::quiet($email)) {
                return 'declined'; // Only they can change that, on the page itself.
            }
            $row = self::row((int)$student->id, $email);
            if ($row->state === self::JOINED) {
                return 'joined';
            }
            if (!$staff && $row->asks >= self::ASKS) {
                return 'enough';
            }
            if ($row->timeasked > time() - ($staff ? 60 : self::PAUSE)) {
                return 'wait';
            }
            self::change($row, ['asks' => $row->asks + 1, 'timeasked' => time()]);
            family_mail::queue('verify', (int)$row->id);
            return 'sent';
        });
    }

    /**
     * Someone typed an address on the page to get a link. The page itself says the same whatever it was, and leaves the looking
     * up to the task, so that neither its words nor its speed tells who is a parent here. This is that task.
     */
    public static function requested(string $email): void {
        $email = self::normal($email);
        if (!self::on() || $email === '') {
            return;
        }
        if ($children = self::children($email)) {
            family_mail::send('access', $children[0]);
            return;
        }
        if ($students = self::students($email)) {
            $row = access::locked('family:' . sha1($email), static fn(): \stdClass => self::row((int)$students[0]->id, $email));
            family_mail::send('verify', $row);
        }
    }

    /** They opened the link in their email and said yes. It holds for every child of theirs who can invite friends now. */
    public static function join(\stdClass $parent): void {
        global $DB;
        access::locked('family:' . sha1($parent->email), static function() use ($DB, $parent): void {
            foreach (array_unique([(int)$parent->userid, ...array_map(static fn(\stdClass $user): int => (int)$user->id, self::students($parent->email))]) as $userid) {
                $row = self::row($userid, $parent->email);
                self::change($row, ['state' => self::JOINED, 'mail' => 1, 'timejoined' => (int)$row->timejoined ?: time()]);
                family_links::end((int)$row->id, 'verify');
            }
            // Children who are no longer theirs or in no team any more only have their emails switched on again.
            $DB->set_field('local_ignite_refparent', 'mail', 1, ['email' => $parent->email]);
        });
        family_mail::queue('welcome', (int)$parent->id);
        foreach (self::children($parent->email) as $child) {
            family_rewards::unlock((int)$child->userid);
        }
    }

    /** No more emails to this address, but for a link they ask for and a gift card they claim. Whoever had not said yes has said no. */
    public static function stop(string $email): void {
        global $DB;
        access::locked('family:' . sha1($email), static function() use ($DB, $email): void {
            $DB->execute('UPDATE {local_ignite_refparent} SET mail = 0, state = CASE WHEN state = ? THEN ? ELSE state END, timemodified = ? WHERE email = ?',
                [self::ASKED, self::DECLINED, time(), $email]);
        });
    }

    public static function resume(string $email): void {
        global $DB;
        $DB->set_field('local_ignite_refparent', 'mail', 1, ['email' => $email]);
    }

    /** The task: ask the parents of learners who can invite friends, a few at a time, if staff have switched that on. */
    public static function invite(): int {
        global $DB;
        if (!self::on() || !get_config('local_ignite', 'familyauto')) {
            return 0;
        }
        $same = 'LOWER(TRIM(' . $DB->sql_compare_text('d.data', 255) . '))';
        $waiting = $DB->get_records_sql("SELECT u.* FROM {local_ignite_member} m JOIN {user} u ON u.id = m.userid
            JOIN {user_info_data} d ON d.userid = u.id JOIN {user_info_field} f ON f.id = d.fieldid AND f.shortname = ?
            WHERE u.deleted = 0 AND u.suspended = 0 AND $same LIKE '%_@_%'
                  AND NOT EXISTS (SELECT 1 FROM {local_ignite_refparent} p WHERE p.userid = u.id AND p.email = $same)
                  AND NOT EXISTS (SELECT 1 FROM {local_ignite_refparent} q WHERE q.email = $same AND q.mail = 0)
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
        global $DB;
        if (!self::on()) {
            return null;
        }
        $say = static fn(string $key, $a = null): string => get_string('family_card_' . $key, 'local_ignite', $a);
        $email = self::address($userid);
        if ($email === '') {
            // The sign-up page asks college students and older for no parent, so they are not told that one is missing.
            $grade = (string)$DB->get_field_sql('SELECT d.data FROM {user_info_data} d JOIN {user_info_field} f ON f.id = d.fieldid
                WHERE f.shortname = ? AND d.userid = ?', ['grade', $userid]);
            $details = '\local_ignite_signup\details';
            return class_exists($details) && $details::grown($grade) ? null : ['text' => $say('address'), 'ask' => null];
        }
        // Enough of the address to know it by, on a screen that others may see.
        $masked = \core_text::substr($email, 0, 1) . '•••' . strstr($email, '@');
        $row = self::of($userid);
        $state = match (true) {
            $row && $row->state === self::JOINED => 'joined',
            self::quiet($email) => 'declined',
            $row && $row->asks >= self::ASKS => 'enough',
            $row && $row->timeasked > time() - self::PAUSE => 'sent',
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
