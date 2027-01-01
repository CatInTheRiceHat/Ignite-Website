<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup\form;

use local_ignite_signup\details;
use local_ignite_signup\referral_box;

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

    /** The Yes and No buttons of the media permission, together. */
    private const MEDIA_GROUP = 'ignitemedia';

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
            $media = $shortname === details::MEDIA ? details::media_answers(array_keys($field->options ?? [])) : null;
            if ($media) {
                // Yes and No buttons with neither one chosen: a yes counts only when the person picked it.
                $mform->addGroup([
                    $mform->createElement('radio', $field->inputname, '', get_string('yes'), $media[0]),
                    $mform->createElement('radio', $field->inputname, '', get_string('no'), $media[1]),
                ], self::MEDIA_GROUP, get_string('details_media', 'local_ignite_signup') .
                    \html_writer::span(get_string('details_media_about', 'local_ignite_signup'), 'ignite-details-about'), '', false);
                $mform->addRule(self::MEDIA_GROUP, get_string('required'), 'required', null, 'client');
                continue;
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
        if (!empty($this->_customdata['code'])) {
            referral_box::add($mform);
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
        // The parent or guardian boxes show once a grade that needs them is chosen, so until then they are not marked.
        $problems = isset($fields['grade'], $errors[$fields['grade']->inputname]) ? [] : details::parent_problems($answers,
            (string)($this->_customdata['email'] ?? ''));
        foreach ($problems as $shortname => $message) {
            $errors[$fields[$shortname]->inputname] = get_string($message, 'local_ignite_signup');
        }
        // The buttons show their message on the pair, not on one of the two.
        $media = isset($fields[details::MEDIA]) ? $fields[details::MEDIA]->inputname : '';
        if (isset($errors[$media]) && $this->_form->elementExists(self::MEDIA_GROUP)) {
            $errors[self::MEDIA_GROUP] = $errors[$media];
            unset($errors[$media]);
        }
        return $errors + (empty($this->_customdata['code']) ? [] : referral_box::errors($data));
    }
}
