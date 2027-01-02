// The Try It questions inside a lesson. In a text they stand in it, each after the passage it belongs to. Under a
// Google slideshow the question of a slide shows once the learner gets there, which is why the slideshow has our own buttons:
// a page cannot see which slide Google's are on.
(function() {
    var data = JSON.parse(document.getElementById('ignite-questions').textContent), text = data.text, number = 0;
    var make = function(tag, name, words) {
        var node = document.createElement(tag);
        if (name) { node.className = name; }
        if (words !== undefined) { node.textContent = words; }
        return node;
    };
    var button = function(name, words, press) {
        var node = make('button', name, words);
        node.type = 'button';
        node.addEventListener('click', press);
        return node;
    };

    // Scrolls no more than it takes.
    var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    var reveal = function(node) { node.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); };

    /** One question: pick one, pick all the right ones, or tap in order. Calls done() once it is answered right. */
    var one = function(question, done) {
        var piece = make('div', 'ignite-try__one is-' + question.kind), list = make('div', 'ignite-try__choices');
        var ask = make('p', 'ignite-try__ask', question.ask), say = make('div', 'ignite-try__say');
        var picked = [], over = false, again = false, check = null;
        ask.id = 'ignite-try-ask-' + (++number);
        ask.tabIndex = -1;
        list.setAttribute('role', 'group');
        list.setAttribute('aria-labelledby', ask.id);
        say.setAttribute('aria-live', 'polite');

        var tell = function(good, lines) {
            say.replaceChildren(make('strong', '', good ? text.right : text.wrong));
            lines.forEach(function(line) { say.appendChild(make('p', '', line)); });
            say.className = 'ignite-try__say ' + (good ? 'is-right' : 'is-wrong');
            reveal(say);
        };
        var mark = function(choice, good) {
            choice.button.classList.add(good ? 'is-right' : 'is-wrong');
            if (question.kind !== 'order') { choice.sign.textContent = good ? '✓' : '✗'; }
        };
        var clear = function() {
            choices.forEach(function(choice) {
                var at = picked.indexOf(choice);
                choice.button.classList.remove('is-right', 'is-wrong');
                choice.button.setAttribute('aria-pressed', String(at !== -1));
                choice.sign.textContent = at === -1 ? '' : question.kind === 'order' ? String(at + 1) : question.kind === 'all' ? '✓' : '';
            });
            say.replaceChildren();
            say.className = 'ignite-try__say';
            if (check) { check.disabled = question.kind === 'order' ? picked.length < choices.length : !picked.length; }
        };
        var finish = function() {
            over = true;
            tell(true, [question.why]);
            choices.forEach(function(choice) { choice.button.setAttribute('aria-disabled', 'true'); });
            piece.classList.add('is-done');
            if (check) { check.remove(); }
            done();
        };
        var choices = question.choices.map(function(choice) {
            var one = { sign: make('span', 'ignite-try__sign'), right: !!choice.right, place: choice.place, why: choice.why };
            one.sign.setAttribute('aria-hidden', 'true');
            one.sign.setAttribute('translate', 'no');
            one.button = button('ignite-try__choice', undefined, function() {
                if (over) { return; }
                if (question.kind === 'one') {
                    picked = [one];
                    clear();
                    mark(one, one.right);
                    if (one.right) { finish(); } else { tell(false, [one.why]); }
                    return;
                }
                // After a wrong order the next tap is the first one again.
                if (again) { again = false; picked = []; }
                var at = picked.indexOf(one);
                if (at === -1) { picked.push(one); } else { picked.splice(at, 1); }
                clear();
            });
            one.button.append(one.sign, make('span', '', choice.text));
            list.appendChild(one.button);
            return one;
        });
        piece.append(ask);
        if (question.code) {
            var code = make('pre', 'ignite-try__code', question.code);
            code.setAttribute('translate', 'no');
            piece.appendChild(code);
        }
        if (question.kind !== 'one') {
            piece.appendChild(make('p', 'ignite-try__how', question.kind === 'all' ? text.all : text.order));
            check = button('btn btn-primary ignite-try__check', text.check, function() {
                // Checking again takes a change first.
                check.disabled = true;
                if (question.kind === 'order') {
                    picked.forEach(function(choice, at) { mark(choice, choice.place === at + 1); });
                    if (picked.every(function(choice, at) { return choice.place === at + 1; })) { finish(); } else { again = true; tell(false, [question.hint]); }
                    return;
                }
                var wrong = picked.filter(function(choice) { return !choice.right; });
                var more = choices.some(function(choice) { return choice.right && picked.indexOf(choice) === -1; });
                picked.forEach(function(choice) { mark(choice, choice.right); });
                if (!wrong.length && !more) { finish(); return; }
                tell(false, wrong.map(function(choice) { return choice.why; }).concat(more ? [text.more] : []));
            });
        }
        piece.append(list, say);
        clear();
        return { piece: piece, ask: ask, check: check };
    };

    /** A box with a few questions, one at a time. Each can be skipped. */
    var box = function(questions) {
        var card = make('section', 'ignite-try'), head = make('div', 'ignite-try__head'), title = make('h3', 'ignite-try__title', text.title);
        var count = make('span', 'ignite-try__count'), room = make('div'), foot = make('div', 'ignite-try__foot');
        title.id = 'ignite-try-' + (++number);
        card.setAttribute('aria-labelledby', title.id);
        head.append(title, count);
        card.append(head, room, foot);
        var show = function(at, moved) {
            var last = at === questions.length - 1, on = function() { show(at + 1, true); };
            var now = one(questions[at], function() {
                foot.replaceChildren.apply(foot, last ? [] : [button('btn btn-primary', text.on, on)]);
                if (!last) { reveal(foot); }
            });
            count.textContent = questions.length > 1 ? text.part.replace('{number}', at + 1).replace('{total}', questions.length) : '';
            room.replaceChildren(now.piece);
            foot.replaceChildren.apply(foot, (now.check ? [now.check] : []).concat(last ? [] : [button('ignite-try__skip', text.skip, on)]));
            if (moved) {
                // The button that was pressed is gone, so whoever goes by keyboard or screen reader starts at the new question.
                now.ask.focus({ preventScroll: true });
                reveal(card);
            }
        };
        show(0, false);
        return card;
    };

    // Lists, tables and the like stay whole, so a box goes after them.
    var whole = 'ul, ol, dl, table, figure, blockquote, details, pre, h1, h2, h3, h4, h5, h6';
    var letters = function(words) { return words.replace(/\s|\uFE0F|\p{Extended_Pictographic}/gu, ''); };

    /** Puts a box after the passage that ends with these words. Without words, or where they are gone, it goes at the end. */
    var place = function(within, set) {
        // Moodle makes links out of lesson names in a sentence, so the words can be spread over several pieces of text.
        var walker = document.createTreeWalker(within, NodeFilter.SHOW_TEXT), read = '', ends = [], node, card = box(set.questions);
        while ((node = walker.nextNode())) {
            if (node.parentNode.closest('.ignite-try, script, style')) { continue; }
            read += letters(node.data);
            ends.push([read.length, node]);
        }
        var found = set.after ? read.indexOf(letters(set.after)) : -1, end = found + letters(set.after || '').length;
        var last = found === -1 ? null : ends.filter(function(piece) { return piece[0] >= end; })[0][1], passage = null, up;
        if (!last) { within.appendChild(card); return; }
        for (up = last.parentNode; up !== within; up = up.parentNode) {
            if (up.matches(whole)) { passage = up; }
        }
        if (!passage) {
            passage = last.parentNode;
            while (passage !== within && !passage.matches('p, div, section, article')) { passage = passage.parentNode; }
            // Long readers keep many paragraphs in one, with empty lines between them. The box goes inside it: translate.js files
            // such a paragraph as one piece, so it must not be split.
            while (last.parentNode !== passage) { last = last.parentNode; }
            while (last.nextSibling && last.nextSibling.nodeName !== 'BR' && !(last.nextSibling.matches && last.nextSibling.matches('p, div, section, ' + whole))) { last = last.nextSibling; }
            if (passage === within || (last.nextSibling && passage.querySelector('br'))) {
                last.after(card);
                while (card.nextSibling && (card.nextSibling.nodeName === 'BR' || (card.nextSibling.nodeType === 3 && !card.nextSibling.data.trim()))) { card.nextSibling.remove(); }
                return;
            }
        }
        // Things that stand side by side stay so.
        while (passage.parentNode !== within && /flex|grid/.test(getComputedStyle(passage.parentNode).display)) { passage = passage.parentNode; }
        passage.after(card);
    };

    /** The slideshow with our buttons, and under it the questions of the slide. */
    var slideshow = function(frame) {
        var slides = data.slides, at = 0, shown = -1, ready = false, wanted = null, seen = {};
        var show = make('div', 'ignite-show'), stage = make('div', 'ignite-show__stage'), cover = make('div', 'ignite-show__cover');
        var bar = make('div', 'ignite-show__bar'), count = make('span', 'ignite-show__count'), extra = make('p', 'ignite-show__link'), under = make('div', 'ignite-show__ask');
        var deck = function() { return (/\/presentation\/d\/([\w-]+)/.exec(frame.src) || [])[1]; }, current = deck();
        var address = function(slide) { return 'https://docs.google.com/presentation/d/' + current + '/embed?rm=minimal&slide=id.' + slides[slide]; };
        var cards = data.sets.map(function(set) { return { at: slides.indexOf(set.slide), card: box(set.questions) }; });

        // Google writes the slide it is on into its own address, so only a move from there to the next one goes without loading
        // the slideshow again. One move at a time, for quick presses.
        var move = function() {
            if (!ready || wanted === null) { return; }
            var from = shown;
            ready = false;
            shown = wanted;
            wanted = null;
            frame.contentWindow.location.replace(address(from) + '#slide=id.' + slides[shown]);
            setTimeout(function() { ready = true; move(); }, 150);
        };
        var load = function() {
            ready = false;
            wanted = null;
            shown = at;
            frame.src = address(at);
        };
        var go = function(slide) {
            if (slide < 0 || slide >= slides.length || slide === at) { return; }
            at = slide;
            wanted = slide;
            move();
            draw();
            var card = cards.filter(function(one) { return one.at === at; })[0];
            if (card && !seen[at]) { seen[at] = true; reveal(card.card); } else { reveal(stage); }
        };
        var draw = function() {
            var due = cards.filter(function(one) { return one.at <= at; }).pop(), link = data.links[slides[at]];
            count.textContent = text.slide.replace('{number}', at + 1).replace('{total}', slides.length);
            back.disabled = at === 0;
            next.disabled = at === slides.length - 1;
            if (under.firstChild !== (due ? due.card : null)) { under.replaceChildren.apply(under, due ? [due.card] : []); }
            extra.replaceChildren();
            if (link) {
                var open = make('a', 'btn btn-outline-primary', link.text);
                open.href = link.url;
                open.target = '_blank';
                open.rel = 'noopener';
                extra.appendChild(open);
            }
        };
        var back = button('btn btn-outline-primary', text.back, function() { go(at - 1); });
        var next = button('btn btn-primary', text.next, function() { go(at + 1); });
        count.setAttribute('aria-live', 'polite');
        cover.addEventListener('click', function() { go(at + 1); });
        frame.tabIndex = -1;
        frame.before(show);
        stage.append(frame, cover);
        bar.append(back, count, next);
        show.append(stage, bar, extra, under);
        if (show.requestFullscreen) {
            bar.appendChild(button('ignite-show__full', text.full, function() {
                if (document.fullscreenElement) { document.exitFullscreen(); } else { show.requestFullscreen(); }
            }));
        }
        frame.addEventListener('load', function() { setTimeout(function() { ready = true; move(); }, 400); });
        // The site's script for translated files swaps in the copy in the learner's language: same slides, same place.
        new MutationObserver(function() {
            if (deck() && deck() !== current) { current = deck(); load(); }
        }).observe(frame, { attributes: true, attributeFilter: ['src'] });
        load();
        draw();
    };

    // The text of a book, a lesson or a page. A file has no text here, so its questions stand under the link to it.
    var reader = document.querySelector('#mod_book-chapter > .no-overflow, #mod_book-chapter, [role="main"] > .contents > .no-overflow, [role="main"] > .generalbox > .no-overflow');
    var frame = document.querySelector('.ignite-slides'), file = document.querySelector('.resourceworkaround');
    if (frame && data.slides) {
        slideshow(frame);
    } else if (data.blocks) {
        // Some courses have their lessons on the course page itself.
        Object.keys(data.blocks).forEach(function(id) {
            var block = document.querySelector('#module-' + id + ' .activity-altcontent .no-overflow .no-overflow, #module-' + id + ' .activity-altcontent .no-overflow');
            if (block) { data.blocks[id].forEach(function(set) { place(block, set); }); }
        });
    } else if (reader) {
        data.sets.forEach(function(set) { place(reader, set); });
    } else if (file) {
        data.sets.slice().reverse().forEach(function(set) { file.after(box(set.questions)); });
    }
})();
