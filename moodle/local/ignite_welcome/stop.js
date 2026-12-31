// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// A pop-up on Home: a note from staff, or an announcement. Closing it, with a button or the Escape key, or following its link, puts it away for good.
// The announcement of the translated courses then lights up the language menu, for anyone who could not read it.
(function () {
    'use strict';
    var note = document.querySelector('dialog.iw-pop');
    if (!note || !note.showModal) { return; }
    var keys = false;
    note.addEventListener('keydown', function () { keys = true; });
    note.addEventListener('pointerdown', function () { keys = false; });
    function save() {
        fetch(note.dataset.service + '?sesskey=' + encodeURIComponent(note.dataset.sesskey) + '&info=core_user_set_user_preferences', {
            method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify([{ index: 0, methodname: 'core_user_set_user_preferences',
                args: { preferences: [{ name: note.dataset.name, value: note.dataset.value }] } }])
        }).catch(function () { /* It shows again next time, which is the safe way to be wrong. */ });
    }
    note.addEventListener('close', save);
    if (note.id === 'ignite-languages') { note.addEventListener('close', light); }
    // The screen stays dark, and a soft light glides from the middle to the globe in the top bar. It stays there until the next tap, as in the tour.
    function light() {
        var globe = document.querySelector('.ignite-language--bar');
        if (!globe || !globe.getClientRects().length) { return; }
        var dim = document.createElement('div'), start = performance.now(), length = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 750;
        dim.className = 'iw-globe';
        dim.innerHTML = '<svg class="iw-dim" aria-hidden="true"><defs><filter id="iw-dim-soft" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="6"/></filter>'
            + '<mask id="iw-dim-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" fill="#fff"/>'
            + '<rect class="iw-hole" filter="url(#iw-dim-soft)"/></mask></defs><rect width="100%" height="100%" fill="#0c1225" fill-opacity=".84" mask="url(#iw-dim-mask)"/></svg>';
        var hole = dim.querySelector('.iw-hole'), soft = dim.querySelector('filter');
        function set(node, x, y, width, height) {
            [['x', x], ['y', y], ['width', width], ['height', height]].forEach(function (pair) { node.setAttribute(pair[0], pair[1]); });
        }
        function paint() {
            // Worked out each time, so that the light stays on the globe when the page moves or the phone is turned.
            var box = globe.getBoundingClientRect(), done = length ? Math.min(1, (performance.now() - start) / length) : 1;
            var part = done < .5 ? 4 * done * done * done : 1 - Math.pow(2 - 2 * done, 3) / 2;
            var mix = function (from, to) { return from + (to - from) * part; };
            var x = mix(innerWidth / 2, box.left - 12), y = mix(innerHeight / 2, box.top - 3), width = (box.width + 24) * part, height = (box.height + 6) * part;
            set(hole, x, y, width, height);
            hole.setAttribute('rx', height / 2);
            set(soft, x - 30, y - 30, width + 60, height + 60);
            if (done < 1) { requestAnimationFrame(paint); }
        }
        function end(event) {
            // A tap beside the globe only puts the light out. It does not press what lies under the dark.
            if (event.type === 'click' && !globe.contains(event.target)) { event.preventDefault(); event.stopPropagation(); }
            if (event.type === 'keydown' && event.key !== 'Escape') { return; }
            dim.remove();
            document.removeEventListener('click', end, true);
            document.removeEventListener('keydown', end, true);
            globe.removeEventListener('change', end);
            removeEventListener('scroll', paint, true);
            removeEventListener('resize', paint);
        }
        document.body.appendChild(dim);
        paint();
        document.addEventListener('click', end, true);
        document.addEventListener('keydown', end, true);
        globe.addEventListener('change', end);
        addEventListener('scroll', paint, true);
        addEventListener('resize', paint);
        // Someone using the keyboard lands on the menu, ready to use.
        if (keys) { globe.querySelector('select').focus({ preventScroll: true }); }
    }
    note.addEventListener('click', function (event) { if (event.target.closest('a')) { save(); } });
    note.showModal();
    note.focus();
})();
