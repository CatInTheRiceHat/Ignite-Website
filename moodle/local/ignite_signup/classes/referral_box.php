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
     * @param bool $moved script() takes the box out of the form, where Moodle's own check in the browser fails. It checks it instead.
     */
    public static function add($mform, string $before = '', bool $moved = false): void {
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
        $mform->addRule(referral_signup::BOX, get_string('code_wrong', 'local_ignite_signup'), 'regex', '/^[\s-]*([0-9][\s-]*){6}$/',
            $moved ? 'server' : 'client');
    }

    /**
     * The sign-up page shows the box above the Google and Microsoft buttons, so that it is there for everyone. Those buttons
     * leave the page without sending the form: the code is checked and kept first. If that fails, the sign-up goes on.
     */
    public static function script(): string {
        if (!self::on()) {
            return '';
        }
        $told = JSON_HEX_TAG | JSON_HEX_AMP;
        return \html_writer::tag('script', '(function () {
            var providers = document.getElementById("ignite-signup-providers");
            var box = document.getElementById("id_' . referral_signup::BOX . '"), row = document.getElementById("fitem_id_' . referral_signup::BOX . '");
            var note = document.getElementById("id_error_' . referral_signup::BOX . '");
            if (!providers || !box || !row || !box.form || !box.form.id) { return; }
            box.setAttribute("form", box.form.id); // It is still sent with the form below.
            row.classList.add("ignite-code-first");
            providers.before(row);
            var say = function (wrong) {
                box.classList.toggle("is-invalid", wrong);
                if (wrong) { box.setAttribute("aria-invalid", "true"); } else { box.removeAttribute("aria-invalid"); }
                if (note) { note.textContent = wrong ? ' . json_encode(get_string('code_wrong', 'local_ignite_signup'), $told) . ' : ""; note.style.display = wrong ? "block" : ""; }
            };
            var odd = function () { return box.value.trim() !== "" && !/^[\s-]*([0-9][\s-]*){6}$/.test(box.value); };
            box.addEventListener("input", function () { say(false); });
            box.addEventListener("change", function () { say(odd()); });
            box.form.addEventListener("submit", function (event) {
                if (!odd() || (event.submitter && event.submitter.name === "cancel")) { return; }
                event.preventDefault();
                say(true);
                box.focus();
            }, true);
            var busy = false;
            providers.addEventListener("click", function (event) {
                var link = event.target.closest("a");
                if (!link || !box.value.trim()) { return; }
                event.preventDefault();
                if (busy) { return; }
                busy = true;
                var go = function () { window.location.assign(link.href); };
                var stop = new AbortController(), timer = window.setTimeout(function () { stop.abort(); }, 5000);
                fetch(' . json_encode((new \moodle_url('/local/ignite/code.php'))->out(false), $told) . ', {method: "POST", credentials: "same-origin",
                    signal: stop.signal, body: new URLSearchParams({code: box.value})}).then(function (answer) { return answer.json(); }).then(function (answer) {
                    if (answer.good !== false) { go(); return; }
                    say(true);
                    box.focus();
                }).catch(go).finally(function () { window.clearTimeout(timer); busy = false; });
            });
        })();');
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
