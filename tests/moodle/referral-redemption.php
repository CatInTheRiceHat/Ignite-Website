<?php
// A stand-in for private test sites only, never for the real Hub. Bring a Friend cannot be switched on until learners can use
// its Embers, and no Sol accessory costs Embers yet. On a test copy of Moodle this file takes that place, so that the rest can
// be tried: copy it to local/ignite_avatar/classes/redemption.php there. It opens with the setting referralstandin.
namespace local_ignite_avatar;

defined('MOODLE_INTERNAL') || die();

final class redemption {
    public static function open(): bool {
        return (bool)get_config('local_ignite', 'referralstandin');
    }

    /** The Embers an account has used. A test sets them by hand. */
    public static function spent(int $userid): int {
        return (int)get_user_preferences('local_ignite_referralspent', 0, $userid);
    }
}
