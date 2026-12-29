// Puts the pieces from local_ignite\course_pages in their places. Moodle's own parts are only ever moved, never rebuilt, so
// its forms and links work as they always do. Runs inside the page, before it is first drawn.
(function() {
    var data = JSON.parse(document.getElementById('ignite-cp-data').textContent);
    var find = function(selector, within) { return (within || document).querySelector(selector); };
    var before = function(node, place) { if (node && place) { place.parentNode.insertBefore(node, place); } };
    var fold = function(title, nodes, open) {
        var box = document.createElement('details'), head = document.createElement('summary'), body = document.createElement('div');
        box.className = 'ignite-cp__fold';
        box.open = !!open;
        head.textContent = title;
        nodes.forEach(function(node) { body.appendChild(node); });
        box.append(head, body);
        return box;
    };

    // The course page.
    var lead = document.getElementById('ignite-cp-lead');
    if (lead) {
        var content = find('.course-content');
        if (content) { content.insertBefore(lead, content.firstChild); }
        data.now.forEach(function(id) {
            var now = document.getElementById('module-' + id);
            if (now) { now.classList.add('ignite-cp__now'); }
        });
        Object.keys(data.waits).forEach(function(number) {
            var header = find('#section-' + number + ' .course-section-header'), words = document.createElement('span');
            words.className = 'ignite-cp__count';
            words.textContent = data.waits[number];
            if (header) { header.appendChild(words); }
        });
        Object.keys(data.counts).forEach(function(number) {
            var count = data.counts[number], header = find('#section-' + number + ' .course-section-header');
            if (!header) { return; }
            var words = document.createElement('span');
            words.className = 'ignite-cp__count';
            var show = function() { words.textContent = data.count.replace('{done}', count.done).replace('{total}', count.total); };
            show();
            header.appendChild(words);
            // A box a learner ticks on this page counts at once.
            document.addEventListener('core_course:manualcompletiontoggled', function(event) {
                if (event.detail && count.ids.indexOf(Number(event.detail.cmid)) !== -1) {
                    count.done = Math.max(0, Math.min(count.total, count.done + (event.detail.completed ? 1 : -1)));
                    show();
                }
            });
        });
        return;
    }

    // An activity.
    before(document.getElementById('ignite-cp-top'), document.getElementById('page-header'));
    var about = find('#region-main .activity-header'), main = find('#region-main [role="main"]');
    if (data.form) {
        if (about && about.textContent.trim()) {
            var again = fold(data.text.again, []);
            before(again, about);
            again.lastChild.appendChild(about);
        }
        var write = document.getElementById('id_onlinetext_editor_label'), files = document.getElementById('id_files_filemanager_label');
        if (write) {
            write.textContent = data.text.write;
            var hint = document.createElement('p');
            hint.className = 'ignite-cp__hint';
            hint.textContent = data.text.hint;
            before(hint, find('#fitem_id_onlinetext_editor .felement > *'));
        }
        if (files) { files.textContent = write ? data.text.orfiles : data.text.files; }
        return;
    }
    var hand = document.getElementById('ignite-cp-hand'), status = find('.submissionstatustable', main);
    if (hand && data.hand === 'staff') {
        // Moodle's Grade button opens the work that has waited longest.
        var bar = find('.tertiary-navigation', main), grade = bar && find('a.btn-primary', bar), summary = find('.gradingsummary', main);
        before(hand, about || main);
        if (grade) {
            if (data.grade) { grade.href = data.grade; } else { grade.textContent = data.text.look; }
            hand.appendChild(grade);
            if (!bar.textContent.trim()) { bar.remove(); }
        }
        var last = hand;
        if (about && about.textContent.trim()) {
            last = fold(data.text.see, []);
            before(last, about);
            last.lastChild.appendChild(about);
        }
        if (summary) {
            var heading = find('h3', summary);
            if (heading) { heading.remove(); }
            last.after(fold(data.text.summary, [summary]));
        }
        return;
    }
    if (!hand || !status) {
        if (hand) { hand.remove(); }
        return;
    }
    // Where the work stands comes first, with Moodle's own buttons in it.
    before(hand, about || main);
    var buttons = status.previousElementSibling;
    if (buttons && find('.singlebutton, a.btn', buttons)) {
        buttons.className = 'ignite-cp__buttons';
        hand.appendChild(buttons);
    } else {
        buttons = null;
    }
    var feedback = find('.feedback', main);
    if (feedback) {
        feedback.classList.add('ignite-cp__feedback');
        var heading = find('h3', feedback);
        if (heading) { heading.textContent = data.text.feedback; }
        // Most assignments have no rubric, so the words about one are only for the pages that show it.
        if (heading && data.about && feedback.textContent.indexOf(data.about.by) !== -1) {
            var rubric = find('.gradingform_guide, .gradingform_rubric', status);
            var how = fold(data.about.title, [rubric ? data.about.rubric : data.about.task].concat(data.about.more).map(function(words) {
                var line = document.createElement('p');
                line.textContent = words;
                return line;
            }));
            how.className = 'ignite-cp__about';
            heading.after(how);
        }
        before(feedback, about || main);
    }
    var started = data.hand !== 'none';
    if (started && about) {
        var folded = fold(data.text.again, []);
        before(folded, about);
        folded.lastChild.appendChild(about);
    }
    // How it is graded, and what was handed in, wait under their own names.
    var guide = find('.gradingform_guide, .gradingform_rubric', status), graded = [];
    if (guide) {
        var words = guide.previousElementSibling, title = words && words.previousElementSibling;
        if (words && /description/.test(words.className)) { graded.push(words); } else { title = words; }
        if (title && /^H[2-6]$/.test(title.tagName) && title !== status.firstElementChild) { title.remove(); }
        graded.push(guide);
        before(fold(data.text.graded, graded), status);
    }
    if (started) {
        var name = status.firstElementChild;
        if (name && /^H[2-6]$/.test(name.tagName)) { name.remove(); }
        before(fold(data.text.yours, [status]), graded.length ? main.querySelector('.ignite-cp__fold') : main.firstChild);
    } else {
        status.hidden = true;
    }
    // At the end of the instructions the way on is to hand it in.
    var nav = document.getElementById('ignite-cp-nav'), button = buttons && find('.singlebutton form', buttons);
    if (nav && button && (data.hand === 'none' || data.hand === 'draft')) {
        var copy = button.cloneNode(true);
        copy.querySelectorAll('[id]').forEach(function(node) { node.removeAttribute('id'); });
        nav.replaceChild(copy, nav.lastElementChild);
    }
})();