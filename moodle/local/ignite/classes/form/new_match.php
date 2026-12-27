<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite\form;
defined('MOODLE_INTERNAL') || die();
require_once($CFG->libdir . '/formslib.php');

use local_ignite\matchmaker;

/** Everything there is to say about a Match, on one short page. */
final class new_match extends \moodleform {
    public function definition(): void {
        $f = $this->_form;
        $label = static fn(string $id, $a = null): string => get_string('newmatch_' . $id, 'local_ignite', $a);
        $f->addElement('hidden', 'id', 0);
        $f->setType('id', PARAM_INT);

        $f->addElement('text', 'name', $label('name'), ['size' => 60, 'maxlength' => 255]);
        $f->setType('name', PARAM_TEXT);
        $f->addRule('name', null, 'required', null, 'client');

        $f->addElement('filemanager', 'picture', $label('picture'), null, ['subdirs' => 0, 'maxfiles' => 1,
            'maxbytes' => matchmaker::LARGEST, 'accepted_types' => matchmaker::PICTURES]);
        $f->addElement('text', 'alt', $label('alt'), ['size' => 60, 'maxlength' => 500]);
        $f->setType('alt', PARAM_TEXT);

        $f->addElement('editor', 'about', $label('about'), ['rows' => 8], ['maxfiles' => 0]);
        $f->setType('about', PARAM_RAW);
        $f->addRule('about', null, 'required', null, 'client');

        $this->choices('answer', $label('answer'), array_combine(matchmaker::ANSWERS,
            array_map(static fn(string $answer): string => $label('answer_' . $answer), matchmaker::ANSWERS)));
        $f->addElement('text', 'limit', $label('limit'), ['size' => 4, 'inputmode' => 'numeric']);
        $f->setType('limit', PARAM_INT);
        $f->hideIf('limit', 'answer', 'eq', 'picture');

        $f->addElement('date_selector', 'lastday', $label('lastday'), ['timezone' => \local_ignite\campfire::TIMEZONE,
            'startyear' => (int)date('Y'), 'stopyear' => (int)date('Y') + 2]);

        $sizes = [];
        foreach (matchmaker::SIZES as $size => $prizes) {
            $sizes[$size] = $label('size_' . $size, (object)['first' => $prizes[1], 'second' => $prizes[2], 'third' => $prizes[3], 'entry' => $prizes[0]]);
        }
        $this->choices('size', $label('size'), $sizes + ['own' => $label('size_own')]);
        foreach (['first', 'second', 'third', 'entry'] as $place) {
            $f->addElement('text', $place, $label($place), ['size' => 4, 'inputmode' => 'numeric']);
            $f->setType($place, PARAM_INT);
            $f->hideIf($place, 'size', 'neq', 'own');
        }
        $this->add_action_buttons(true, $label($this->_customdata['closes'] ? 'save' : 'pin'));
    }

    /** One choice out of a few, each on its own line. */
    private function choices(string $name, string $label, array $choices): void {
        $buttons = [];
        foreach ($choices as $value => $words) {
            $buttons[] = $this->_form->createElement('radio', $name, '', $words, $value);
        }
        $this->_form->addGroup($buttons, $name . 'group', $label, '<div class="w-100"></div>', false);
    }

    public function validation($data, $files): array {
        $errors = parent::validation($data, $files);
        $picture = matchmaker::chosen((int)$data['picture']);
        if ($picture && \local_ignite\hall::small($picture->get_content()) === null) {
            $errors['picture'] = get_string('newmatch_badpicture', 'local_ignite');
        }
        if (!in_array($data['answer'] ?? '', matchmaker::ANSWERS, true)) {
            $errors['answergroup'] = get_string('required');
        } else if ($data['answer'] !== 'picture' && ($data['limit'] < 1 || $data['limit'] > 500)) {
            $errors['limit'] = get_string('newmatch_badlimit', 'local_ignite');
        }
        if (matchmaker::deadline((int)$data['lastday'], (int)$this->_customdata['closes']) <= time()) {
            $errors['lastday'] = get_string('newmatch_badday', 'local_ignite');
        }
        if (($data['size'] ?? '') === 'own') {
            foreach (['first', 'second', 'third', 'entry'] as $place) {
                if ($data[$place] < 0 || $data[$place] > 5000) {
                    $errors[$place] = get_string('newmatch_badamount', 'local_ignite');
                }
            }
        } else if (!isset(matchmaker::SIZES[$data['size'] ?? ''])) {
            $errors['sizegroup'] = get_string('required');
        }
        return $errors;
    }
}