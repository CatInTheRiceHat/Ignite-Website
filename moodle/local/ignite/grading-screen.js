// Puts Moodle's grading screen in a clearer order. See classes/grading_screen.php. Every score, comment and button is Moodle's own
// field moved to a new place, so Moodle checks and saves it as always. Feedback is written in a plain box and handed to Moodle's field.
(() => {
    const source = document.getElementById('ignite-gs-data');
    if (!source) {
        return;
    }
    const data = JSON.parse(source.textContent);
    const text = data.text;
    const one = (selector, within = document) => within.querySelector(selector);
    const all = (selector, within = document) => [...within.querySelectorAll(selector)];
    const make = (tag, name = '', ...inside) => {
        const node = document.createElement(tag);
        if (name) {
            node.className = name;
        }
        node.append(...inside);
        return node;
    };
    const link = (to) => {
        const node = make('a', '', to.text);
        node.href = to.url;
        return node;
    };
    const words = (node) => (node ? node.textContent.replace(/\s+/g, ' ').trim() : '');
    const hide = (node) => node && node.classList.add('ignite-gs__moodle');
    const parse = (html) => new DOMParser().parseFromString(html, 'text/html').body;
    // "12.5" and "12,5" are both numbers here. Null for anything else.
    const number = (value) => (/^\s*\d+([.,]\d*)?\s*$/.test(value) ? Number(value.replace(',', '.')) : null);
    const short = (value) => String(Math.round(value * 100) / 100);
    // What Sol told each student, by the student's id, to read while the box holds a person's own words.
    const said = {};

    /** Feedback typed as plain paragraphs, as text for the box. Null when it holds more than that, such as a list or a link. */
    const plain = (html) => {
        const body = parse(html);
        if (all('*', body).some((node) => !['P', 'BR'].includes(node.tagName))) {
            return null;
        }
        return [...body.childNodes].map((node) => {
            const lines = [''];
            const read = (part) => {
                if (part.nodeName === 'BR') {
                    lines.push('');
                } else if (part.nodeType === Node.TEXT_NODE) {
                    lines[lines.length - 1] += part.textContent;
                } else {
                    part.childNodes.forEach(read);
                }
            };
            read(node);
            return lines.map((line) => line.replace(/\s+/g, ' ').trim()).join('\n').trim();
        }).filter(Boolean).join('\n\n');
    };
    /** And back: a blank line starts a paragraph. */
    const html = (value) => value.trim().split(/\n\s*\n/).filter((part) => part.trim()).map((part) => {
        const paragraph = make('p');
        part.trim().split('\n').forEach((line, index) => paragraph.append(...(index ? [make('br')] : []), line.trim()));
        return paragraph.outerHTML;
    }).join('');

    /** Sol's feedback to read: its words only, without the lines and the button that are there for the student. */
    const sol = (content) => {
        const body = parse(content);
        all('p', body).filter((part) => data.sol.includes(words(part)) || one('a', part)).forEach((part) => part.remove());
        const copy = (from, to) => {
            from.childNodes.forEach((node) => {
                if (node.nodeType === Node.TEXT_NODE) {
                    to.append(node.textContent);
                } else if (['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'UL', 'OL', 'LI'].includes(node.tagName)) {
                    to.append(copy(node, make(node.tagName.toLowerCase())));
                } else if (node.nodeType === Node.ELEMENT_NODE && !['SCRIPT', 'STYLE'].includes(node.tagName)) {
                    copy(node, to);
                }
            });
            return to;
        };
        return copy(body, make('div'));
    };

    const fold = (title, inside) => make('details', 'ignite-gs__fold', make('summary', '', title), inside);
    const user = () => (one('[data-region="user-info"]') || {dataset: {}}).dataset.userid || '';

    /** The bar at the top: the way back, whose work this is, and why a person is asked to grade it. */
    const top = () => {
        const info = one('[data-region="assignment-info"]');
        if (info && !one('.ignite-gs__back', info)) {
            info.prepend(make('div', 'ignite-gs__back', link({url: data.back.url, text: '← ' + data.back.text}), link(data.work)));
        }
        const who = one('[data-region="user-info"] h4');
        // With nobody to show, Moodle's filters come back, because one of them may be the reason.
        document.body.classList.toggle('ignite-gs--nobody', !who && !!one('[data-region="user-info"] h3'));
        const name = who && (one('a', who) || who);
        if (name && !name.classList.contains('ignite-gs__who')) {
            name.classList.add('ignite-gs__who');
            const why = data.why[user()];
            if (why) {
                name.classList.add('ignite-gs__who--why');
                name.append(make('span', 'ignite-gs__why', why));
            }
        }
    };

    const buttons = () => {
        const form = one('[data-region="grading-actions-form"]');
        if (!form) {
            return;
        }
        [['savechanges', text.save], ['saveandshownext', text.savenext]].forEach(([name, label]) => {
            const button = one('[name="' + name + '"]', form);
            if (button) {
                button.textContent = label;
            }
        });
        const notify = one('[name="sendstudentnotifications"]', form);
        const label = notify && notify.closest('label');
        if (label) {
            [...label.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).forEach((node) => node.remove());
            label.prepend(text.tell + ' ');
        }
        // Once it is graded, the reason no longer holds.
        form.addEventListener('click', (event) => {
            if (event.target.closest('[name="savechanges"], [name="saveandshownext"]')) {
                delete data.why[user()];
            }
        });
    };

    /** What was handed in: each file with its date. Typed answers, late notes and comments stay Moodle's own. */
    const handed = (region) => {
        const status = one('.submissionstatustable', region);
        if (!status) {
            return;
        }
        const box = make('div', 'ignite-gs__handed', make('h3', '', text.handed));
        const files = one('.assignsubmission_file', status);
        const links = files ? all('.fileuploadsubmission a[href*="pluginfile.php"]', files) : [];
        links.forEach((file) => {
            const time = words(one('.fileuploadsubmissiontime', file.closest('.fileuploadsubmission').parentNode));
            const date = time.match(/^(\d+) (\p{L}+) (\d{4}), (.+)$/u);
            const open = link({url: file.href, text: words(file)});
            open.target = '_blank';
            box.append(make('div', 'ignite-gs__file', open, make('span', '', !date ? time
                : date[2] + ' ' + date[1] + (Number(date[3]) === new Date().getFullYear() ? '' : ', ' + date[3]) + ', ' + date[4])));
        });
        if (links.length) {
            hide(files);
        }
        hide(one(':scope > h3', status));
        all('.submissionstatussubmitted, .submissiongraded, .submissionnotgraded, .submissioneditable, .submissionnoteditable, .earlysubmission',
            status).forEach(hide);
        const count = one('.assignsubmission_comments .comment-link-count', status);
        if (count && words(count) === '0') {
            hide(count.closest('.assignsubmission_comments'));
        }
        status.before(box);
    };

    /** One row: its name, the score, what to look for, and a comment that opens when it is needed. */
    const row = ({name, what, input, of, remark}) => {
        const label = make('label', '', input);
        if (of) {
            label.append(' ' + text.of.replace('{max}', short(of)));
            input.inputMode = 'decimal';
            input.dataset.of = of;
        }
        input.classList.add('ignite-gs__input');
        input.removeAttribute('aria-labelledby');
        input.setAttribute('aria-label', text.scorefor.replace('{name}', name));
        const box = make('div', 'ignite-gs__score', make('div', 'ignite-gs__top', make('strong', '', name), label));
        if (what) {
            box.append(make('p', '', what));
        }
        if (remark) {
            const note = make('details', '', make('summary', '', text.comment), remark);
            note.open = remark.value.trim() !== '';
            remark.rows = 2;
            remark.removeAttribute('aria-labelledby');
            remark.setAttribute('aria-label', text.commenton.replace('{name}', name));
            box.append(note);
        }
        return box;
    };

    /** The scores Moodle asks for: a marking guide's rows or one number. Null for a rubric or a locked grade, which stay Moodle's. */
    const scores = (form) => {
        const guide = one('.gradingform_guide', form);
        const single = one('#fitem_id_grade :is(input[type="text"], select)[name="grade"]:not([disabled])', form);
        const rows = guide ? all('tr.criterion', guide).map((line) => ({
            name: words(one('.criterionshortname', line)), what: words(one('.criteriondescription', line)),
            more: words(one('.criteriondescriptionmarkers', line)), input: one('td.score input[type="text"]', line),
            of: number(words(one('td.score > div', line)).replace('/', '')), remark: one('td.remark textarea', line)})) : [];
        if (guide ? !rows.length || rows.some((line) => !line.input || !line.of) : !single) {
            return null;
        }
        const box = make('div', 'ignite-gs__scores', ...(guide ? [make('h3', '', text.scores)] : []));
        box.classList.toggle('ignite-gs__scores--one', !guide);
        const parts = [box];
        const wrong = words(one(guide ? '.gradingform_guide-error' : '#id_error_grade', form));
        if (wrong) {
            const note = make('p', 'ignite-gs__wrong', wrong);
            note.setAttribute('role', 'alert');
            box.append(note);
        }
        let max = data.max;
        if (guide) {
            max = rows.reduce((sum, line) => sum + line.of, 0);
            // What staff should look for often repeats what the student reads. Only the rest is shown, once if it is the same for every row.
            const extra = rows.map((line) => (line.more.startsWith(line.what) ? line.more.slice(line.what.length).trim() : line.more));
            const same = extra.every((part) => part === extra[0]);
            const how = [words(one('.gradingform_guide-description', form)),
                ...(same ? [extra[0]] : extra.map((part, index) => part && rows[index].name + ': ' + part))].filter(Boolean);
            if (how.length) {
                parts.unshift(fold(text.how, make('div', '', ...how.map((part) => make('p', '', part)))));
            }
            rows.forEach((line) => box.append(row(line)));
        } else {
            // "62.00" is 62.
            single.value = single.tagName === 'SELECT' ? single.value : single.value.replace(/([.,]\d*?)0+$/, '$1').replace(/[.,]$/, '');
            box.append(row({name: text.score, what: '', input: single, of: single.tagName === 'SELECT' ? 0 : data.max, remark: null}));
        }
        const needed = data.topass > 0 && data.max > 0 ? Math.ceil(data.topass / data.max * max * 100) / 100 : 0;
        const inputs = all('input[data-of]', box);
        if (inputs.length) {
            const total = make('div');
            const pass = make('span');
            const bar = make('div', 'ignite-gs__total', total, pass);
            const add = () => {
                const sum = inputs.reduce((so, input) => so + (number(input.value) || 0), 0);
                const passed = needed > 0 && sum >= needed;
                const [before, after] = text.total.replace('{max}', short(max)).split('{sum}');
                total.replaceChildren(before, make('b', '', short(sum)), after || '');
                pass.textContent = passed ? text.pass : (needed ? text.topass.replace('{score}', short(needed)) : '');
                bar.classList.toggle('ignite-gs__total--pass', passed);
            };
            inputs.forEach((input) => input.addEventListener('input', () => {
                const value = number(input.value);
                if (value === null) {
                    input.value = input.value.replace(/[^\d.,]/g, '');
                } else if (value > Number(input.dataset.of)) {
                    input.value = short(Number(input.dataset.of));
                }
                add();
            }));
            add();
            // One number is its own total, so then the bar is only there to say what a pass is.
            if (guide || needed) {
                box.append(bar);
            }
        }
        ['#fitem_id_advancedgrading', '#fitem_id_grade'].forEach((selector) => hide(one(selector, form)));
        return parts;
    };

    /** A plain box for feedback. Null when a person's feedback has more than plain words in it: that stays in Moodle's editor. */
    const feedback = (area, fromSol) => {
        const format = one('[name="assignfeedbackcomments_editor[format]"]', area.form);
        const before = area.value;
        const start = fromSol ? '' : plain(before);
        if (start === null || (before.trim() !== '' && format && format.value !== '1')) {
            return null;
        }
        const box = make('textarea', 'ignite-gs__say', start);
        box.rows = 6;
        box.placeholder = text.hint;
        box.setAttribute('aria-label', text.feedback);
        // Moodle reads this field instead of its editor's. It changes only when the box does, so feedback nobody touched stays as it is.
        const field = make('input');
        field.type = 'hidden';
        field.name = area.name;
        field.value = before;
        area.removeAttribute('name');
        box.addEventListener('input', () => {
            field.value = fromSol && box.value.trim() === '' ? before : html(box.value);
        });
        return make('div', 'ignite-gs__feedback', make('h3', '', text.feedback), box, ...(fromSol ? [make('p', '', text.keep)] : []), field);
    };

    const panel = () => {
        const region = one('[data-region="grade"]');
        const form = region && one('form.gradeform', region);
        const body = form && one('#id_gradeheadercontainer', form);
        if (!body || form.dataset.igniteGs) {
            return;
        }
        form.dataset.igniteGs = '1';
        const area = one('textarea[name="assignfeedbackcomments_editor[text]"]', form);
        const fromSol = !!(area && data.sol.length && words(parse(area.value)).includes(data.sol[0]));
        if (fromSol) {
            said[user()] = area.value;
        }
        handed(region);
        const first = make('div');
        if (said[user()]) {
            first.append(fold(text.solsaid, sol(said[user()])));
        }
        const marks = scores(form);
        const asks = one('#fitem_id_advancedgrading, #fitem_id_grade', form);
        if (marks) {
            first.append(...marks);
        } else if (asks) {
            first.append(make('h3', '', text.scores));
        }
        // The grade in the gradebook only adds something where the score itself cannot be changed here.
        if (marks || !asks) {
            hide(one('#fitem_id_currentgrade', form));
        }
        body.prepend(first);
        const say = area && feedback(area, fromSol);
        if (say) {
            const editor = area.closest('.fitem');
            editor.before(say);
            hide(editor);
        }
        hide(one('#id_gradeheader > .d-flex', form));
        // The document is already open beside this, so the link to it is not needed.
        if (one('[data-region="review-panel"]')) {
            hide(one('#fitem_id_editpdf', form));
        }
    };

    // Moodle draws the student's name and the form again for every student and after every save.
    const safely = (work) => {
        try {
            work();
        } catch (problem) {
            window.console.error('Ignite grading screen', problem);
        }
    };
    const go = () => [top, panel].forEach(safely);
    ['[data-region="user-info"]', '[data-region="grade"]'].map((selector) => one(selector)).filter(Boolean)
        .forEach((region) => new MutationObserver(go).observe(region, {childList: true, subtree: true}));
    safely(buttons);
    go();
})();