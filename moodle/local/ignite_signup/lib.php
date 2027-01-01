<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
defined('MOODLE_INTERNAL') || die();

/** Moodle calls this once the public sign-up form is valid, before it creates the account. */
function local_ignite_signup_post_signup_requests($data): void {
    \local_ignite_signup\instant::handle($data);
    // Still here, so Moodle makes the account. A repeat sign-up may belong to a staff-made one instead.
    \local_ignite_signup\signup_merge::handle($data);
    \local_ignite_signup\finish::sent($data);
}

/** Moodle calls this when the public sign-up form is sent in. The page's own script says the same before that. */
function local_ignite_signup_validate_extend_signup_form($data): array {
    $data = (array)$data;
    $answer = static fn(string $name): string => is_string($data[$name] ?? null) ? $data[$name] : '';
    $errors = \local_ignite_signup\details::same_email($answer('profile_field_grade'), $answer('email'), $answer('profile_field_parentemail'))
        ? ['profile_field_parentemail' => get_string('details_parentemail_same', 'local_ignite_signup')] : [];
    foreach (['email', 'profile_field_parentemail'] as $name) {
        if (\local_ignite_signup\details::email_typo($answer($name)) !== null) {
            $errors[$name] = get_string('details_parentemail_invalid', 'local_ignite_signup');
        }
    }
    return $errors + \local_ignite_signup\referral_box::errors($data);
}

/**
 * Moodle calls this while it builds the public sign-up form, once its own boxes are on it.
 *
 * Country must be chosen: Moodle's own sign-up form lets it stay on "Select a country".
 *
 * A required drop-down profile field, such as Grade, is meant to start on "Choose...", so that
 * nobody is recorded with the first answer in the list just by leaving the box alone. On the
 * sign-up form Moodle loses that choice: profile_get_signup_fields() asks every field for its
 * settings before the field is drawn, and a menu field answers by taking "Choose..." out of its own
 * list. The box then opens on the first answer and "required" never complains. This puts the
 * choice back.
 *
 * The box for a referral code comes after the profile questions, or above the buttons below where there are any.
 *
 * The buttons for signing up with an outside account such as Google go on it too, once one is set up.
 *
 * The script that points out a mistyped email address comes along as well.
 *
 * None of this follows the switch for the confirmation email.
 *
 * @param MoodleQuickForm $mform the sign-up form
 */
function local_ignite_signup_extend_signup_form($mform): void {
    global $PAGE;
    $PAGE->requires->js(new moodle_url('/local/ignite_signup/email-typo.js', ['v' => filemtime(__DIR__ . '/email-typo.js')]));
    if ($mform->elementExists('country') && !$mform->isElementRequired('country')) {
        $mform->addRule('country', get_string('selectacountry'), 'required', null, 'client');
    }
    foreach ($mform->_elements as $element) {
        $name = (string)$element->getName();
        if ($element->getType() !== 'select' || !str_starts_with($name, 'profile_field_') ||
                !$mform->isElementRequired($name)) {
            continue;
        }
        foreach ($element->_options as $option) {
            if ((string)($option['attr']['value'] ?? '') === '') {
                // Moodle kept the choice after all, or the field has an empty answer of its own.
                continue 2;
            }
        }
        array_unshift($element->_options, ['text' => get_string('choose') . '...', 'attr' => ['value' => '']]);
    }
    $buttons = class_exists(\local_ignite_signup\provider_login::class) ? \local_ignite_signup\provider_login::buttons() : '';
    \local_ignite_signup\referral_box::add($mform, 'recaptcha_element', $buttons !== '');
    if ($buttons !== '') {
        $mform->addElement('html', $buttons . \local_ignite_signup\referral_box::script());
    }
}

/**
 * Moodle calls this on every page that needs a sign-in, once the person is let in. Before launch a student is signed
 * back out, also one who was already signed in. After that an account made on
 * the sign-up page before it asked for Grade, School and the rest is sent to answer them first.
 */
function local_ignite_signup_after_require_login($courseorid, $autologinguest, $cm, $setwantsurltome, $preventredirect): void {
    if (!class_exists(\local_ignite_signup\details::class) || !class_exists(\local_ignite_signup\gate::class)) {
        return; // Half-installed: nobody is sent anywhere.
    }
    \local_ignite_signup\gate::enforce((bool)$preventredirect);
    \local_ignite_signup\details::enforce((bool)$preventredirect, (bool)$setwantsurltome);
}

/** Moodle calls this before every web service function, which is how the Moodle app uses the site. */
function local_ignite_signup_override_webservice_execution($function, $params) {
    \local_ignite_signup\gate::refuse_service((string)($function->name ?? ''));
    \local_ignite_signup\home_first::refuse_service((string)($function->name ?? ''));
    return false; // Nothing is overridden: Moodle goes on to run the real function.
}
