<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * All the agreements on one page.
 *
 * Moodle first walks a person through every agreement on a page of its own, then asks for the check marks on one more
 * page. People go straight to that last page, and its script makes it short enough for a phone: one box for the
 * agreements, one for the parent or guardian's permission, and a link to each full text. Both boxes have to be checked,
 * and Moodle still records an answer for each agreement.
 */
final class agreements {
    /** Moodle's page with the check boxes. */
    public const SCRIPT = '/admin/tool/policy/index.php';

    private const PAGETYPE = 'admin-tool-policy-index';

    /** On the page until something has been sent, so that the "you need to acknowledge" warning can wait (styles.css). */
    public const FRESH = 'ignite-agreements-fresh';

    /** Hook: the start of every page. Counts the agreements as shown, which is all Moodle waits for before the check boxes. */
    public static function one_page(\core\hook\after_config $hook): void {
        global $CFG, $PAGE, $SCRIPT;
        if (($SCRIPT ?? '') !== self::SCRIPT || ($CFG->sitepolicyhandler ?? '') !== 'tool_policy') {
            return;
        }
        // An agreement set to be accepted on its own page is still shown on its own page.
        $versions = \tool_policy\api::get_current_versions_ids(\tool_policy\policy_version::AUDIENCE_LOGGEDIN);
        $cache = \cache::make('core', 'presignup');
        $cache->set('tool_policy_viewedpolicies', array_map('intval', array_values($versions)));
        // A visitor is only ever here on the way to Create Account. Moodle forgets that at the first accepted press, so a
        // second tap on the button led to the login page.
        if (!isloggedin() || isguestuser()) {
            $cache->set('tool_policy_issignup', 1);
        }
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
            $PAGE->add_body_class(self::FRESH);
        }
    }

    /**
     * Hook: the end of a page. Next with a box left unchecked goes to that box and says so. Moodle reloads the page at
     * the top instead, and many people pressed Next again or left.
     */
    public static function missed_boxes(\core\hook\output\before_footer_html_generation $hook): void {
        global $PAGE;
        if ($PAGE->pagetype === self::PAGETYPE) {
            $hook->add_html(self::missed_script());
        }
    }

    /**
     * Makes four boxes into two, puts a note under each unchecked box and brings the first one into view.
     *
     * Moodle's own boxes stay in the form, out of sight, and follow the new one, so each agreement is still sent and
     * recorded by itself. A page that is not as expected here is left as Moodle drew it: an agreement that may be
     * declined, no parent or guardian agreement, all of them accepted already, or staff answering for someone else.
     */
    public static function missed_script(): string {
        return \html_writer::tag('script', '(function () {
                var form = document.getElementById("agreedocsform");
                if (!form) { return; }
                form.setAttribute("data-ignite-ready", "1"); // Shown from here on (styles.css).
                var make = function (tag, name, parts) {
                    var item = document.createElement(tag);
                    if (name) { item.className = name; }
                    item.append.apply(item, parts || []);
                    return item;
                };
                var shorten = function () {
                    var docs = Array.prototype.map.call(form.querySelectorAll(".agreedoc-policy"), function (doc) {
                        return {name: doc.querySelector("h3"), box: doc.querySelector(".agreedoc-checkbox input[type=checkbox]"),
                            link: doc.querySelector("a[data-action=view]"), summary: doc.querySelector(".agreedoc-summary")};
                    });
                    var next = form.querySelector("input[name=submit]");
                    var isParent = function (doc) { return /parent|guardian/i.test(doc.name.textContent); };
                    if (!next || /[?&](behalfid|userid)=/.test(location.search) ||
                            !docs.every(function (doc) { return doc.name && doc.box && doc.link && doc.summary; })) { return; }
                    var parent = docs.filter(isParent), rest = docs.filter(function (doc) { return !isParent(doc); });
                    if (parent.length !== 1 || rest.length < 2 || docs.every(function (doc) { return doc.box.defaultChecked; })) { return; }
                    var all = make("input");
                    all.type = "checkbox";
                    all.id = "ignite-agree-all";
                    all.autocomplete = "off";
                    // Again once the page is up: after the Back button the browser fills in Moodle\'s own boxes, but not this one.
                    var match = function () { all.checked = rest.every(function (doc) { return doc.box.checked; }); };
                    match();
                    window.addEventListener("pageshow", match);
                    var follow = function () { rest.forEach(function (doc) { doc.box.checked = all.checked; }); };
                    all.addEventListener("change", follow);
                    form.addEventListener("submit", follow);
                    var part = function (box, words, list) {
                        return make("div", "agreedoc-policy ignite-agree", [
                            make("div", "agreedoc-checkbox", [make("label", "", [box, make("span", "", [words])])]),
                            make("ul", "", list.map(function (doc) { return make("li", "", [doc.link]); }))]);
                    };
                    var old = make("div", "", Array.prototype.slice.call(form.childNodes));
                    old.hidden = true;
                    // Before the form, so that the language box, which is put right above the form, comes under the title.
                    form.before(make("h2", "ignite-agree-title", [' . json_encode(get_string('agreements_title', 'local_ignite_signup')) . ']));
                    form.append(old, part(all, ' . json_encode(get_string('agreements_all', 'local_ignite_signup')) . ', rest),
                        part(parent[0].box, parent[0].summary.textContent.trim(), parent), next);
                    form.classList.add("ignite-agree-short");
                };
                shorten();
                var boxes = Array.prototype.slice.call(form.querySelectorAll(".agreedoc-checkbox input[type=checkbox]"))
                    .filter(function (box) { return !box.closest("[hidden]"); });
                var mark = function (box) {
                    var row = box.closest(".agreedoc-checkbox"), note = row.querySelector(".ignite-agreements-missed");
                    if (box.checked && note) { note.remove(); box.removeAttribute("aria-describedby"); }
                    if (box.checked || note) { return; }
                    note = document.createElement("div");
                    note.className = "ignite-agreements-missed text-danger";
                    note.id = "ignite-missed-" + (box.name || box.id);
                    note.textContent = ' . json_encode(get_string('agreements_missed', 'local_ignite_signup')) . ';
                    row.append(note);
                    box.setAttribute("aria-describedby", note.id);
                };
                form.addEventListener("submit", function (event) {
                    var missed = boxes.filter(function (box) { return !box.checked; });
                    if (!missed.length) { return; }
                    event.preventDefault();
                    missed.forEach(mark);
                    missed[0].focus({preventScroll: true});
                    missed[0].closest(".agreedoc-policy").scrollIntoView({block: "center"});
                });
                boxes.forEach(function (box) {
                    box.addEventListener("change", function () { if (box.checked) { mark(box); } });
                    // The red mark stays on the line of the last word.
                    var icon = box.parentNode.querySelector(".icon"), words = icon && icon.previousSibling;
                    if (!words || words.nodeType !== 3) { return; }
                    var text = words.data.trimEnd(), cut = text.lastIndexOf(" ") + 1, end = document.createElement("span");
                    end.className = "text-nowrap";
                    words.data = text.slice(0, cut);
                    end.append(text.slice(cut) + " ", icon);
                    words.after(end);
                });
            })();');
    }
}
