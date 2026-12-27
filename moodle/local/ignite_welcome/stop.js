// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
// The pop-up with a note from staff. Closing it, with the button or the Escape key, clears the note for good.
(function () {
    'use strict';
    var note = document.getElementById('ignite-stop');
    if (!note || !note.showModal) { return; }
    note.addEventListener('close', function () {
        fetch(note.dataset.service + '?sesskey=' + encodeURIComponent(note.dataset.sesskey) + '&info=core_user_set_user_preferences', {
            method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify([{ index: 0, methodname: 'core_user_set_user_preferences',
                args: { preferences: [{ name: note.dataset.name, value: '' }] } }])
        }).catch(function () { /* It shows again next time, which is the safe way to be wrong. */ });
    });
    note.showModal();
    note.focus();
})();
