<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup\form;

use local_ignite_signup\details;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->libdir . '/formslib.php');

/**
 * The sign-up page's profile questions, for an account that was made before they were asked or without that page.
 *
 * Each question is drawn and saved by its own profile field, so the list follows whatever the site asks
 * on sign-up. The fields are added without Moodle's lock, which would grey them out here.
 */
final class details_form extends \moodleform {
    /** A question this long gets a whole row to itself. */
    private const WIDE = 60;

    protected function definition() {
        $mform = $this->_form;
        if (!empty($this->_customdata['country'])) {
            // The sign-up page's own Country box.
            $mform->addElement('select', 'country', get_string('country'),
                ['' => get_string('selectacountry')] + get_string_manager()->get_list_of_countries());
            $mform->addRule('country', get_string('selectacountry'), 'required', null, 'client');
        }
        $parentshown = false;
        foreach ($this->_customdata['fields'] as $shortname => $field) {
            if (!$parentshown && in_array($shortname, details::PARENT_ALL, true)) {
                $parentshown = true;
                $mform->addElement('html', \html_writer::div(
                    \html_writer::tag('h2', get_string('details_parent', 'local_ignite_signup')) .
                    \html_writer::tag('p', get_string('details_parent_desc', 'local_ignite_signup')),
                    'ignite-details-group', ['id' => 'ignite-details-parent']));
            }
            $field->edit_field_add($mform);
            $field->edit_field_set_default($mform);
            $field->edit_field_set_required($mform);
            if (!$mform->elementExists($field->inputname)) {
                continue;
            }
            $element = $mform->getElement($field->inputname);
            if ($element->getType() === 'select' && isset($element->_options[0]) &&
                    (string)($element->_options[0]['attr']['value'] ?? '') === '' &&
                    trim((string)$element->_options[0]['text']) === '') {
                // A drop-down that may be left alone has a blank first answer; it reads "Choose..." as on sign-up.
                $element->_options[0]['text'] = get_string('choose') . '...';
            }
            if (\core_text::strlen(format_string($field->field->name)) > self::WIDE) {
                $element->updateAttributes(['data-ignite-wide' => '1']);
            }
            if ($shortname === 'school' && $element->getType() === 'text') {
                $element->updateAttributes(['placeholder' => get_string('details_school_hint', 'local_ignite_signup')]);
            }
        }
        $this->add_action_buttons(false, get_string('details_save', 'local_ignite_signup'));
    }

    public function validation($data, $files) {
        $errors = parent::validation($data, $files);
        $fields = $this->_customdata['fields'];
        $usernew = (object)$data;
        $usernew->id = (int)$this->_customdata['userid'];
        $answers = [];
        foreach ($fields as $shortname => $field) {
            $value = $data[$field->inputname] ?? '';
            $answers[$shortname] = is_array($value) ? (string)($value['text'] ?? '') : (string)$value;
            $errors += $field->edit_validate_field($usernew);
            // Moodle's own "required" rule lets a box of spaces through.
            if ($field->is_required() && trim($answers[$shortname]) === '' && !isset($errors[$field->inputname])) {
                $errors[$field->inputname] = get_string('required');
            }
        }
        foreach (details::parent_problems($answers) as $shortname => $message) {
            $errors[$fields[$shortname]->inputname] = get_string($message, 'local_ignite_signup');
        }
        return $errors;
    }
}
