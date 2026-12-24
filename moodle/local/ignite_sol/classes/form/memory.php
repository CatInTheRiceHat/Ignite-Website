<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_sol\form;

defined('MOODLE_INTERNAL') || die();

require_once($CFG->libdir . '/formslib.php');

/** The one switch on a student's Sol's Memory page. */
final class memory extends \moodleform {
    protected function definition(): void {
        $this->_form->addElement('advcheckbox', 'memory', '', get_string('ui_memory', 'local_ignite_sol'));
        $this->add_action_buttons();
    }
}
