<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite;

defined('MOODLE_INTERNAL') || die();

/**
 * What a new friend must have done before a referral counts, read from Moodle's own records each time: made an account of their
 * own, shown that its email address is theirs, answered its questions, and signed in.
 */
final class referral_proof {
    /** The sign-in methods of accounts people make for themselves. Staff-made and imported accounts have others. */
    public const SIGNUPS = ['email', 'oauth2'];
    /** For one inviter, the most friends with the same email address. It leaves room for brothers and sisters, who share a parent's. */
    private const SHARED = 3;

    /** Whether everything is there, on both sides. */
    public static function ready(\stdClass $referral): bool {
        global $DB;
        $user = $DB->get_record('user', ['id' => $referral->userid, 'deleted' => 0, 'suspended' => 0, 'confirmed' => 1]);
        if (!$user || !in_array($user->auth, self::SIGNUPS, true) || $user->currentlogin < $referral->timecreated ||
                !self::owned($referral, $user) || self::owes($user)) {
            return false;
        }
        $inviter = $DB->get_record('user', ['id' => $referral->inviterid]);
        return $inviter && referrals::invites($inviter) && referrals::eligible($user) && !self::known($user) && !self::crowded($referral, $user);
    }

    /**
     * Whether this person has an account already, the inviter's own included: the same name with the same email address. One of
     * the two alone says nothing, because brothers and sisters share a parent's address and two people can share a name. A
     * sign-up that was never confirmed is no account yet, so somebody may start again. Of two such accounts only one counts.
     */
    public static function known(\stdClass $user): bool {
        global $DB;
        $name = static fn(string $text): string => \core_text::strtolower(trim(preg_replace('/\s+/u', ' ', $text) ?? ''));
        foreach ($DB->get_records_sql("SELECT u.id, u.email FROM {user} u LEFT JOIN {local_ignite_referral} r ON r.userid = u.id
                WHERE u.deleted = 0 AND u.confirmed = 1 AND u.id <> ? AND (u.id < ? OR r.state = 'qualified')
                      AND LOWER(TRIM(u.firstname)) = ? AND LOWER(TRIM(u.lastname)) = ?",
                [$user->id, $user->id, $name($user->firstname), $name($user->lastname)]) as $other) {
            if (self::mailbox($other->email) === self::mailbox($user->email)) {
                return true;
            }
        }
        return false;
    }

    /** Whether this inviter has as many friends with this email address as can count. */
    private static function crowded(\stdClass $referral, \stdClass $user): bool {
        global $DB;
        $mailbox = self::mailbox($user->email);
        return self::SHARED <= count(array_filter($DB->get_fieldset_sql("SELECT u.email FROM {local_ignite_referral} r JOIN {user} u ON u.id = r.userid
            WHERE r.inviterid = ? AND r.state = 'qualified'", [$referral->inviterid]), static fn(string $email): bool => self::mailbox($email) === $mailbox));
    }

    /** The inbox an address is delivered to: name+anything@ goes to name@, and Gmail takes no notice of dots. */
    private static function mailbox(string $email): string {
        [$name, $domain] = explode('@', \core_text::strtolower(trim($email)), 2) + [1 => ''];
        $name = explode('+', $name, 2)[0];
        return in_array($domain, ['gmail.com', 'googlemail.com'], true) ? str_replace('.', '', $name) . '@gmail.com' : $name . '@' . $domain;
    }

    /**
     * Whether the email address is known to be theirs. A confirmed account alone does not say so: with the confirmation email
     * switched off every sign-up starts confirmed. Either the link in that email was opened, or a provider Moodle trusts
     * without such an email, such as Google, vouches for this very address.
     */
    private static function owned(\stdClass $referral, \stdClass $user): bool {
        global $DB;
        return $referral->timeverified || $DB->record_exists_sql("SELECT 1 FROM {auth_oauth2_linked_login} l
            JOIN {oauth2_issuer} i ON i.id = l.issuerid
            WHERE l.userid = ? AND l.confirmtoken = '' AND i.requireconfirmation = 0 AND LOWER(l.email) = LOWER(?)", [$user->id, $user->email]);
    }

    /** Whether they still have required questions to answer, or policies to agree to. */
    private static function owes(\stdClass $user): bool {
        if (user_not_fully_set_up($user, true) ||
                (class_exists(\local_ignite_signup\details::class) && \local_ignite_signup\details::owes($user))) {
            return true;
        }
        return !$user->policyagreed && (new \core_privacy\local\sitepolicy\manager())->is_defined();
    }
}
