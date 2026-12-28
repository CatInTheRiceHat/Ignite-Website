/* Course catalog: facts, filters and one-click enrol on Moodle's own course boxes.
   Dashboard and My courses: the same facts on the cards of Moodle's Course overview. */
(function () {
    'use strict';
    var node = document.getElementById('ignite-catalog-data');
    if (!node) { return; }
    var data = JSON.parse(node.textContent);

    function el(tag, className, text) {
        var made = document.createElement(tag);
        if (className) { made.className = className; }
        if (text !== undefined) { made.textContent = text; }
        return made;
    }

    /** A course's audience, weeks and topic as chips, or nothing when it has none of them. */
    function chipsFor(facts) {
        var chips = el('ul', 'ignite-cat__chips');
        if (facts.audience) { chips.appendChild(el('li', 'ignite-cat__chip', facts.audience)); }
        if (facts.weeks) { chips.appendChild(el('li', 'ignite-cat__chip', data.text.weeks.replace('{$a}', facts.weeks))); }
        if (facts.topic) { chips.appendChild(el('li', 'ignite-cat__chip ignite-cat__chip--topic', facts.topic)); }
        return chips.children.length ? chips : null;
    }

    // The Course overview draws its cards after the page loads, and again on every search, filter and page change.
    if (data.cards) {
        var dress = function () {
            Array.prototype.forEach.call(document.querySelectorAll('.block_myoverview [data-course-id]'), function (card) {
                // The category line gives way to the course's own facts. Its screen-reader label goes with it.
                var category = card.querySelector('.categoryname');
                var label = category && category.previousElementSibling;
                if (label && /sr-only|visually-hidden/.test(label.className)) { label.hidden = true; }
                var facts = data.cards[card.getAttribute('data-course-id')];
                var info = card.querySelector('.course-info-container');
                if (!facts || !info || card.querySelector('.ignite-cat__more')) { return; }
                var more = el('div', 'ignite-cat__more');
                // The summary layout already prints the summary.
                if (facts.summary && !card.querySelector('.summary')) { more.appendChild(el('p', 'ignite-cat__summary', facts.summary)); }
                if (facts.teachers.length) {
                    var teachers = el('p', 'ignite-cat__teachers');
                    facts.teachers.forEach(function (teacher, index) {
                        // A name is plain text: it does not open the person's profile.
                        teachers.appendChild(document.createTextNode((index ? ', ' : '') + teacher.name));
                    });
                    more.appendChild(teachers);
                }
                var chips = chipsFor(facts);
                if (chips) { more.appendChild(chips); }
                var course = card.querySelector('a.coursename');
                if (course) {
                    var go = el('a', 'ignite-cat__action', data.text['continue']);
                    go.href = course.href;
                    more.appendChild(go);
                }
                info.appendChild(more);
            });
        };
        dress();
        Array.prototype.forEach.call(document.querySelectorAll('.block_myoverview'), function (block) {
            new MutationObserver(dress).observe(block, {childList: true, subtree: true});
        });
        return;
    }

    // Moodle titles this page with the site name; the catalog is simply "Courses".
    var heading = document.querySelector('.page-header-headings h1');
    if (heading && data.text.title) { heading.textContent = data.text.title; }
    var boxes = Array.prototype.slice.call(document.querySelectorAll('.coursebox[data-courseid]'));
    // Moodle also lists hidden courses, which have no facts, for staff. Here they see the same list as students. A search still finds them.
    if (document.body.id !== 'page-course-search') {
        boxes = boxes.filter(function (box) {
            var known = !!data.facts[box.getAttribute('data-courseid')];
            if (!known) { box.parentNode.removeChild(box); }
            return known;
        });
    }
    if (!boxes.length) { return; }
    var state = {audience: '', topic: ''};

    boxes.forEach(function (box) {
        // Moodle links each course developer's name to their profile. Here the name is plain text.
        Array.prototype.forEach.call(box.querySelectorAll('.teachers a'), function (link) {
            link.parentNode.replaceChild(document.createTextNode(link.textContent), link);
        });
        var facts = data.facts[box.getAttribute('data-courseid')];
        if (!facts || box.querySelector('.ignite-cat__foot')) { return; }
        var foot = el('div', 'ignite-cat__foot');
        var chips = chipsFor(facts);
        if (chips) { foot.appendChild(chips); }
        var link = box.querySelector('.coursename a');
        var courseurl = link ? link.href : '#';
        var action;
        if (facts.action === 'enrol') {
            action = el('form');
            action.method = 'post';
            action.action = data.enrolurl;
            [['id', box.getAttribute('data-courseid')], ['sesskey', data.sesskey]].forEach(function (pair) {
                var input = el('input');
                input.type = 'hidden'; input.name = pair[0]; input.value = pair[1];
                action.appendChild(input);
            });
            var button = el('button', 'ignite-cat__action', data.text.enrol);
            button.type = 'submit';
            action.appendChild(button);
        } else if (facts.action === 'closed') {
            // Not taking new people: the enrol button is there, greyed out, and cannot be pressed.
            action = el('button', 'ignite-cat__action', data.text.enrol);
            action.type = 'button';
            action.disabled = true;
        } else {
            action = el('a', 'ignite-cat__action' + (facts.action === 'view' ? ' ignite-cat__action--quiet' : ''),
                data.text[facts.action]);
            action.href = courseurl;
        }
        foot.appendChild(action);
        box.appendChild(foot);
    });

    var holder = boxes[0].parentNode;
    // Courses that take new people come first. The rest follow under the day they open, soonest first, then under Coming Soon.
    var groups = [], end = boxes[boxes.length - 1].nextSibling;
    boxes.forEach(function (box) {
        var facts = data.facts[box.getAttribute('data-courseid')] || {}, name = facts.group || '';
        var found = groups.filter(function (item) { return item.name === name; })[0];
        if (!found) {
            found = {name: name, rank: name ? facts.opens || Infinity : 0, boxes: [],
                title: name ? el('h2', 'ignite-cat__group-title', name) : null};
            groups.push(found);
        }
        found.boxes.push(box);
    });
    groups.sort(function (a, b) { return a.rank === b.rank ? 0 : a.rank - b.rank; });
    groups.forEach(function (item) {
        (item.title ? [item.title] : []).concat(item.boxes).forEach(function (node) { holder.insertBefore(node, end); });
    });
    var bar = el('div', 'ignite-cat__filters');
    var count = el('p', 'ignite-cat__count');
    count.setAttribute('aria-live', 'polite');
    var none = el('p', 'ignite-cat__none', data.text.none);
    none.hidden = true;

    function group(label, key, values) {
        // Only what the courses on this page have. A row with nothing to choose between is not drawn.
        values = values.filter(function (value) {
            return boxes.some(function (box) { return (data.facts[box.getAttribute('data-courseid')] || {})[key] === value; });
        });
        if (values.length < 2) { return; }
        var set = el('fieldset', 'ignite-cat__group');
        set.setAttribute('aria-label', label);
        [''].concat(values).forEach(function (value) {
            var pill = el('button', 'ignite-cat__pill', value || data.text.all);
            pill.type = 'button';
            pill.setAttribute('aria-pressed', value === state[key] ? 'true' : 'false');
            pill.addEventListener('click', function () {
                state[key] = value;
                Array.prototype.forEach.call(set.querySelectorAll('.ignite-cat__pill'), function (other) {
                    other.setAttribute('aria-pressed', other === pill ? 'true' : 'false');
                });
                apply();
            });
            set.appendChild(pill);
        });
        bar.appendChild(set);
    }

    function apply() {
        var shown = 0;
        boxes.forEach(function (box) {
            var facts = data.facts[box.getAttribute('data-courseid')] || {};
            var match = (!state.audience || facts.audience === state.audience) &&
                (!state.topic || facts.topic === state.topic);
            box.hidden = !match;
            if (match) { shown++; }
        });
        // A heading goes when the filters leave nothing under it.
        groups.forEach(function (item) {
            if (item.title) { item.title.hidden = item.boxes.every(function (box) { return box.hidden; }); }
        });
        count.textContent = data.text.count.replace('{$a}', shown);
        none.hidden = shown > 0;
    }

    // Moodle's search box moves into the filter bar, and the staff three-dot menu moves to the end of the title's line.
    // The row they leave is hidden unless something else is still in it, so it holds no empty space above the filters.
    var actions = document.getElementById('action_bar');
    var search = document.querySelector('#action_bar .simplesearchform');
    if (search) {
        var slot = search.parentNode;
        search.classList.add('ignite-cat__search');
        bar.classList.add('ignite-cat__filters--search');
        bar.appendChild(search);
        slot.hidden = !slot.children.length;
    }
    var menu = actions && actions.querySelector('.action-menu');
    var titleside = document.querySelector('#page-header [data-region="header-actions-container"]');
    if (menu && titleside) { titleside.appendChild(menu); }
    if (actions && (search || menu)) { actions.hidden = !actions.querySelector('a, button, input, select'); }
    group(data.text.audience, 'audience', data.audiences);
    group(data.text.topic, 'topic', data.topics);
    bar.appendChild(count);
    holder.parentNode.insertBefore(bar, holder);
    holder.parentNode.insertBefore(none, holder);
    apply();
})();
