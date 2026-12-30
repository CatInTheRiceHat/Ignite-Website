<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\admin;

defined('MOODLE_INTERNAL') || die();

/** The switch for Bring a Friend. It stays off while learners have nowhere to use the Embers. */
final class referrals_setting extends \admin_setting_configcheckbox {
    public function write_setting($data) {
        if ((string)$data === $this->yes && !\local_ignite\referrals::redeemable()) {
            return get_string('referrals_blocked', 'local_ignite');
        }
        return parent::write_setting($data);
    }
}
