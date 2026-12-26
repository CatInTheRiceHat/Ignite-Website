// The forum on the Campfire page. Plain script, no build step, small on slow data.
(function () {
    'use strict';
    const source = document.getElementById('ignite-forum-data');
    const root = document.getElementById('ignite-forum');
    if (!source || !root || root.dataset.ready || !window.fetch) {
        return;
    }
    let data;
    try {
        data = JSON.parse(source.textContent);
    } catch (error) {
        return;
    }
    root.dataset.ready = '1';
    const T = data.text;
    const B = 'ignite-forum__';
    const teams = {};
    data.teams.forEach(team => { teams[team.code] = team; });
    const topics = {};
    data.topics.forEach(topic => { topics[topic.code] = topic.name; });
    // loaded: posts the server has handed over, which is where "Show More Posts" carries on from.
    const state = {sort: 'new', topic: '', loaded: 0, waiting: {}, timer: null, turn: 0};

    // Everything a person wrote goes in as text, never as HTML.
    function el(tag, attributes, children) {
        const node = document.createElement(tag);
        Object.keys(attributes || {}).forEach(name => {
            const value = attributes[name];
            if (name === 'text') {
                node.textContent = value;
            } else if (name === 'on') {
                Object.keys(value).forEach(type => node.addEventListener(type, value[type]));
            } else if (value === true) {
                node.setAttribute(name, '');
            } else if (value !== false && value !== null && value !== undefined) {
                node.setAttribute(name, value);
            }
        });
        (children || []).forEach(child => {
            if (child) {
                node.appendChild(child);
            }
        });
        return node;
    }

    const button = (label, name, onClick) => el('button', {type: 'button', 'class': B + name, text: label, on: {click: onClick}});

    function call(method, args) {
        method = 'local_ignite_forum_' + method;
        const controller = window.AbortController ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 30000) : null;
        const done = () => { clearTimeout(timer); };
        return fetch(data.service + '?sesskey=' + encodeURIComponent(data.sesskey) + '&info=' + method, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify([{index: 0, methodname: method, args: args}]),
            signal: controller ? controller.signal : undefined
        }).then(response => response.json()).then(list => {
            done();
            const item = Array.isArray(list) ? list[0] : null;
            if (!item || item.error) {
                throw new Error('service');
            }
            return item.data;
        }, error => {
            done();
            throw error;
        });
    }

    // The upvote mark: a flame in outline, which fills in once the person has upvoted.
    function flame() {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        [['viewBox', '0 0 24 24'], ['width', '18'], ['height', '18'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'],
            ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true'], ['focusable', 'false']].forEach(pair => svg.setAttribute(pair[0], pair[1]));
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M12.6 2.2c.6 3.4 2.6 5.2 4.3 7.3 1.4 1.7 2.1 3.5 2.1 5.5a7 7 0 0 1-14 0c0-2.1.9-3.8 2.3-5.2.3 1.4 1 2.4 2.1 2.9-.1-3.7.8-7.5 3.2-10.5z');
        svg.appendChild(path);
        return svg;
    }

    // "2 hours ago", in the page's language. The server's clock is the one that counts: a student's may be wrong.
    const skew = data.now ? Date.now() / 1000 - data.now : 0;
    let relative = null;
    try {
        relative = new Intl.RelativeTimeFormat(document.documentElement.lang || undefined, {numeric: 'auto'});
    } catch (error) {
        relative = null;
    }
    function ago(time) {
        if (!relative) {
            return '';
        }
        const past = Math.min(0, Math.round(time - (Date.now() / 1000 - skew)));
        const unit = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]].find(item => -past >= item[1]);
        return unit ? relative.format(Math.round(past / unit[1]), unit[0]) : relative.format(0, 'second');
    }

    // A person's picture, or their initials when they have none.
    const face = person => person.picture ? el('img', {'class': B + 'face', src: person.picture, alt: '', width: '44', height: '44', loading: 'lazy'})
        : el('span', {'class': B + 'face', 'aria-hidden': 'true', text: person.initials || ''});

    function complain(node, words) {
        const old = node.querySelector(':scope > .' + B + 'error');
        if (old) {
            old.remove();
        }
        if (words) {
            node.appendChild(el('p', {'class': B + 'error', role: 'alert', text: words}));
        }
    }

    // What the writer, or staff, is told about a post others cannot see.
    function note(p) {
        if (!['held', 'hidden', 'review'].includes(p.state)) {
            return null;
        }
        return el('div', {'class': B + 'note'}, [
            p.state === 'held' ? el('img', {src: data.sol, alt: '', width: '32', height: '32'}) : null,
            el('div', {}, [
                el('p', {text: T[p.state + (p.mine ? '' : '_staff')]}),
                p.reason ? el('p', {'class': B + 'reason', dir: 'auto', text: p.reason}) : null,
                !p.mine && data.desk && p.state !== 'held' ? el('p', {}, [el('a', {href: data.desk, text: T.desk})]) : null
            ])
        ]);
    }

    function voteButton(node, p) {
        const count = el('span', {text: String(p.votes)});
        const label = () => T.upvote + ' (' + p.votes + ')';
        const vote = el('button', {type: 'button', 'class': B + 'vote', 'aria-pressed': String(p.voted), 'aria-label': label(), disabled: !p.canvote}, [flame(), count]);
        vote.addEventListener('click', () => {
            vote.disabled = true;
            call('vote', {id: p.id, on: !p.voted}).then(result => {
                p.votes = result.votes;
                p.voted = result.voted;
                count.textContent = String(p.votes);
                vote.setAttribute('aria-pressed', String(p.voted));
                vote.setAttribute('aria-label', label());
                vote.disabled = false;
                complain(node, '');
            }, () => {
                vote.disabled = false;
                complain(node, T.error_failed);
            });
        });
        return vote;
    }

    // A poll. Until this person has voted its choices are buttons, and after that each is a bar as long as its share of the votes.
    function pollBox(p) {
        const box = el('div', {'class': B + 'poll', role: 'group', 'aria-label': T.poll});
        const toggle = button('', 'link', () => draw(!box.bars));
        function pick(choice) {
            if (choice.id === p.picked) {
                draw(true);
                toggle.focus();
                return;
            }
            const all = Array.from(box.querySelectorAll('button'));
            all.forEach(one => { one.disabled = true; });
            call('pick', {id: p.id, option: choice.id}).then(result => {
                toggle.disabled = false;
                Object.assign(p, result);
                draw(true);
                toggle.focus();
                say(T.poll_saved);
            }, () => {
                all.forEach(one => { one.disabled = false; });
                complain(box, T.error_failed);
            });
        }
        function bar(choice) {
            const mine = choice.id === p.picked;
            const counted = p.counted && p.state === 'visible';
            const share = (p.pollvotes ? Math.round(choice.votes * 100 / p.pollvotes) : 0) + '%';
            const node = el('div', {'class': B + 'choice ' + B + 'choice--bar' + (mine ? ' ' + B + 'choice--mine' : '')}, [
                el('span', {dir: 'auto', text: choice.words}), mine ? el('span', {'class': B + 'sr', text: '(' + T.poll_yours + ')'}) : null,
                counted ? el('span', {text: share}) : null]);
            node.style.setProperty('--share', counted ? share : '0%');
            return node;
        }
        function draw(bars) {
            box.bars = bars;
            box.textContent = '';
            p.poll.forEach(choice => box.appendChild(bars ? bar(choice)
                : el('button', {type: 'button', 'class': B + 'choice', 'aria-pressed': String(choice.id === p.picked), dir: 'auto', text: choice.words, on: {click: () => pick(choice)}})));
            // Nobody can vote while the post waits or after it was sent back, so there is nothing to count yet.
            if (p.state !== 'visible') {
                return;
            }
            toggle.textContent = !bars ? T.poll_results : p.picked ? T.poll_change : T.poll_vote;
            toggle.hidden = bars ? !p.canpick : !p.counted;
            box.appendChild(el('div', {'class': B + 'poll-foot'}, [el('span', {'class': B + 'soft', text: p.pollvotes === 1 ? T.poll_one : T.poll_many.replace('{n}', String(p.pollvotes))}), toggle]));
        }
        draw(!p.canpick || p.picked > 0);
        return box;
    }

    // Take a post off the page, and its replies with it.
    function drop(node, p) {
        delete state.waiting[p.id];
        const item = node.parentNode.tagName === 'LI' ? node.parentNode : node;
        const thread = p.parent ? node.closest('.' + B + 'card') : null;
        item.remove();
        if (thread) {
            thread.count(-1);
        }
        tidy();
    }

    // Swap the row of buttons for a question, and put the row back when the person changes their mind.
    function ask(row, panel, first) {
        row.hidden = true;
        row.after(panel);
        (first || panel).focus();
        return () => {
            panel.remove();
            row.hidden = false;
        };
    }

    function askDelete(node, p, row) {
        const yes = button(T.delete_yes, 'link', () => {
            yes.disabled = true;
            call('remove', {id: p.id}).then(() => drop(node, p), () => {
                yes.disabled = false;
                complain(node, T.error_failed);
            });
        });
        const words = p.parent ? T.delete_reply_ask : T.delete_ask;
        const panel = el('div', {'class': B + 'actions', role: 'group', 'aria-label': words}, [el('span', {text: words}), yes,
            button(T.delete_no, 'link', () => close())]);
        const close = ask(row, panel, yes);
    }

    function askReport(node, p, row) {
        const choices = ['unkind', 'private', 'unsafe'].concat(p.picture ? ['photo'] : []);
        const group = 'ignite-forum-why-' + p.id;
        const send = el('button', {type: 'submit', 'class': B + 'go', text: T.report_send});
        const form = el('form', {'class': B + 'report', on: {submit: event => {
            event.preventDefault();
            const chosen = form.querySelector('input:checked');
            complain(form, chosen ? '' : T.error_choose);
            if (!chosen || send.disabled) {
                return;
            }
            send.disabled = true;
            call('report', {id: p.id, why: chosen.value}).then(() => {
                // A reported post is hidden from here on, for the person who reported it too.
                const thanks = el('p', {'class': B + 'thanks', role: 'status', tabindex: '-1', text: chosen.value === 'photo' ? T.reported_photo : T.reported});
                if (chosen.value === 'photo') {
                    p.picture = '';
                    p.canreport = false;
                    fill(node, p);
                    node.appendChild(thanks);
                } else {
                    node.textContent = '';
                    node.appendChild(thanks);
                }
                thanks.focus();
            }, () => {
                send.disabled = false;
                complain(form, T.error_failed);
            });
        }}}, [
            el('fieldset', {}, [el('legend', {text: T.report_ask})].concat(choices.map(why => el('label', {}, [
                el('input', {type: 'radio', name: group, value: why}), el('span', {text: T['report_' + why]})])))),
            el('div', {'class': B + 'send'}, [button(T.cancel, 'link', () => close()), send])
        ]);
        const close = ask(row, form, form.querySelector('input'));
    }

    // Change your own post where it stands: its words turn into boxes with the words in them.
    function openEdit(node, p) {
        const parts = [':scope > h3', ':scope > .' + B + 'words', ':scope > .' + B + 'more-words', ':scope > .' + B + 'poll', ':scope > .' + B + 'actions'].map(name => node.querySelector(name)).filter(part => part && !part.hidden);
        const form = composer({post: p, done: changed => {
            fill(node, changed);
            say(changed.state === 'held' ? T.held : T.saved);
        }, cancel: () => {
            form.remove();
            parts.forEach(part => { part.hidden = false; });
        }});
        parts.forEach(part => { part.hidden = true; });
        node.querySelector(':scope > .' + B + 'by').after(form);
        form.begin();
    }

    // The replies under a post are fetched when someone opens them.
    function openReplies(node, p, toggle) {
        const open = toggle.getAttribute('aria-expanded') === 'true';
        let area = node.querySelector(':scope > .' + B + 'replies');
        toggle.setAttribute('aria-expanded', String(!open));
        if (open) {
            area.hidden = true;
            return;
        }
        if (area) {
            area.hidden = false;
            return;
        }
        const list = el('ol', {});
        area = el('div', {'class': B + 'replies'}, [list, p.canreply ? composer({parent: p.id, done: reply => {
            list.appendChild(el('li', {}, [replyNode(reply)]));
            node.count(1);
        }}) : null]);
        node.appendChild(area);
        if (!p.replies) {
            const box = area.querySelector('textarea');
            if (box) {
                box.focus();
            }
            return;
        }
        toggle.disabled = true;
        call('replies', {id: p.id}).then(result => {
            toggle.disabled = false;
            result.posts.forEach(reply => list.appendChild(el('li', {}, [replyNode(reply)])));
        }, () => {
            toggle.disabled = false;
            toggle.setAttribute('aria-expanded', 'false');
            area.remove();
            complain(node, T.error_failed);
        });
    }

    // Draw one post or reply, or draw it again after it changed.
    function fill(node, p) {
        const kept = node.querySelector(':scope > .' + B + 'replies');
        node.textContent = '';
        node.post = p;
        const row = el('div', {'class': B + 'actions'});
        const team = teams[p.team];
        if (p.state === 'deleted') {
            node.appendChild(el('p', {'class': B + 'gone', text: T.deleted}));
        } else {
            node.appendChild(el('div', {'class': B + 'by'}, [face(p), el('p', {}, [
                el('strong', {text: p.author}),
                p.tag ? el('span', {'class': B + 'tag', text: p.tag}) : null,
                team ? el('span', {'class': B + 'team', 'data-team': p.team}, [el('img', {src: team.flame, alt: '', width: '14', height: '20'}), el('span', {text: team.name})]) : null,
                el('time', {datetime: new Date(p.time * 1000).toISOString(), title: p.date, text: ago(p.time) || p.date}),
                p.edited ? el('span', {'class': B + 'soft', text: T.edited}) : null,
                topics[p.topic] ? el('span', {'class': B + 'topic', text: topics[p.topic]}) : null
            ])]));
            if (p.title) {
                node.appendChild(el('h3', {dir: 'auto', text: p.title}));
            }
            if (p.content) {
                const words = el('p', {'class': B + 'words', dir: 'auto', text: p.content});
                node.appendChild(words);
                clamp(words);
            }
            if (p.poll.length) {
                node.appendChild(pollBox(p));
            }
            const told = note(p);
            if (told) {
                node.appendChild(told);
            }
            if (p.state === 'visible' && !data.pollonly) {
                row.appendChild(voteButton(node, p));
            }
        }
        if (!p.parent && (p.state === 'visible' || p.replies)) {
            const toggle = button('', 'link', () => openReplies(node, p, toggle));
            toggle.setAttribute('aria-expanded', String(!!kept && !kept.hidden));
            node.toggle = toggle;
            node.count = change => {
                p.replies += change;
                toggle.textContent = p.replies ? (p.replies === 1 ? T.replies_one : T.replies_many.replace('{n}', String(p.replies))) : (p.pinned && !p.poll.length ? T.answer : T.replies_none);
                toggle.hidden = !p.replies && !p.canreply;
            };
            node.count(0);
            row.appendChild(toggle);
        }
        if (p.canedit) {
            row.appendChild(button(T.edit, 'link', () => openEdit(node, p)));
        }
        if (p.candelete) {
            row.appendChild(button(T['delete'], 'link', () => askDelete(node, p, row)));
        }
        if (p.canpin) {
            row.appendChild(button(p.pinned ? T.unpin : T.dopin, 'link', () => call('pin', {id: p.id, on: !p.pinned}).then(() => location.reload(), () => complain(node, T.error_failed))));
        }
        if (p.canreport) {
            const report = button(T.report, 'link', () => askReport(node, p, row));
            report.classList.add(B + 'link--end');
            row.appendChild(report);
        }
        if (row.firstChild) {
            node.appendChild(row);
        }
        if (kept) {
            node.appendChild(kept);
        }
        if (p.mine && p.state === 'held') {
            state.waiting[p.id] = {node: node, tries: 0};
            tick();
        }
    }

    // A long post is cut to a few lines, with a button for the rest. How long it is shows once it is on the page.
    function clamp(words) {
        requestAnimationFrame(() => {
            words.classList.add(B + 'words--short');
            if (words.scrollHeight <= words.clientHeight + 2) {
                words.classList.remove(B + 'words--short');
                return;
            }
            const more = button(T.readmore, 'more-words', () => {
                const short = words.classList.toggle(B + 'words--short');
                more.textContent = short ? T.readmore : T.readless;
                more.setAttribute('aria-expanded', String(!short));
            });
            more.setAttribute('aria-expanded', 'false');
            words.after(more);
        });
    }

    function card(p) {
        const node = el('article', {'class': B + 'card' + (p.pinned ? ' ' + B + 'card--prompt' : ''), id: 'ignite-post-' + p.id});
        fill(node, p);
        return node;
    }
    function replyNode(p) {
        const node = el('article', {'class': B + 'reply', id: 'ignite-post-' + p.id});
        fill(node, p);
        return node;
    }

    // The boxes a post, a reply or a change to either is written in.
    function composer(options) {
        const editing = options.post || null;
        const reply = editing ? editing.parent > 0 : options.parent > 0;
        const id = 'ignite-forum-' + (editing ? 'edit-' + editing.id : 'new-' + (options.parent || 0));
        const title = reply ? null : el('input', {type: 'text', id: id + '-title', dir: 'auto', maxlength: String(data.maxtitle), autocomplete: 'off', placeholder: T.title_label});
        const box = el('textarea', {id: id, rows: reply ? '1' : '3', dir: 'auto', maxlength: String(data.max), placeholder: reply ? T.reply_label : T.words_hint});
        if (editing) {
            box.value = editing.content;
            if (title) {
                title.value = editing.title;
            }
        }
        let topic = editing ? editing.topic : '';
        const pick = key => {
            topic = key;
            press(tags, key);
            complain(form, '');
        };
        const tags = reply ? null : choices(T.topic_label, data.topics.map(item => ({key: item.code, name: item.name})), topic, pick);
        // A poll goes under the words. Boxes left empty are not choices.
        const poll = reply ? null : el('div', {'class': B + 'poll', role: 'group', 'aria-label': T.poll, hidden: true});
        const boxes = () => Array.from(poll.querySelectorAll('input'));
        const addChoice = words => {
            const name = T.poll_choice.replace('{n}', String(boxes().length + 1));
            const choice = el('input', {type: 'text', dir: 'auto', maxlength: String(data.maxchoice), autocomplete: 'off', placeholder: name, 'aria-label': name});
            choice.value = words;
            choice.addEventListener('keydown', event => {
                // Enter goes on to the next choice, so that half a poll is not posted by accident.
                if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.isComposing) {
                    event.preventDefault();
                    const next = boxes()[boxes().indexOf(choice) + 1] || (boxes().length < data.maxchoices ? addChoice('') : null);
                    if (next) {
                        next.focus();
                    }
                }
            });
            poll.insertBefore(choice, poll.lastChild);
            another.hidden = boxes().length >= data.maxchoices;
            return choice;
        };
        const another = button(T.poll_more, 'link', () => addChoice('').focus());
        const setPoll = choices => {
            poll.textContent = '';
            poll.hidden = !choices.length;
            adder.hidden = !poll.hidden;
            title.placeholder = poll.hidden ? T.title_label : T.poll_title;
            complain(form, '');
            if (!poll.hidden) {
                poll.appendChild(el('div', {'class': B + 'poll-foot'}, [another, button(T.poll_remove, 'link', () => {
                    setPoll([]);
                    adder.focus();
                })]));
                if (editing && editing.pollvotes) {
                    poll.insertBefore(el('p', {'class': B + 'soft', text: T.poll_restart}), poll.lastChild);
                }
                choices.forEach(addChoice);
            } else if (pin) {
                pin.checked = false;
            }
        };
        const adder = reply ? null : button(T.poll_add, 'link', () => {
            setPoll(['', '']);
            (title.value.trim() ? boxes()[0] : title).focus();
        });
        const left = el('span', {'class': B + 'left', 'aria-live': 'polite'});
        // What is pinned for the week is always a poll, so ticking the box opens one, and removing the poll clears the box.
        const pin = data.staff && !reply && !editing ? el('input', {type: 'checkbox', id: id + '-pin', on: {change: () => {
            if (pin.checked && poll.hidden) {
                setPoll(['', '']);
            }
        }}}) : null;
        const send = el('button', {type: 'submit', 'class': B + 'go', text: editing ? T.save : reply ? T.reply_post : T.post});
        const field = el('div', {'class': B + 'field'}, [
            title ? el('label', {'for': id + '-title', 'class': B + 'sr', text: T.title_label}) : null, title,
            el('label', {'for': id, 'class': B + 'sr', text: reply ? T.reply_label : T.words_label}), box, poll,
            el('div', {'class': B + 'send'}, [adder, pin ? el('label', {'class': B + 'pin'}, [pin, el('span', {text: T.pin})]) : null, left,
                options.cancel ? button(T.cancel, 'link', options.cancel) : null, send])
        ]);
        function grow() {
            box.style.height = 'auto';
            box.style.height = Math.min(box.scrollHeight + 2, 360) + 'px';
            const room = data.max - box.value.length;
            left.textContent = room <= 200 ? T.left.replace('{n}', String(room)) : '';
        }
        const form = el('form', {'class': B + 'form', on: {submit: event => {
            event.preventDefault();
            complain(form, '');
            const missing = title && !title.value.trim() ? 'notitle' : reply && !box.value.trim() ? 'empty' : '';
            if (missing) {
                complain(form, T['error_' + missing]);
                (missing === 'notitle' ? title : box).focus();
                return;
            }
            if (tags && !topic && !data.staff) {
                complain(form, T.error_notopic);
                tags.querySelector('button').focus();
                return;
            }
            const asked = poll && !poll.hidden ? boxes().map(choice => choice.value) : [];
            if (poll && !poll.hidden && asked.filter(words => words.trim()).length < 2) {
                complain(form, T.error_pollfew);
                boxes().find(choice => !choice.value.trim()).focus();
                return;
            }
            if (send.disabled) {
                return;
            }
            send.disabled = true;
            const words = {title: title ? title.value : '', content: box.value, topic: topic, options: asked};
            (editing ? call('edit', Object.assign({id: editing.id}, words))
                : call('post', Object.assign({parent: options.parent || 0, pin: !!pin && pin.checked, room: data.room}, words))).then(result => {
                send.disabled = false;
                if (result.status !== 'ok' || !result.post) {
                    complain(form, T['error_' + result.status] || T.error_failed);
                    return;
                }
                if (!editing) {
                    box.value = '';
                    if (title) {
                        title.value = '';
                        pick('');
                        setPoll([]);
                    }
                    grow();
                }
                options.done(result.post);
            }, () => {
                send.disabled = false;
                complain(form, T.error_failed);
            });
        }}}, [tags ? el('div', {'class': B + 'tags-row'}, [el('span', {'aria-hidden': 'true', text: T.topic_label}), tags]) : null, field]);
        if (poll) {
            setPoll(editing ? editing.poll.map(choice => choice.words) : []);
        }
        form.begin = () => {
            // Someone looking at one tag most likely writes about it.
            if (tags && !topic) {
                pick(state.topic);
            }
            grow();
            (title || box).focus();
        };
        box.addEventListener('input', grow);
        box.addEventListener('keydown', event => {
            // Enter is a new line. Ctrl+Enter, or Command+Enter on a Mac, posts.
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) {
                event.preventDefault();
                send.click();
            }
        });
        return form;
    }

    // Posts Sol is still reading: ask every 15 seconds, for five minutes, whether they have been settled.
    function tick() {
        if (state.timer || !Object.keys(state.waiting).length) {
            return;
        }
        state.timer = setTimeout(() => {
            state.timer = null;
            const ids = Object.keys(state.waiting).map(Number);
            if (document.hidden || !ids.length) {
                tick();
                return;
            }
            const tried = () => {
                ids.forEach(id => {
                    if (state.waiting[id] && ++state.waiting[id].tries >= 20) {
                        delete state.waiting[id];
                    }
                });
                tick();
            };
            call('states', {ids: ids}).then(result => {
                // A check can also switch posting off, and the whole page looks different then.
                if (result.standing !== data.standing) {
                    location.reload();
                    return;
                }
                ids.forEach(id => {
                    const entry = state.waiting[id];
                    const now = result.posts.find(post => post.id === id);
                    if (!entry) {
                        return;
                    }
                    if (!now) {
                        drop(entry.node, entry.node.post);
                    } else if (now.state !== 'held') {
                        delete state.waiting[id];
                        fill(entry.node, now);
                        say(now.state === 'visible' ? T.approved : T[now.state] + ' ' + now.reason);
                    }
                });
                tried();
            }, tried);
        }, data.poll || 15000);
    }

    // The page itself.
    const status = el('p', {'class': B + 'sr', role: 'status'});
    const say = words => { status.textContent = words; };
    const empty = el('p', {'class': B + 'card ' + B + 'empty'});
    const list = el('ol', {'class': B + 'list'});
    const more = button(T.more, 'go', () => load(state.loaded));
    more.classList.add(B + 'go--quiet');
    const foot = el('div', {'class': B + 'foot'}, [more]);
    const choices = (label, items, chosen, pick) => el('div', {'class': B + 'choices', role: 'group', 'aria-label': label}, items.map(item =>
        el('button', {type: 'button', 'aria-pressed': String(item.key === chosen), 'data-key': item.key, on: {click: () => pick(item.key)}},
            [el('span', {text: item.name})])));
    const press = (group, key) => Array.from(group.children).forEach(choice => choice.setAttribute('aria-pressed', String(choice.dataset.key === key)));
    const bytopic = choices(T.topics, [{key: '', name: T.all}].concat(data.topics.map(topic => ({key: topic.code, name: topic.name}))), '', key => {
        state.topic = key;
        press(bytopic, key);
        load(0);
    });
    const bysort = choices(T.sort, ['new', 'top'].map(key => ({key: key, name: T['sort_' + key]})), 'new', key => {
        state.sort = key;
        press(bysort, key);
        load(0);
    });

    function tidy() {
        empty.textContent = state.topic ? T.empty_topic : T.empty;
        empty.hidden = list.children.length > 0;
        list.hidden = !list.children.length;
    }

    function show(result, fresh) {
        if (fresh) {
            list.textContent = '';
            state.loaded = 0;
        }
        result.posts.forEach(post => {
            // The pinned prompt, a post that was opened from a link and one this person has just written are on the page already.
            if (!document.getElementById('ignite-post-' + post.id)) {
                list.appendChild(el('li', {}, [card(post)]));
            }
        });
        state.loaded += result.posts.length;
        more.hidden = !result.more;
        tidy();
    }

    function load(offset) {
        // Only the latest choice counts when someone presses two quickly.
        const turn = ++state.turn;
        more.disabled = true;
        complain(foot, '');
        call('load', {sort: state.sort, topic: state.topic, offset: offset, room: data.room}).then(result => {
            if (turn === state.turn) {
                more.disabled = false;
                show(result, offset === 0);
            }
        }, () => {
            if (turn === state.turn) {
                more.disabled = false;
                complain(foot, T.error_failed);
            }
        });
    }

    root.textContent = '';
    if (data.pollonly) {
        // Someone too young for the forum gets the poll of the week, and nothing to write in or read.
        root.appendChild(status);
        if (data.prompt) {
            root.appendChild(el('p', {'class': B + 'over', text: T.prompt}));
            root.appendChild(card(data.prompt));
        } else {
            empty.textContent = T.empty_poll;
            root.appendChild(empty);
        }
        return;
    }
    if (data.standing) {
        root.appendChild(el('div', {'class': B + 'card ' + B + 'banner'}, [el('p', {text: data.why}),
            data.standing === 'team' ? el('a', {'class': B + 'go', href: data.joinurl, text: T.join}) : null]));
    } else {
        const start = el('button', {type: 'button', 'class': B + 'start'}, [face(data.me), el('span', {text: T.title_hint}), el('b', {text: T.start})]);
        const form = composer({done: post => {
            holder.hidden = true;
            start.hidden = false;
            if (post.pinned) {
                location.reload();
                return;
            }
            list.insertBefore(el('li', {}, [card(post)]), list.firstChild);
            state.loaded++;
            tidy();
            say(post.state === 'held' ? T.held : T.approved);
        }, cancel: () => {
            holder.hidden = true;
            start.hidden = false;
            start.focus();
        }});
        const holder = el('div', {'class': B + 'card', hidden: true}, [form, data.staff ? null : el('p', {'class': B + 'rules', text: T.checked})]);
        start.addEventListener('click', () => {
            start.hidden = true;
            holder.hidden = false;
            form.begin();
        });
        root.appendChild(start);
        root.appendChild(holder);
    }
    root.appendChild(status);
    if (data.linked) {
        root.appendChild(el('p', {'class': B + 'over', text: T.linked}));
        const linked = card(data.linked);
        root.appendChild(linked);
        if (linked.toggle && data.linked.replies) {
            linked.toggle.click();
        }
    }
    if (data.prompt && !(data.linked && data.linked.id === data.prompt.id)) {
        root.appendChild(el('p', {'class': B + 'over', text: T.prompt}));
        root.appendChild(card(data.prompt));
    }
    root.appendChild(el('div', {'class': B + 'bar'}, [bytopic, bysort]));
    root.appendChild(empty);
    root.appendChild(list);
    root.appendChild(foot);
    show(data.first, true);
})();
