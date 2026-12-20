<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol\admin;

defined('MOODLE_INTERNAL') || die();

/** The help list is refused while any line cannot be read, so a typing slip never hides a service from a student. */
final class helplines_setting extends \admin_setting_configtextarea {
    public function validate($data) {
        $errors = \local_ignite_sol\help::parse((string)$data)['errors'];
        return $errors ? get_string('helplines_error', 'local_ignite_sol', implode(', ', $errors)) : true;
    }
}
