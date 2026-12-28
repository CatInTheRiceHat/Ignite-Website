<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.

/**
 * "Finish Your Account": an account made on the sign-up page before it asked for Grade, School and the
 * rest answers those questions here, once, and then goes on to the page it was heading for. So does an
 * account made by signing in with Google, which never saw the sign-up page.
 */
define('LOCAL_IGNITE_SIGNUP_DETAILS', true); // Tells the plugin's own check not to send this page to itself.

require_once(__DIR__ . '/../../config.php');
require_once($CFG->dirroot . '/login/lib.php');
require_once($CFG->dirroot . '/user/profile/lib.php');

use local_ignite_signup\details;

$url = new moodle_url(details::PAGE);
$PAGE->set_url($url);
$PAGE->set_context(context_system::instance());
details::admit(); // Not require_login(), which sends an account with unanswered questions to Moodle's long profile form.

if (!details::owes($USER)) {
    // Nothing to answer: staff, an account that has answered already, or the switch is off.
    \local_ignite_signup\finish::answered_again();
    redirect(core_login_get_return_url());
}

$title = get_string('details_title', 'local_ignite_signup');
$PAGE->set_pagelayout('login');
$PAGE->set_title($title);
$PAGE->set_heading($SITE->fullname);
$PAGE->requires->css(new moodle_url('/local/ignite_signup/details.css', ['v' => filemtime(__DIR__ . '/details.css')]));

$again = details::repick($USER);
$fields = details::fields((int)$USER->id);
$form = new \local_ignite_signup\form\details_form($url, ['fields' => $fields, 'userid' => (int)$USER->id,
    'email' => (string)$USER->email, 'country' => details::needs_country($USER)]);
if ($data = $form->get_data()) {
    details::save($USER, $fields, $data);
    \local_ignite_signup\finish::answered($USER, $again);
    redirect(core_login_get_return_url());
}
$answers = (object)['id' => (int)$USER->id];
foreach ($fields as $field) {
    $field->edit_load_user_data($answers);
}
$form->set_data($answers);

echo $OUTPUT->header();
echo html_writer::start_div('ignite-details');
echo $OUTPUT->heading($title, 1, 'ignite-details-title');
echo html_writer::tag('p', get_string($again ? 'details_intro_again' :
    ($USER->auth === details::PROVIDER_AUTH ? 'details_intro_new' : 'details_intro'), 'local_ignite_signup'), ['class' => 'ignite-details-intro']);
echo html_writer::tag('p', get_string('details_required', 'local_ignite_signup'), ['class' => 'ignite-details-required']);
$form->display();
echo html_writer::div(html_writer::link(new moodle_url('/login/logout.php', ['sesskey' => sesskey()]), get_string('logout')),
    'ignite-details-logout');
echo html_writer::end_div();
// The parent or guardian boxes stay out of sight until a grade that needs them is chosen. A college student or
// an adult never sees them, as on the sign-up page.
// The Yes and No buttons are checked with the other boxes when the button is pressed. Moodle's own check in the browser
// cannot find a pair of buttons, so a missed one would only be told after everything else was right.
// A missed box loses its red note as soon as something is typed. Moodle waits until the person leaves the box, which
// moved the button just as they pressed it, so the press was lost.
echo html_writer::script('(function () {
    var form = document.querySelector(".ignite-details form");
    var pair = document.getElementById("fgroup_id_ignitemedia");
    var note = document.getElementById("fgroup_id_error_ignitemedia");
    if (pair && note) {
        form.addEventListener("submit", function (event) {
            if (pair.querySelector("input:checked")) { return; }
            event.preventDefault();
            note.textContent = ' . json_encode(get_string('required')) . ';
            note.style.display = "block";
        });
        pair.addEventListener("change", function () { note.textContent = ""; note.style.display = ""; });
    }
    form.addEventListener("input", function (event) {
        if (event.target.classList.contains("is-invalid")) { event.target.dispatchEvent(new Event("change", {bubbles: true})); }
    });
    var grade = document.getElementById("id_profile_field_grade");
    if (!grade) { return; }
    var row = function (name) { return document.getElementById("fitem_id_profile_field_" + name); };
    var rows = ' . json_encode(details::PARENT_ALL) . '.map(row).concat([document.getElementById("ignite-details-parent")]).filter(Boolean);
    var needed = ' . json_encode(details::PARENT_NEEDED) . '.filter(row);
    var update = function () {
        var chosen = grade.value.trim();
        var away = !chosen || /^(college|master|phd|adult)/i.test(chosen);
        rows.forEach(function (item) { item.hidden = away; item.classList.toggle("d-none", away); });
        needed.forEach(function (name) {
            var box = document.getElementById("id_profile_field_" + name);
            if (box) { box.setAttribute("aria-required", away ? "false" : "true"); }
        });
    };
    grade.addEventListener("change", update);
    update();
})();');
echo $OUTPUT->footer();