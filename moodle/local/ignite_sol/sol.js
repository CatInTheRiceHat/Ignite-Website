// Ask Sol: the panel students open on course and activity pages. Plain script, no build step, small on slow data.
(function () {
    'use strict';
    var source = document.getElementById('ignite-sol-data');
    if (!source || document.getElementById('ignite-sol') || !window.fetch) {
        return;
    }
    var data;
    try {
        data = JSON.parse(source.textContent);
    } catch (error) {
        return;
    }
    var T = data.text;
    var state = {open: false, busy: false, thread: 0, remaining: data.remaining, acknowledged: data.acknowledged,
        language: data.language || '', greeted: false, past: 0, reopened: false, pending: null, selection: '', range: null, pressing: false};

    // Everything Sol or the student writes goes in as text, never as HTML.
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

    // Cut to a number of UTF-16 units without splitting a character in two.
    function clip(text, max) {
        text = String(text).trim();
        if (text.length <= max) {
            return text;
        }
        var cut = text.slice(0, max);
        var last = cut.charCodeAt(cut.length - 1);
        return (last >= 0xD800 && last <= 0xDBFF ? cut.slice(0, -1) : cut).trim();
    }

    function call(method, args) {
        var controller = window.AbortController ? new AbortController() : null;
        var timer = controller ? setTimeout(function () {
            controller.abort();
        }, 75000) : 0;
        var done = function () {
            clearTimeout(timer);
        };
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

    // The panel.
    var title = el('h2', {id: 'ignite-sol-title', 'class': 'ignite-sol-title', tabindex: '-1', text: T.title});
    var closeButton = el('button', {type: 'button', 'class': 'ignite-sol-close', 'aria-label': T.close, on: {click: function () {
        close(true);
    }}}, [el('span', {'aria-hidden': 'true', text: '×'})]);
    var log = el('div', {'class': 'ignite-sol-log', role: 'log', 'aria-live': 'polite', tabindex: '0', 'aria-label': T.title});
    var noticeError = el('p', {'class': 'ignite-sol-msg ignite-sol-error', role: 'alert', hidden: true, text: T.notice_error});
    var agree = button(T.notice_agree, 'ignite-sol-primary', acknowledge);
    var notice = el('div', {'class': 'ignite-sol-notice', hidden: state.acknowledged}, [
        el('h3', {text: T.notice_title}),
        el('ul', {}, ['notice_ai', 'notice_log', data.progress && 'notice_progress', 'notice_private', 'notice_help'].filter(Boolean).map(function (key) {
            return el('li', {text: T[key]});
        })),
        agree,
        noticeError
    ]);

    var helpCard = el('div', {'class': 'ignite-sol-help', hidden: true, role: 'region', 'aria-label': T.helpnow});
    function showHelp(services) {
        if (pastView && !pastView.hidden) {
            hidePast();
        }
        var list = services && services.length ? services : data.help || [];
        helpCard.textContent = '';
        helpCard.appendChild(el('button', {type: 'button', 'class': 'ignite-sol-help-close', 'aria-label': T.close, on: {click: function () {
            helpCard.hidden = true;
        }}}, [el('span', {'aria-hidden': 'true', text: '×'})]));
        helpCard.appendChild(el('h3', {tabindex: '-1', text: T.help_title}));
        if (list.length) {
            helpCard.appendChild(el('ul', {}, list.map(function (service) {
                var number = /\+?\d[\d\s-]*\d/.exec(service.contact);
                var contact = number
                    ? el('a', {href: 'tel:' + number[0].replace(/[^\d+]/g, ''), text: service.contact})
                    : el('span', {text: service.contact});
                return el('li', {dir: 'auto'}, [el('strong', {text: service.name}), contact,
                    service.note ? el('small', {text: service.note}) : null]);
            })));
        }
        helpCard.appendChild(el('p', {text: T.help_fallback}));
        helpCard.appendChild(el('p', {}, [el('a', {href: data.directory, target: '_blank', rel: 'noopener noreferrer', text: T.help_directory})]));
        helpCard.hidden = false;
        // The card sits in the conversation, after Sol's words, or above the first-use notice while that is showing.
        if (state.acknowledged) {
            log.appendChild(helpCard);
            // Show the whole card when it fits under Sol's last words, and its top when it does not.
            log.scrollTop = helpCard.offsetHeight + 24 > log.clientHeight ? helpCard.offsetTop - log.offsetTop - 8 : log.scrollHeight;
        } else {
            notice.insertBefore(helpCard, notice.firstChild);
            notice.scrollTop = 0;
        }
        helpCard.querySelector('h3').focus();
    }

    var draftBox = el('textarea', {id: 'ignite-sol-draft', rows: '5', dir: 'auto'});
    var draftForm = el('form', {'class': 'ignite-sol-draft', hidden: true, on: {submit: function (event) {
        event.preventDefault();
        var draft = draftBox.value.trim();
        if (!draft) {
            say('error', T.error_nodraft);
            draftBox.focus();
        } else if (draft.length > data.limits.draft) {
            say('error', T.error_toolong);
        } else {
            draftForm.hidden = true;
            send('draft', {draft: draft});
        }
    }}}, [
        el('label', {'for': 'ignite-sol-draft', text: T.draft_label}),
        draftBox,
        el('div', {'class': 'ignite-sol-row'}, [
            el('button', {type: 'submit', 'class': 'ignite-sol-primary', text: T.draft_send}),
            data.hassubmission ? button(T.draft_saved, 'ignite-sol-chip', function () {
                draftForm.hidden = true;
                send('draft', {});
            }) : null,
            button(T.draft_cancel, 'ignite-sol-chip', function () {
                draftForm.hidden = true;
            })
        ])
    ]);

    var chips = el('div', {'class': 'ignite-sol-chips'}, [
        button(T.stuck, 'ignite-sol-chip', function () {
            var words = input.value.trim();
            input.value = '';
            grow();
            send('stuck', {message: words, level: 1});
        }),
        button(T.summary, 'ignite-sol-chip', function () {
            send('summary', {});
        }),
        data.assignment ? button(T.draft, 'ignite-sol-chip', function () {
            draftForm.hidden = false;
            draftBox.focus();
        }) : null
    ]);

    var input = el('textarea', {id: 'ignite-sol-input', rows: '1', dir: 'auto', placeholder: T.placeholder, 'aria-label': T.placeholder});
    var sendButton = el('button', {type: 'submit', 'class': 'ignite-sol-send', text: T.send});
    function grow() {
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 96) + 'px';
    }
    function ask() {
        var words = input.value.trim();
        if (!words || state.busy) {
            return;
        }
        if (words.length > data.limits.message) {
            say('error', T.error_toolong);
            return;
        }
        input.value = '';
        grow();
        send('ask', {message: words});
    }
    input.addEventListener('input', grow);
    input.addEventListener('keydown', function (event) {
        // Enter sends. Shift+Enter is a new line, and Enter while choosing a character in an input method is left alone.
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
            event.preventDefault();
            ask();
        }
    });
    var composer = el('form', {'class': 'ignite-sol-composer', on: {submit: function (event) {
        event.preventDefault();
        ask();
    }}}, [input, sendButton]);

    var language = el('select', {id: 'ignite-sol-language'}, [el('option', {value: '', text: T.language_auto})].concat(
        Object.keys(data.languages).map(function (name) {
            return el('option', {value: name, text: data.languages[name]});
        })));
    language.value = state.language;
    language.addEventListener('change', function () {
        state.language = language.value;
        // A translation that was waiting for a language can go now.
        if (state.language && state.pending && state.pending.mode === 'translate') {
            var waiting = state.pending;
            state.pending = null;
            send(waiting.mode, waiting.options);
        }
    });
    var meta = el('p', {'class': 'ignite-sol-meta'});
    function showMeta() {
        // A count shows only when staff have set a number of messages a day.
        meta.textContent = (state.remaining >= 0 ? T.remaining.replace('{n}', String(state.remaining)) + ' · ' : '') + T.disclaimer;
    }
    var controls = el('div', {'class': 'ignite-sol-controls', hidden: !state.acknowledged}, [draftForm, chips, composer,
        el('div', {'class': 'ignite-sol-language'}, [el('label', {'for': 'ignite-sol-language', text: T.language}), language]), meta]);

    // The student's own earlier chats in this course. The list takes the place of the conversation while it is open.
    var pastButton = data.pastchats ? button(T.past, 'ignite-sol-past-open', showPast) : null;
    var pastTitle = el('h3', {tabindex: '-1', text: T.past_title});
    var pastList = el('ul', {});
    var pastNote = el('p', {role: 'status', text: ''});
    // The student's own switch for Sol's memory. It is in their Preferences too.
    var memoryBox = el('input', {type: 'checkbox', id: 'ignite-sol-memory', on: {change: function () {
        remember(memoryBox.checked);
    }}});
    memoryBox.checked = data.memory;
    var memoryError = el('p', {role: 'alert', hidden: true, text: T.memory_error});
    var pastView = data.pastchats ? el('div', {'class': 'ignite-sol-past', hidden: true}, [
        el('div', {'class': 'ignite-sol-row'}, [
            button(T.past_back, 'ignite-sol-chip', function () {
                hidePast();
                focusInside();
            }),
            button(T.past_new, 'ignite-sol-chip', function () {
                begin(0);
                say('sol', T.greeting);
                hidePast();
                focusInside();
            })
        ]),
        el('label', {'class': 'ignite-sol-memory', 'for': 'ignite-sol-memory'}, [memoryBox, el('span', {text: T.memory})]),
        memoryError, pastTitle, pastNote, pastList
    ]) : null;
    if (pastButton) {
        pastButton.hidden = !state.acknowledged;
    }
    function hidePast() {
        // An answer that arrives after this belongs to a list the student has left.
        state.past += 1;
        pastView.hidden = true;
        log.hidden = controls.hidden = pastButton.hidden = false;
        log.scrollTop = log.scrollHeight;
    }
    /** Empty the conversation and continue the given one, or start a new one with 0. */
    function begin(thread) {
        log.textContent = '';
        helpCard.hidden = true;
        state.thread = thread;
        state.reopened = thread > 0;
    }
    function remember(on) {
        // A list that is still loading was asked for under the old choice.
        state.past += 1;
        memoryBox.disabled = true;
        memoryError.hidden = true;
        call('local_ignite_sol_memory', {contextid: data.contextid, on: on}).then(function (now) {
            data.memory = now;
            if (!now && state.reopened) {
                // An earlier chat is not carried on with once memory is off.
                begin(0);
                say('sol', T.greeting);
            }
        }, function () {
            memoryError.hidden = false;
        }).then(function () {
            memoryBox.checked = data.memory;
            memoryBox.disabled = false;
            if (!pastView.hidden) {
                listPast();
                memoryBox.focus();
            }
        });
    }
    function showPast() {
        if (state.busy) {
            return;
        }
        pastView.hidden = false;
        log.hidden = controls.hidden = pastButton.hidden = true;
        memoryError.hidden = true;
        listPast();
        pastTitle.focus();
    }
    function listPast() {
        var turn = state.past += 1;
        pastList.textContent = '';
        if (!data.memory) {
            pastNote.textContent = T.memory_hidden;
            return;
        }
        pastNote.textContent = '…';
        call('local_ignite_sol_chats', {contextid: data.contextid}).then(function (chats) {
            if (turn !== state.past) {
                return;
            }
            pastNote.textContent = chats.length ? T.past_note : T.past_none;
            chats.forEach(function (chat) {
                pastList.appendChild(el('li', {}, [el('button', {type: 'button', 'class': 'ignite-sol-past-chat', on: {click: function () {
                    openPast(chat.thread);
                }}}, [el('strong', {dir: 'auto', text: wording(chat.mode, chat.text)}),
                    el('small', {dir: 'auto', text: (chat.where ? chat.where + ' · ' : '') + chat.time})])]));
            });
        }, function () {
            if (turn === state.past) {
                pastNote.textContent = T.past_error;
            }
        });
    }
    function openPast(thread) {
        var turn = state.past += 1;
        pastNote.textContent = '…';
        call('local_ignite_sol_open_chat', {contextid: data.contextid, thread: thread}).then(function (messages) {
            if (turn !== state.past) {
                return;
            }
            if (!messages.length) {
                pastNote.textContent = T.past_error;
                return;
            }
            begin(thread);
            messages.forEach(function (message) {
                say('user', wording(message.mode, message.text));
                say('sol', message.answer);
            });
            say('sol', T.past_again);
            hidePast();
            focusInside();
        }, function () {
            if (turn === state.past) {
                pastNote.textContent = T.past_error;
            }
        });
    }
    var foot = el('div', {'class': 'ignite-sol-foot'}, [
        el('a', {href: data.human, 'class': 'ignite-sol-person', text: T.person}),
        button(T.helpnow, 'ignite-sol-helpnow', function () {
            showHelp(null);
        })
    ]);
    var panel = el('section', {id: 'ignite-sol-panel', 'class': 'ignite-sol-panel', role: 'dialog', 'aria-labelledby': 'ignite-sol-title',
        hidden: true}, [
        el('header', {'class': 'ignite-sol-header'}, [
            el('img', {src: data.mascot, alt: '', width: '44', height: '48'}),
            el('div', {}, [title, el('p', {text: T.subtitle})]),
            pastButton,
            closeButton
        ]),
        notice, log, pastView, controls, foot
    ]);
    // The button matches Ask Sol on Ignite's website: Sol moves, unless the device asks for less motion.
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var art = el('img', {src: !still && data.idle ? data.idle : data.mascot, alt: '', width: '52', height: '52', on: {error: function () {
        if (art.getAttribute('src') !== data.mascot) {
            art.setAttribute('src', data.mascot);
        }
    }}});
    var bubble = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    [['viewBox', '0 0 24 24'], ['width', '17'], ['height', '17'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'],
        ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true'], ['focusable', 'false']].forEach(function (pair) {
        bubble.setAttribute(pair[0], pair[1]);
    });
    bubble.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')).setAttribute('d', 'M7.9 20A9 9 0 1 0 4 16.1L2 22Z');
    var launcher = el('button', {type: 'button', 'class': 'ignite-sol-launcher', 'aria-haspopup': 'dialog', 'aria-controls': 'ignite-sol-panel',
        'aria-expanded': 'false', on: {click: function () {
            open();
        }}}, [el('span', {'class': 'ignite-sol-launcher-art'}, [art]), el('span', {text: T.launcher}), bubble]);

    // The bar that appears beside highlighted words.
    var toolbar = el('div', {'class': 'ignite-sol-toolbar', role: 'toolbar', 'aria-label': T.toolbar, hidden: true},
        ['explain', 'simpler', 'example', 'translate'].map(function (mode) {
            var item = button(T[mode], 'ignite-sol-tool', function () {
                var words = state.selection;
                hideToolbar();
                if (words) {
                    open();
                    send(mode, {selection: words});
                }
            });
            // Pressing a button must not clear the highlight it acts on.
            item.addEventListener('pointerdown', function (event) {
                event.preventDefault();
            });
            item.addEventListener('mousedown', function (event) {
                event.preventDefault();
            });
            return item;
        }));
    var root = el('div', {id: 'ignite-sol', 'class': 'ignite-sol'}, [launcher, panel, toolbar]);

    function say(kind, text, parts) {
        var names = {user: T.you, sol: T.sol, error: T.sol};
        var bubble = el('div', {'class': 'ignite-sol-msg ignite-sol-' + kind}, [el('span', {'class': 'ignite-sol-who', text: names[kind]})]);
        if (parts) {
            parts.forEach(function (part) {
                if (part[1]) {
                    bubble.appendChild(el('p', {dir: 'auto'}, [el('strong', {text: part[0]}), el('span', {text: part[1]})]));
                }
            });
        }
        if (text) {
            bubble.appendChild(el('p', {dir: 'auto', text: text}));
        }
        log.appendChild(bubble);
        log.scrollTop = log.scrollHeight;
        return bubble;
    }

    /** How something the student asked reads in the conversation. */
    function wording(mode, words) {
        return {ask: words, summary: T.summary, draft: T.draft, stuck: T.stuck + (words ? ' ' + words : '')}[mode]
            || T[mode] + ': “' + clip(words, 200) + '”';
    }

    function offer(label, mode, options) {
        var next = button(label, 'ignite-sol-chip ignite-sol-next', function () {
            next.remove();
            send(mode, options);
        });
        log.appendChild(next);
        log.scrollTop = log.scrollHeight;
    }

    function setBusy(busy) {
        state.busy = busy;
        Array.prototype.forEach.call(root.querySelectorAll('.ignite-sol-chip, .ignite-sol-past-open, .ignite-sol-send, .ignite-sol-tool, .ignite-sol-draft .ignite-sol-primary'),
            function (item) {
                item.disabled = busy;
            });
    }

    function send(mode, options) {
        if (state.busy) {
            return;
        }
        if (!state.acknowledged) {
            // Asked from the highlight bar before the first-use notice: carry on once it is agreed.
            state.pending = {mode: mode, options: options};
            return;
        }
        var selection = options.selection ? clip(options.selection, data.limits.selection) : '';
        var level = options.level || 1;
        var shown = level > 1 ? (level === 2 ? T.stuck_more : T.stuck_example) : wording(mode, options.message || selection);
        if (pastView && !pastView.hidden) {
            hidePast();
        }
        Array.prototype.forEach.call(log.querySelectorAll('.ignite-sol-next'), function (old) {
            old.remove();
        });
        say('user', shown);
        var thinking = el('p', {'class': 'ignite-sol-thinking'}, [el('span', {'aria-hidden': 'true'}, [el('i'), el('i'), el('i')]),
            el('span', {text: T.thinking})]);
        log.appendChild(thinking);
        log.scrollTop = log.scrollHeight;
        setBusy(true);
        call('local_ignite_sol_ask', {contextid: data.contextid, mode: mode, message: options.message || '', selection: selection,
            draft: options.draft || '', hintlevel: level, language: state.language, thread: state.thread}).then(function (result) {
            thinking.remove();
            setBusy(false);
            state.thread = result.thread || state.thread;
            state.remaining = result.remaining;
            showMeta();
            if (result.status === 'ok') {
                if (result.strength || result.improve || result.question) {
                    say('sol', T.revise, [[T.strength, result.strength], [T.improve, result.improve], [T.question, result.question]]);
                } else {
                    say('sol', result.answer);
                }
                if (mode === 'stuck' && level < 3) {
                    offer(level === 1 ? T.stuck_more : T.stuck_example, 'stuck', {level: level + 1});
                }
            } else if (result.status === 'needsack') {
                state.acknowledged = false;
                notice.hidden = false;
                controls.hidden = true;
                if (pastButton) {
                    pastButton.hidden = true;
                }
                agree.focus();
            } else {
                say('error', T['error_' + result.status] || T.error_unavailable);
                if (result.status === 'needslanguage') {
                    state.pending = {mode: mode, options: options};
                    language.focus();
                }
            }
            if (result.concern && result.concern !== 'none') {
                showHelp(result.help);
            }
        }, function () {
            thinking.remove();
            setBusy(false);
            say('error', T.error_unavailable);
        });
    }

    function acknowledge() {
        agree.disabled = true;
        noticeError.hidden = true;
        call('local_ignite_sol_acknowledge', {contextid: data.contextid, version: data.notice}).then(function (recorded) {
            if (!recorded) {
                // The notice changed while this page was open. Load the page again to show the new one.
                location.reload();
                return;
            }
            state.acknowledged = true;
            notice.hidden = true;
            controls.hidden = false;
            if (pastButton) {
                pastButton.hidden = false;
            }
            agree.disabled = false;
            greet();
            var waiting = state.pending;
            state.pending = null;
            if (waiting) {
                send(waiting.mode, waiting.options);
            } else {
                focusInside();
            }
        }, function () {
            agree.disabled = false;
            noticeError.hidden = false;
        });
    }

    function greet() {
        if (!state.greeted && state.acknowledged) {
            state.greeted = true;
            say('sol', T.greeting);
        }
    }

    function focusInside() {
        // On a phone, focusing the box would raise the keyboard over the conversation.
        var fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
        (state.acknowledged ? (fine ? input : title) : agree).focus();
    }

    function open() {
        if (state.open) {
            return;
        }
        state.open = true;
        panel.hidden = false;
        launcher.hidden = true;
        launcher.setAttribute('aria-expanded', 'true');
        fit();
        showMeta();
        greet();
        focusInside();
    }

    function close(refocus) {
        state.open = false;
        panel.hidden = true;
        launcher.hidden = false;
        launcher.setAttribute('aria-expanded', 'false');
        if (refocus) {
            launcher.focus();
        }
    }

    // Highlight to ask.
    var region = document.getElementById('region-main') || document.querySelector('[role="main"]') || document.body;
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    function hideToolbar() {
        toolbar.hidden = true;
        state.range = null;
    }
    function place() {
        if (!state.range) {
            return;
        }
        var rects = state.range.getClientRects();
        var rect = rects.length ? rects[rects.length - 1] : state.range.getBoundingClientRect();
        if (!rect || (!rect.width && !rect.height)) {
            toolbar.hidden = true;
            return;
        }
        toolbar.hidden = false;
        var width = toolbar.offsetWidth;
        var height = toolbar.offsetHeight;
        var page = document.documentElement;
        // Below the words, clear of the phone's own copy and paste handles; above them when there is no room below.
        var top = rect.bottom + (coarse ? 38 : 8);
        if (top + height > page.clientHeight - 8) {
            top = Math.max(8, state.range.getBoundingClientRect().top - height - (coarse ? 52 : 8));
        }
        var left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), page.clientWidth - width - 8);
        toolbar.style.top = Math.round(top) + 'px';
        toolbar.style.left = Math.round(Math.max(8, left)) + 'px';
    }
    function readSelection() {
        var selection = window.getSelection ? window.getSelection() : null;
        if (state.pressing || !selection || selection.isCollapsed || !selection.rangeCount) {
            if (!state.pressing) {
                hideToolbar();
            }
            return;
        }
        var range = selection.getRangeAt(0);
        var holder = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentNode;
        var words = selection.toString().trim();
        // Only words in the lesson: not Sol's own panel, and not something the student is typing.
        if (!holder || !region.contains(holder) || root.contains(holder) || words.length < 2 ||
                (holder.closest && holder.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], .editor_atto, .tox'))) {
            hideToolbar();
            return;
        }
        state.selection = words;
        state.range = range.cloneRange();
        place();
    }
    var selectionTimer = 0;
    document.addEventListener('selectionchange', function () {
        clearTimeout(selectionTimer);
        selectionTimer = setTimeout(readSelection, coarse ? 450 : 200);
    });
    document.addEventListener('pointerdown', function (event) {
        if (!toolbar.contains(event.target)) {
            state.pressing = true;
            toolbar.hidden = true;
        }
    }, true);
    ['pointerup', 'pointercancel'].forEach(function (type) {
        document.addEventListener(type, function () {
            if (state.pressing) {
                state.pressing = false;
                clearTimeout(selectionTimer);
                selectionTimer = setTimeout(readSelection, 60);
            }
        }, true);
    });
    var moving = false;
    function follow() {
        if (state.range && !moving) {
            moving = true;
            (window.requestAnimationFrame || setTimeout)(function () {
                moving = false;
                place();
            });
        }
    }
    window.addEventListener('scroll', follow, true);

    // Keep the panel inside the part of the screen the keyboard leaves free.
    function fit() {
        var view = window.visualViewport;
        if (view) {
            root.style.setProperty('--ignite-sol-height', Math.round(view.height) + 'px');
            root.style.setProperty('--ignite-sol-top', Math.round(view.offsetTop) + 'px');
        }
        // Moodle's round help button sits in the same corner on wide screens. Stay above it when it is there.
        var corner = document.querySelector('.btn-footer-popover');
        root.classList.toggle('ignite-sol-low', !corner || !corner.getClientRects().length);
        follow();
    }
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', fit);
        window.visualViewport.addEventListener('scroll', fit);
    }
    window.addEventListener('resize', fit);
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            if (!toolbar.hidden) {
                hideToolbar();
            } else if (state.open && !helpCard.hidden && helpCard.contains(document.activeElement)) {
                helpCard.hidden = true;
                foot.querySelector('button').focus();
            } else if (state.open && panel.contains(document.activeElement)) {
                close(true);
            }
        }
    });

    document.body.appendChild(root);
    fit();
})();