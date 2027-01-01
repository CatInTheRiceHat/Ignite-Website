<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

use local_ignite\referral_signup;
use local_ignite\referrals;

defined('MOODLE_INTERNAL') || die();

/**
 * The box for a six-digit referral code, on the sign-up form and on "Finish Your Account". The Ignite plugin knows the codes and
 * notes who invited whom. Without it, or with referrals switched off, there is no box.
 */
final class referral_box {
    /**
     * Draw the box, ahead of another element where there is one. Whoever came through an invite link finds its code in it.
     *
     * @param MoodleQuickForm $mform
     */
    public static function add($mform, string $before = ''): void {
        if (!self::on()) {
            return;
        }
        $box = $mform->createElement('text', referral_signup::BOX, get_string('code_box', 'local_ignite_signup'),
            ['inputmode' => 'numeric', 'autocomplete' => 'off', 'maxlength' => 20, 'placeholder' => get_string('code_hint', 'local_ignite_signup')]);
        if ($before !== '' && $mform->elementExists($before)) {
            $mform->insertElementBefore($box, $before);
        } else {
            $mform->addElement($box);
        }
        $mform->setType(referral_signup::BOX, PARAM_TEXT);
        $mform->setDefault(referral_signup::BOX, referral_signup::waiting());
        // Not inside the section of profile questions above it, which the sign-up page's own script empties and hides.
        $mform->closeHeaderBefore(referral_signup::BOX);
        // Six digits, also with spaces or dashes in them, as referrals::six() reads them. An empty box is fine.
        $mform->addRule(referral_signup::BOX, get_string('code_wrong', 'local_ignite_signup'), 'regex', '/^[\s-]*([0-9][\s-]*){6}$/', 'client');
    }

    /** What is wrong with the code in a form that was sent in, by element name. A mistyped one would lose somebody their reward. */
    public static function errors(array $data): array {
        $typed = self::on() ? trim((string)($data[referral_signup::BOX] ?? '')) : '';
        return $typed === '' || referral_signup::good($typed) ? [] : [referral_signup::BOX => get_string('code_wrong', 'local_ignite_signup')];
    }

    private static function on(): bool {
        return class_exists(referral_signup::class) && referrals::running();
    }
}
