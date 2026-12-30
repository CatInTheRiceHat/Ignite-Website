// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// A pop-up on Home: a note from staff, or an announcement. Closing it, with a button or the Escape key, or following its link, puts it away for good.
(function () {
    'use strict';
    var note = document.querySelector('dialog.iw-pop');
    if (!note || !note.showModal) { return; }
    function save() {
        fetch(note.dataset.service + '?sesskey=' + encodeURIComponent(note.dataset.sesskey) + '&info=core_user_set_user_preferences', {
            method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify([{ index: 0, methodname: 'core_user_set_user_preferences',
                args: { preferences: [{ name: note.dataset.name, value: note.dataset.value }] } }])
        }).catch(function () { /* It shows again next time, which is the safe way to be wrong. */ });
    }
    note.addEventListener('close', save);
    note.addEventListener('click', function (event) { if (event.target.closest('a')) { save(); } });
    note.showModal();
    note.focus();
})();
