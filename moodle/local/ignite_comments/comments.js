// Questions and comments under an activity. Plain script, no build step, small on slow data.
(function () {
    'use strict';
    var source = document.getElementById('ignite-comments-data');
    var root = document.getElementById('ignite-comments');
    if (!source || !root || root.getAttribute('data-ready') || !window.fetch) {
        return;
    }
    var data;
    try {
        data = JSON.parse(source.textContent);
    } catch (error) {
        return;
    }
    root.setAttribute('data-ready', '1');
    var T = data.text;
    // loaded: top-level comments the server has handed over, which is where "Show more" carries on from.
    var state = {sort: 'top', loaded: 0, waiting: {}, timer: null};

    // Everything a person wrote goes in as text, never as HTML.
    function el(tag, attributes, children) {
        var node = document.createElement(tag);
        Object.keys(attributes || {}).forEach(function (name) {
            var value = attributes[name];
            if (name === 'text') {
                node.textContent = value;
            } else if (name === 'on') {
                Object.keys(value).forEach(function (type) {
                    node.addEventListener(type, value[type]);
                });
            } else if (value === true) {
                node.setAttribute(name, '');
            } else if (value !== false && value !== null && value !== undefined) {
                node.setAttribute(name, value);
            }
        });
        (children || []).forEach(function (child) {
            if (child) {
                node.appendChild(child);
            }
        });
        return node;
    }

    function button(label, className, onClick) {
        return el('button', {type: 'button', 'class': className, text: label, on: {click: onClick}});
    }

    function call(method, args) {
        var controller = window.AbortController ? new AbortController() : null;
        var timer = controller ? setTimeout(function () {
            controller.abort();
        }, 30000) : null;
        function done() {
            if (timer) {
                clearTimeout(timer);
            }
        }
        return fetch(data.service + '?sesskey=' + encodeURIComponent(data.sesskey) + '&info=' + method, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify([{index: 0, methodname: method, args: args}]),
            signal: controller ? controller.signal : undefined
        }).then(function (response) {
            return response.json();
        }).then(function (list) {
            done();
            var item = Array.isArray(list) ? list[0] : null;
            if (!item || item.error) {
                throw new Error('service');
            }
            return item.data;
        }, function (error) {
            done();
            throw error;
        });
    }

    // The upvote mark: a flame in outline, which fills in once the person has upvoted.
    function flame() {
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        [['viewBox', '0 0 24 24'], ['width', '18'], ['height', '18'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'],
            ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true'], ['focusable', 'false']].forEach(function (pair) {
            svg.setAttribute(pair[0], pair[1]);
        });
        var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M12.6 2.2c.6 3.4 2.6 5.2 4.3 7.3 1.4 1.7 2.1 3.5 2.1 5.5a7 7 0 0 1-14 0c0-2.1.9-3.8 2.3-5.2.3 1.4 1 2.4 2.1 2.9-.1-3.7.8-7.5 3.2-10.5z');
        svg.appendChild(path);
        return svg;
    }

    // "2 hours ago", in the page's language. The server's clock is the one that counts: a student's may be wrong.
    var skew = data.now ? Date.now() / 1000 - data.now : 0;
    var relative = null;
    try {
        relative = new Intl.RelativeTimeFormat(document.documentElement.lang || undefined, {numeric: 'auto'});
    } catch (error) {
        relative = null;
    }
    function ago(time) {
        if (!relative) {
            return '';
        }
        var past = Math.min(0, Math.round(time - (Date.now() / 1000 - skew)));
        var units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
        for (var i = 0; i < units.length; i++) {
            if (-past >= units[i][1]) {
                return relative.format(Math.round(past / units[i][1]), units[i][0]);
            }
        }
        return relative.format(0, 'second');
    }

    // A person's picture, or their initials when they have none.
    function face(person, small) {
        var size = small ? '32' : '40';
        return person.picture ? el('img', {'class': 'ignite-comments-face' + (person.solto ? ' ignite-comments-sol' : ''), src: person.picture, alt: '', width: size, height: size, loading: 'lazy'})
            : el('span', {'class': 'ignite-comments-face', 'aria-hidden': 'true', text: person.initials || ''});
    }

    function complain(node, words) {
        var old = node.querySelector('.ignite-comments-error');
        if (old) {
            old.parentNode.removeChild(old);
        }
        if (words) {
            node.appendChild(el('p', {'class': 'ignite-comments-error', role: 'alert', text: words}));
        }
    }

    // What the writer, or staff, is told about a comment classmates cannot see.
    function note(c) {
        if (c.state !== 'held' && c.state !== 'hidden') {
            return null;
        }
        var words = c.state === 'held' ? (c.mine ? T.held : T.held_staff) : (c.mine ? T.hidden : T.hidden_staff);
        return el('div', {'class': 'ignite-comments-note'}, [
            c.state === 'held' && data.sol ? el('img', {src: data.sol, alt: '', width: '28', height: '28'}) : null,
            el('div', {}, [
                el('p', {text: words}),
                c.reason ? el('p', {'class': 'ignite-comments-reason', dir: 'auto', text: c.reason}) : null,
                !c.mine && data.queue ? el('p', {}, [el('a', {href: data.queue, text: T.queue})]) : null
            ])
        ]);
    }

    function voteButton(node, c) {
        var count = el('span', {text: String(c.votes)});
        var vote = el('button', {type: 'button', 'class': 'ignite-comments-vote', 'aria-pressed': c.voted ? 'true' : 'false',
            'aria-label': T.upvote + ' (' + c.votes + ')', disabled: !c.canvote}, [flame(), count]);
        vote.addEventListener('click', function () {
            vote.disabled = true;
            call('local_ignite_comments_vote', {id: c.id, on: !c.voted}).then(function (result) {
                c.votes = result.votes;
                c.voted = result.voted;
                count.textContent = String(c.votes);
                vote.setAttribute('aria-pressed', c.voted ? 'true' : 'false');
                vote.setAttribute('aria-label', T.upvote + ' (' + c.votes + ')');
                vote.disabled = false;
                complain(node.lastChild, '');
            }, function () {
                vote.disabled = false;
                complain(node.lastChild, T.error_failed);
            });
        });
        return vote;
    }

    // Sol's answers to one comment, among the replies of its thread. They go when the comment goes or changes.
    function answersTo(node, c) {
        var thread = node.closest('.ignite-comments-thread');
        return Array.prototype.filter.call(thread ? thread.querySelectorAll('.ignite-comments-item') : [], function (item) {
            return item.comment && item.comment.solto === c.id;
        });
    }
    function unanswer(node, c) {
        answersTo(node, c).forEach(function (item) {
            item.parentNode.parentNode.removeChild(item.parentNode);
        });
    }
    function showAnswer(node, answer) {
        unanswer(node, {id: answer.solto});
        node.closest('.ignite-comments-thread').querySelector('.ignite-comments-replies').appendChild(el('li', {}, [commentNode(answer)]));
    }

    // Take a comment off the page. The last reply under a deleted comment takes that empty place with it.
    function drop(node, c) {
        unanswer(node, c);
        var item = node.parentNode;
        var replies = c.parent ? item.parentNode : null;
        item.parentNode.removeChild(item);
        if (replies && !replies.children.length) {
            var thread = replies.parentNode;
            var top = thread.querySelector('.ignite-comments-item');
            if (top && top.comment && top.comment.state === 'deleted') {
                thread.parentNode.removeChild(thread);
            }
        }
        delete state.waiting[c.id];
        tidy();
    }

    function askDelete(node, c, row) {
        var ask = el('div', {'class': 'ignite-comments-actions', role: 'group', 'aria-label': T.delete_ask});
        var yes = button(T.delete_yes, 'ignite-comments-link', function () {
            yes.disabled = true;
            call('local_ignite_comments_remove', {id: c.id}).then(function (result) {
                if (result.kept) {
                    unanswer(node, c);
                    c.state = 'deleted';
                    delete state.waiting[c.id];
                    fill(node, c);
                } else {
                    drop(node, c);
                }
            }, function () {
                yes.disabled = false;
                complain(node.lastChild, T.error_failed);
            });
        });
        ask.appendChild(el('span', {text: T.delete_ask}));
        ask.appendChild(yes);
        ask.appendChild(button(T.delete_no, 'ignite-comments-link', function () {
            ask.parentNode.removeChild(ask);
            row.hidden = false;
            complain(node.lastChild, '');
        }));
        row.hidden = true;
        row.parentNode.insertBefore(ask, row.nextSibling);
        yes.focus();
    }

    function openReply(node, c) {
        var thread = node.parentNode;
        var slot = thread.querySelector('.ignite-comments-slot');
        if (!slot.firstChild) {
            slot.appendChild(composer(c.id, function (reply) {
                slot.textContent = '';
                var list = thread.querySelector('.ignite-comments-replies');
                list.appendChild(el('li', {}, [commentNode(reply)]));
            }, function () {
                slot.textContent = '';
            }));
        }
        slot.querySelector('textarea').focus();
    }

    // Change your own comment where it stands: its words turn into a box with the words in it.
    function openEdit(node, c, opener) {
        var body = node.querySelector('.ignite-comments-body');
        var words = body.querySelector('.ignite-comments-text');
        // What Sol said about a comment it kept back stays in view while the writer puts it right.
        var parts = Array.prototype.filter.call(body.children, function (part) {
            return (part === words || part.classList.contains('ignite-comments-actions')) && !part.hidden;
        });
        var form = composer(c.parent, function (changed) {
            if (changed.content !== c.content) {
                unanswer(node, c);
            }
            fill(node, changed);
            status.textContent = changed.state === 'held' ? T.held : T.saved;
        }, function () {
            body.removeChild(form);
            parts.forEach(function (part) {
                part.hidden = false;
            });
            opener.focus();
        }, c);
        parts.forEach(function (part) {
            part.hidden = true;
        });
        body.insertBefore(form, words.nextSibling);
        var box = form.querySelector('textarea');
        form.fit();
        box.focus();
        box.setSelectionRange(box.value.length, box.value.length);
    }

    // Draw one comment, or draw it again after it changed.
    function fill(node, c) {
        node.textContent = '';
        node.comment = c;
        if (c.state === 'deleted') {
            node.appendChild(el('p', {'class': 'ignite-comments-gone', text: T.deleted}));
            return;
        }
        var row = el('div', {'class': 'ignite-comments-actions'});
        if (c.state === 'visible') {
            row.appendChild(voteButton(node, c));
        }
        if (c.canreply) {
            row.appendChild(button(T.reply, 'ignite-comments-link', function () {
                openReply(node, c);
            }));
        }
        if (c.canedit) {
            var edit = button(T.edit, 'ignite-comments-link', function () {
                openEdit(node, c, edit);
            });
            row.appendChild(edit);
        }
        if (c.candelete) {
            row.appendChild(button(T['delete'], 'ignite-comments-link', function () {
                askDelete(node, c, row);
            }));
        }
        node.appendChild(face(c, !!c.parent));
        node.appendChild(el('div', {'class': 'ignite-comments-body'}, [
            el('p', {'class': 'ignite-comments-meta'}, [
                el('strong', {text: c.author}),
                // A person's own tag, such as Co-Founder, stands out more than the team's.
                c.solto ? el('span', {'class': 'ignite-comments-staff', text: T.ai}) : c.tag || c.staff ? el('span', {'class': 'ignite-comments-staff' + (c.tag ? ' ignite-comments-own' : ''), text: c.tag || T.staff}) : null,
                el('time', {datetime: new Date(c.time * 1000).toISOString(), title: c.date, text: ago(c.time) || c.date}),
                c.edited ? el('span', {'class': 'ignite-comments-edited', text: T.edited}) : null
            ]),
            el('p', {'class': 'ignite-comments-text', dir: 'auto', text: c.content}),
            note(c),
            row.firstChild ? row : null
        ]));
        if (c.mine && c.state === 'held') {
            watch(node, c);
        }
    }

    function commentNode(c) {
        var node = el('article', {'class': 'ignite-comments-item' + (c.parent ? ' ignite-comments-reply' : ''), id: 'ignite-comment-' + c.id});
        fill(node, c);
        return node;
    }

    function threadNode(c) {
        return el('li', {'class': 'ignite-comments-thread'}, [
            commentNode(c),
            el('ol', {'class': 'ignite-comments-replies'}, (c.replies || []).map(function (reply) {
                return el('li', {}, [commentNode(reply)]);
            })),
            el('div', {'class': 'ignite-comments-slot'})
        ]);
    }

    // The box a comment or a reply is written in. With 'editing', the box a person changes that comment of theirs in.
    function composer(parent, posted, cancel, editing) {
        var id = 'ignite-comments-box-' + (editing ? 'edit-' + editing.id : parent);
        var label = editing ? T.edit_label : parent ? T.reply_label : T.label;
        var box = el('textarea', {id: id, rows: parent ? '2' : '3', dir: 'auto', maxlength: String(data.max),
            placeholder: editing ? null : parent ? T.reply_label : T.placeholder});
        if (editing) {
            box.value = editing.content;
        }
        var left = el('span', {'class': 'ignite-comments-left', 'aria-live': 'polite'});
        var send = el('button', {type: 'submit', 'class': 'ignite-comments-post', text: editing ? T.save : parent ? T.reply_post : T.post});
        var field = el('div', {'class': 'ignite-comments-field'}, [box, el('div', {'class': 'ignite-comments-send'}, [
            left, cancel ? button(T.cancel, 'ignite-comments-link', cancel) : null, send])]);
        function grow() {
            box.style.height = 'auto';
            box.style.height = Math.min(box.scrollHeight + 2, 320) + 'px';
            var room = data.max - box.value.length;
            left.textContent = room <= 200 ? T.left.replace('{n}', String(room)) : '';
        }
        var form = el('form', {'class': 'ignite-comments-form' + (editing ? ' ignite-comments-form-edit' : parent ? ' ignite-comments-form-reply' : ''), on: {submit: function (event) {
            event.preventDefault();
            var words = box.value.trim();
            complain(field, '');
            if (!words) {
                complain(field, T.error_empty);
                box.focus();
                return;
            }
            if (send.disabled) {
                return;
            }
            send.disabled = true;
            (editing ? call('local_ignite_comments_edit', {id: editing.id, content: words})
                : call('local_ignite_comments_post', {contextid: data.contextid, parent: parent, content: words})).then(function (result) {
                send.disabled = false;
                if (result.status !== 'ok' || !result.comment) {
                    complain(field, T['error_' + result.status] || T.error_failed);
                    return;
                }
                if (!editing) {
                    box.value = '';
                    grow();
                }
                posted(result.comment);
            }, function () {
                send.disabled = false;
                complain(field, T.error_failed);
            });
        }}}, [
            el('label', {'for': id, 'class': 'ignite-comments-sr', text: label}),
            // The comment being changed has its writer's picture beside it already.
            editing ? null : face(data.me, !!parent),
            field
        ]);
        form.fit = grow;
        box.addEventListener('input', grow);
        box.addEventListener('keydown', function (event) {
            // Enter is a new line. Ctrl+Enter, or Command+Enter on a Mac, posts.
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) {
                event.preventDefault();
                send.click();
            }
        });
        return form;
    }

    // A comment Sol is still reading: ask every 20 seconds, for five minutes, whether it has been settled. Where Sol answers
    // comments, ask for five minutes more whether the answer is there.
    function watch(node, c) {
        state.waiting[c.id] = {node: node, comment: c, tries: 0};
        tick();
    }
    function tick() {
        if (state.timer || !Object.keys(state.waiting).length) {
            return;
        }
        state.timer = setTimeout(function () {
            state.timer = null;
            var ids = Object.keys(state.waiting).map(Number);
            if (document.hidden || !ids.length) {
                tick();
                return;
            }
            function tried() {
                ids.forEach(function (id) {
                    if (state.waiting[id] && ++state.waiting[id].tries >= 15) {
                        delete state.waiting[id];
                    }
                });
                tick();
            }
            call('local_ignite_comments_states', {contextid: data.contextid, ids: ids}).then(function (rows) {
                var found = {};
                rows.forEach(function (row) {
                    found[row.id] = row;
                });
                ids.forEach(function (id) {
                    var entry = state.waiting[id];
                    if (!entry) {
                        return;
                    }
                    if (!found[id]) {
                        drop(entry.node, entry.comment);
                    } else if (found[id].state !== entry.comment.state) {
                        if (found[id].state === 'visible' && data.answers) {
                            entry.tries = 0;
                        } else {
                            delete state.waiting[id];
                        }
                        entry.comment.state = found[id].state;
                        entry.comment.reason = found[id].reason;
                        entry.comment.canreply = found[id].state === 'visible' && !entry.comment.parent && data.canpost;
                        // Sol is done reading, so the writer may change the words again.
                        entry.comment.canedit = !!data.canpost;
                        fill(entry.node, entry.comment);
                        status.textContent = found[id].state === 'visible' ? T.approved : T.hidden + ' ' + found[id].reason;
                    }
                    if (found[id] && found[id].state === 'visible' && found[id].answer) {
                        delete state.waiting[id];
                        showAnswer(entry.node, found[id].answer);
                        status.textContent = T.answered;
                    }
                });
                tried();
            }, tried);
        }, 20000);
    }

    // The page itself.
    var heading = root.querySelector('h2');
    var sorts = el('div', {'class': 'ignite-comments-sort', role: 'group', 'aria-label': T.sort}, ['top', 'new'].map(function (key) {
        return el('button', {type: 'button', 'data-sort': key, 'aria-pressed': key === state.sort ? 'true' : 'false', text: T['sort_' + key],
            on: {click: function () {
                if (key !== state.sort) {
                    load(key, 0);
                }
            }}});
    }));
    var status = el('p', {'class': 'ignite-comments-sr', role: 'status'});
    var empty = el('p', {'class': 'ignite-comments-empty', text: data.canpost ? T.empty_post : T.empty});
    var list = el('ol', {'class': 'ignite-comments-list'});
    var more = button(T.more, 'ignite-comments-more', function () {
        load(state.sort, state.loaded);
    });
    var foot = el('div', {'class': 'ignite-comments-foot'}, [more]);

    function tidy() {
        empty.hidden = list.children.length > 0;
        list.hidden = !list.children.length;
        sorts.hidden = list.children.length < 2;
    }

    function show(result, fresh) {
        if (fresh) {
            list.textContent = '';
            state.waiting = {};
            state.loaded = 0;
        }
        result.threads.forEach(function (thread) {
            // One that this person has just posted is on the page already.
            if (!document.getElementById('ignite-comment-' + thread.id)) {
                list.appendChild(threadNode(thread));
            }
        });
        state.loaded += result.threads.length;
        more.hidden = !result.more;
        tidy();
    }

    function load(sort, offset) {
        more.disabled = true;
        complain(foot, '');
        call('local_ignite_comments_load', {contextid: data.contextid, sort: sort, offset: offset}).then(function (result) {
            more.disabled = false;
            state.sort = sort;
            Array.prototype.forEach.call(sorts.children, function (choice) {
                choice.setAttribute('aria-pressed', choice.getAttribute('data-sort') === sort ? 'true' : 'false');
            });
            show(result, offset === 0);
        }, function () {
            more.disabled = false;
            complain(foot, T.error_failed);
        });
    }

    root.textContent = '';
    root.appendChild(el('div', {'class': 'ignite-comments-head'}, [heading, sorts]));
    if (data.canpost) {
        root.appendChild(composer(0, function (comment) {
            list.insertBefore(threadNode(comment), list.firstChild);
            tidy();
        }, null));
        if (data.checked) {
            root.appendChild(el('p', {'class': 'ignite-comments-hint', text: data.answers ? T.answers : T.checked}));
        }
    }
    root.appendChild(status);
    root.appendChild(empty);
    root.appendChild(list);
    root.appendChild(foot);
    show(data.first, true);

    // The rule above the section runs to both edges of the white sheet the lesson sits on. The theme leaves a little space
    // between the lesson and those edges, and how much changes with the width of the window, so it is measured here.
    // Without this the rule is as wide as the lesson.
    function reach() {
        var column = root.parentNode;
        if (!column || !column.getBoundingClientRect || !root.closest) {
            return;
        }
        var inner = column.getBoundingClientRect();
        var edges = window.getComputedStyle(column);
        var left = inner.left + parseFloat(edges.borderLeftWidth) + parseFloat(edges.paddingLeft);
        var right = inner.right - parseFloat(edges.borderRightWidth) - parseFloat(edges.paddingRight);
        var space = [0, 0];
        ['.main-inner', '#region-main'].some(function (selector) {
            var sheet = root.closest(selector);
            var outer = sheet && sheet.getBoundingClientRect();
            var found = outer ? [left - outer.left - sheet.clientLeft, outer.left + sheet.clientLeft + sheet.clientWidth - right] : null;
            // A sheet that also holds something beside the lesson is not one to draw across.
            if (found && found[0] >= 0 && found[1] >= 0 && found[0] <= 64 && found[1] <= 64) {
                space = found;
                return true;
            }
            return false;
        });
        var rtl = window.getComputedStyle(root).direction === 'rtl';
        root.style.setProperty('--ic-reach-start', space[rtl ? 1 : 0] + 'px');
        root.style.setProperty('--ic-reach-end', space[rtl ? 0 : 1] + 'px');
    }
    reach();
    window.addEventListener('resize', reach);
})();