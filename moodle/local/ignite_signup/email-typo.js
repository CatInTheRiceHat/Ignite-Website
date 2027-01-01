// Points out a mistyped email address, such as name@gamil.com, wherever the Hub asks for one: Create Account, Finish Your
// Account, Edit Profile, Forgot Password and Family Referrals. It offers the right one to tap, and the form stays put until it is fixed. details::email_typo() is the same rule on the server.
(function () {
    'use strict';
    var BIG = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com'];
    var ODD = ['gaiml.com', 'gnaisl.com', 'gamiel.com', 'ganil.com', 'gml.com', 'gmal.come'];

    // One letter wrong, missing or extra, or two letters swapped.
    var oneOff = function (a, b) {
        if (Math.abs(a.length - b.length) > 1) { return false; }
        var i = 0;
        while (i < a.length && i < b.length && a[i] === b[i]) { i++; }
        return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) ||
            (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    };

    // null: nothing wrong. Otherwise the address it should be, or '' when that cannot be told.
    var typo = function (email) {
        var parts = email.trim().toLowerCase().split('@');
        if (parts.length !== 2 || !parts[0] || !parts[1]) { return null; } // Not an address yet: the form's own check says so.
        var name = parts[0], at = parts[1], right = '';
        // Real providers one letter away from Gmail or iCloud. Only letters beside the g on a keyboard count as a slip.
        if (BIG.indexOf(at) >= 0 || /^([^hjbvft]?mail|cloud)\.com$/.test(at)) { return null; }
        var number = /^(\d+)\.?gmail\.com$/.exec(at); // A number that slid past the @.
        if (number) {
            name += number[1];
            right = 'gmail.com';
        } else if (ODD.indexOf(at) >= 0) {
            right = 'gmail.com';
        } else {
            right = BIG.filter(function (big) {
                return oneOff(at, big) || (at.indexOf(big) === 0 && /^(\.com|[a-z]+)$/.test(at.slice(big.length)));
            })[0] || (/\.(con|comm|cpm|vom|xom|ocm|cmo)$/.test(at) ? at.replace(/\.[a-z]+$/, '.com') : '');
        }
        if (!right) { return null; }
        return right === 'gmail.com' && !/^[a-z0-9.]{6,30}(\+.*)?$/.test(name) ? '' : name + '@' + right; // Gmail names have 6 to 30 letters.
    };
    window.igniteEmailTypo = typo;

    var start = function () {
        var boxes = ['id_email', 'id_profile_field_parentemail', 'family-email'].map(function (id) { return document.getElementById(id); })
            .filter(function (box) { return box && box.form && box.type !== 'hidden'; });
        if (!boxes.length) { return; }
        var form = boxes[0].form;
        var notes = boxes.map(function (box) {
            var note = document.createElement('div');
            note.className = 'ignite-email-typo';
            note.id = box.id + '_typo';
            // Set here and not in a <style>, which the Family Referrals page does not allow.
            note.style.cssText = 'flex:0 0 100%;width:100%;margin-top:6px;color:#ca3120;font-size:.875rem;text-align:start' +
                (box.id === 'family-email' ? ';margin-top:0;padding:0 1.25rem;font-size:1rem' : '');
            note.setAttribute('role', 'alert');
            note.hidden = true;
            box.parentNode.insertBefore(note, box.id === 'family-email' ? box.nextSibling : null);
            return note;
        });
        var shown = function (box) { return box.getClientRects().length > 0; };
        var check = function (i) {
            var box = boxes[i], note = notes[i], right = shown(box) ? typo(box.value) : null;
            if (note.dataset.said === String(right)) { return right !== null; }
            note.dataset.said = String(right);
            note.textContent = '';
            note.hidden = right === null;
            if (right === null) { return false; }
            var words = document.createElement('span');
            words.textContent = right ? 'That doesn\'t look like a real email address. Did you mean this one?' : 'Please check this email address.';
            note.appendChild(words);
            if (right) {
                var use = document.createElement('button');
                use.type = 'button';
                use.dir = 'ltr';
                use.style.cssText = 'display:block;margin:4px 0 0;padding:6px 0;border:0;background:none;color:#f07b2a;font:inherit;' +
                    'font-size:1rem;font-weight:700;text-decoration:underline;text-align:start;overflow-wrap:anywhere;cursor:pointer';
                use.textContent = right;
                use.addEventListener('click', function () {
                    box.value = right;
                    ['input', 'change'].forEach(function (type) { box.dispatchEvent(new Event(type, {bubbles: true})); });
                    check(i);
                    box.focus();
                });
                note.appendChild(use);
            }
            return true;
        };
        boxes.forEach(function (box, i) {
            // The note waits until the box is left, and then a moment longer: one that appears under a finger moves the
            // button being pressed, and the press is lost. It goes away as soon as the address is right.
            box.addEventListener('change', function () { window.setTimeout(function () { check(i); }, 250); });
            box.addEventListener('input', function () { if (!notes[i].hidden) { check(i); } });
            if (box.value) { check(i); } // One that was saved or sent with a mistake in it.
        });
        window.addEventListener('submit', function (event) {
            if (event.target !== form || (event.submitter && event.submitter.name === 'cancel')) { return; }
            var wrong = boxes.filter(function (box, i) { return check(i); });
            if (!wrong.length) { return; }
            event.preventDefault();
            window.setTimeout(function () {
                if (form.querySelector('.form-control.is-invalid, .form-select.is-invalid')) { return; } // Those are shown by their own check.
                wrong[0].focus({preventScroll: true});
                wrong[0].scrollIntoView({block: 'center'});
            }, 0);
        }, true);
    };
    if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start); } else { start(); }
})();
