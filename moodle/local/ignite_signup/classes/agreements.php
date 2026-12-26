<?php
// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
namespace local_ignite_signup;

defined('MOODLE_INTERNAL') || die();

/**
 * All the agreements on one page.
 *
 * Moodle first walks a person through every agreement on a page of its own, then asks for the check marks on one more
 * page. That last page already has each agreement's short version, a link to its full text and its check box, so
 * people go straight there. Every box still has to be checked, and Moodle records the answers as before.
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

    /** Puts a note under each unchecked box and brings the first one into view. */
    public static function missed_script(): string {
        return \html_writer::tag('script', '(function () {
                var form = document.getElementById("agreedocsform");
                if (!form) { return; }
                var boxes = Array.prototype.slice.call(form.querySelectorAll(".agreedoc-checkbox input[type=checkbox]"));
                var mark = function (box) {
                    var row = box.closest(".agreedoc-checkbox"), note = row.querySelector(".ignite-agreements-missed");
                    if (box.checked && note) { note.remove(); box.removeAttribute("aria-describedby"); }
                    if (box.checked || note) { return; }
                    note = document.createElement("div");
                    note.className = "ignite-agreements-missed text-danger";
                    note.id = "ignite-missed-" + box.name;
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
