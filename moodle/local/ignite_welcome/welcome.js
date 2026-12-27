// The welcome screen on a person's first visit to Home, then a tour of the fuse, badges, Courses, Campfire, Matches, Shop and Sol.
(function () {
    'use strict';
    var source = document.getElementById('ignite-welcome-data');
    if (!source || window.igniteWelcome) { return; }
    window.igniteWelcome = true;

    var data = JSON.parse(source.textContent), words = data.words;
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var TABS = { courses: 'local_ignite_explore', campfire: 'local_ignite_passport', matches: 'local_ignite_torchboard', shop: 'local_ignite_shop', sol: 'usermenu' };
    var SVG = 'http://www.w3.org/2000/svg';
    var asleep = [];

    function make(tag, cls, text) {
        var node = document.createElement(tag);
        if (cls) { node.className = cls; }
        if (text) { node.textContent = text; }
        return node;
    }
    function button(text, cls, action) {
        var node = make('button', cls, text);
        node.type = 'button';
        node.addEventListener('click', action);
        return node;
    }
    function shown(node) {
        if (!node) { return false; }
        var box = node.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== 'hidden';
    }

    // While the welcome is up, the page behind it takes no clicks and no keyboard focus.
    function sleep() {
        Array.prototype.forEach.call(document.body.children, function (node) {
            if (!node.inert && !/^(SCRIPT|STYLE|LINK)$/.test(node.tagName)) { node.inert = true; asleep.push(node); }
        });
    }
    function wake() {
        asleep.forEach(function (node) { node.inert = false; });
        asleep = [];
    }

    // Finished or skipped: not shown again, on any device.
    function save() {
        fetch(data.service + '?sesskey=' + encodeURIComponent(data.sesskey) + '&info=core_user_set_user_preferences', {
            method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify([{ index: 0, methodname: 'core_user_set_user_preferences',
                args: { preferences: [{ name: data.done, value: '1' }] } }])
        }).catch(function () { /* It shows again next time, which is the safe way to be wrong. */ });
    }

    // Orange confetti: two bursts from the bottom corners and a shower from the top, over in a few seconds.
    function confetti(canvas) {
        var pen = canvas.getContext('2d'), colours = ['#f07b2a', '#ff9440', '#ffb066', '#ffc994', '#d46a20'];
        var bits = [], wide, high, last = 0, frame = 0;
        function size() {
            var scale = Math.min(window.devicePixelRatio || 1, 2);
            wide = canvas.clientWidth; high = canvas.clientHeight;
            canvas.width = wide * scale; canvas.height = high * scale;
            pen.setTransform(scale, 0, 0, scale, 0, 0);
        }
        function between(low, top) { return low + Math.random() * (top - low); }
        function bit(x, y, vx, vy, wait) {
            bits.push({ x: x, y: y, vx: vx, vy: vy, wait: wait, w: between(7, 12), h: between(10, 18), round: Math.random() < .25,
                turn: between(0, 6.3), spin: between(-5, 5), flip: between(0, 6.3), flap: between(4, 9), sway: between(0, 6.3),
                colour: colours[Math.floor(Math.random() * colours.length)] });
        }
        function draw(b) {
            pen.save();
            pen.translate(b.x, b.y);
            pen.rotate(b.turn);
            pen.scale(1, Math.max(.15, Math.abs(Math.cos(b.flip))));
            pen.fillStyle = b.colour;
            if (b.round) { pen.beginPath(); pen.arc(0, 0, b.w / 2, 0, 6.3); pen.fill(); }
            else { pen.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); }
            pen.restore();
        }
        function step(now) {
            var gap = Math.min((now - (last || now)) / 1000, .05), left = false;
            last = now;
            pen.clearRect(0, 0, wide, high);
            bits.forEach(function (b) {
                if (b.wait > 0) { b.wait -= gap; left = true; return; }
                if (b.y > high + 30) { return; }
                left = true;
                b.vx *= 1 - 1.1 * gap;
                b.vy = Math.min(b.vy + 620 * gap, 190 + b.h * 6);
                b.sway += 2.4 * gap;
                b.x += (b.vx + Math.sin(b.sway) * 34) * gap;
                b.y += b.vy * gap;
                b.turn += b.spin * gap;
                b.flip += b.flap * gap;
                draw(b);
            });
            frame = left ? requestAnimationFrame(step) : 0;
        }
        size();
        window.addEventListener('resize', size);
        var many = wide < 768 ? .55 : 1, i;
        if (still) {
            // Someone who asked for less motion gets the confetti lying still.
            for (i = 0; i < 90 * many; i++) { bit(between(0, wide), between(0, high), 0, 0, 0); }
            bits.forEach(draw);
        } else {
            for (i = 0; i < 70 * many; i++) {
                bit(-10, high * .85, between(.25, 1) * Math.min(wide, 1300) * .95, -between(.55, 1.1) * Math.min(high, 1000) * 1.15, between(0, .25));
                bit(wide + 10, high * .85, -between(.25, 1) * Math.min(wide, 1300) * .95, -between(.55, 1.1) * Math.min(high, 1000) * 1.15, between(0, .25));
            }
            for (i = 0; i < 130 * many; i++) { bit(between(0, wide), -20, between(-30, 30), between(60, 160), between(.2, 4)); }
            frame = requestAnimationFrame(step);
        }
        return function () { cancelAnimationFrame(frame); window.removeEventListener('resize', size); };
    }

    function mix(from, to, part) { return from + (to - from) * part; }
    // Moves something from 0 to 1, gently at both ends, and takes over from the movement before it.
    function animate(time, before, step) {
        var run = { on: true }, began = 0;
        if (before) { before.on = false; }
        function frame(now) {
            if (!run.on) { return; }
            began = began || now;
            var part = Math.min(1, (now - began) / time);
            run.on = part < 1;
            step(part < .5 ? 4 * part * part * part : 1 - Math.pow(2 - 2 * part, 3) / 2);
            if (run.on) { requestAnimationFrame(frame); }
        }
        if (still) { run.on = false; step(1); } else { requestAnimationFrame(frame); }
        return run;
    }
    // What scrolls is the window or Moodle's page box inside it, depending on the theme's styles.
    function scroller() {
        var page = document.getElementById('page');
        return page && /auto|scroll/.test(getComputedStyle(page).overflowY) ? page : document.scrollingElement;
    }
    // Each move is made at once: the site's own smooth scrolling would lag behind the glide.
    function scroll(top) { scroller().scrollTo({ top: top, behavior: 'instant' }); }

    // The part of Home a step is about. On a phone the tabs are inside the menu, so the menu's button stands in for them.
    function part(key) {
        if (key === 'fuse') { return document.querySelector('.fuse-home'); }
        if (key === 'badge') { return document.querySelector('.fuse-badge'); }
        // The person's own picture, which opens their menu, is in the bar at every width.
        if (key === 'sol') { return document.querySelector('.usermenu #user-menu-toggle'); }
        var tab = document.querySelector('.primary-navigation [data-key="' + TABS[key] + '"] > a');
        if (shown(tab)) { return tab; }
        return [document.querySelector('.primary-navigation [data-region="morebutton"] > a'),
            document.querySelector('.navbar .navbar-toggler')].filter(shown)[0] || null;
    }

    // Calls back after a wait, unless the step has been left by then.
    function after(time, show, next) { setTimeout(function () { if (show.on) { next(); } }, still ? 0 : time); }
    function pop(node) {
        if (still || !node || !node.animate) { return; }
        node.animate([{ transform: 'scale(.5)' }, { transform: 'scale(1.14)', offset: .6 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
    }

    // A copy of a part of Home stands in for it while its preview plays, so the person's own fuse and badge are never touched.
    function standIn(node, show) {
        var copy = node.cloneNode(true), display = node.style.display;
        ['id', 'data-key', 'aria-labelledby'].forEach(function (name) {
            copy.removeAttribute(name);
            Array.prototype.forEach.call(copy.querySelectorAll('[' + name + ']'), function (inner) { inner.removeAttribute(name); });
        });
        copy.setAttribute('aria-hidden', 'true');
        node.parentNode.insertBefore(copy, node);
        node.style.display = 'none';
        show.undo = function () { copy.remove(); node.style.display = display; };
        return copy;
    }
    // The whole month's fuse burns down, setting off its three bombs. Home's own script draws the burn and the blasts.
    function burnFuse(node, show) {
        if (!window.igniteFuse || !node.dataset.marks || !node.dataset.drops) { return node; }
        var copy = standIn(node, show), marks = node.dataset.marks.split(',').map(Number), drops = node.dataset.drops.split(',').map(Number);
        var label = copy.querySelector('.fuse-home__eyebrow'), sum = copy.querySelector('.fuse__summary'), saved = 0;
        var ember = copy.querySelector('.fuse-chip image'), chip = ember && ember.closest('.fuse-chip').querySelector('strong');
        function tell(xp) {
            if (sum) { sum.textContent = sum.textContent.replace(/\d+/, xp); }
            if (chip) { chip.textContent = words.embers.replace('{n}', saved); }
        }
        if (label) {
            label.style.minHeight = label.offsetHeight + 'px';
            label.textContent = words.wholemonth;
        }
        drops.forEach(function (drop, n) { copy.setAttribute('data-boom' + (n + 1), words.boom.replace('{n}', drop)); });
        var fuse = window.igniteFuse(copy);
        fuse.show(0);
        tell(0);
        (function next(n) {
            // The fuse burns 900 ms for each award, so this makes every stretch of rope take a second and a half.
            copy.dataset.award = (marks[n] - (marks[n - 1] || 0)) * 900 / 1500;
            fuse.burn(marks[n], function () {
                if (!show.on) { return; }
                saved += drops[n];
                tell(marks[n]);
                if (n + 1 < marks.length) { after(800, show, function () { next(n + 1); }); }
            });
        })(0);
        return copy;
    }
    // The month's badge goes from dark to Bronze, Silver and Gold.
    function raiseBadge(node, show) {
        var copy = standIn(node, show), medals = copy.querySelectorAll('.fuse-medal'), grades = ['bronze', 'silver', 'gold'];
        var title = copy.querySelector('h3'), label = copy.querySelector('.fuse-badge__grade');
        if (title) { title.textContent = words.preview.replace('{title}', title.textContent); }
        copy.dataset.grade = 'none';
        Array.prototype.forEach.call(medals, function (medal) { medal.dataset.grade = ''; });
        (function next(n) {
            after(n ? 1100 : 500, show, function () {
                copy.dataset.grade = medals[n].dataset.grade = grades[n];
                if (label) { label.textContent = medals[n].querySelector('.fuse-medal__grade').textContent; }
                pop(copy.querySelector('.fuse-badge__art'));
                pop(medals[n].querySelector('.fuse-medal__disc'));
                if (n + 1 < Math.min(medals.length, grades.length)) { next(n + 1); }
            });
        })(0);
        return copy;
    }

    // A look inside a tab: a small picture of its page with up to three examples, which a camera moves in on one after the other.
    function look(step) {
        var box = make('div', 'iw-look iw-look--' + step.key), page = make('div', 'iw-page'), row = make('div', 'iw-row');
        var fires = [], sheets = [], camera = { on: false }, view = { s: 1, x: 0, y: 0 }, at = null;
        function picture(src, cls) {
            var node = make('img', cls);
            node.src = src;
            node.alt = '';
            return node;
        }
        if (step.look.back) { page.appendChild(picture(step.look.back, 'iw-back')); }
        page.appendChild(make('div', 'iw-page__title', step.title));
        step.look.items.forEach(function (item) {
            var node = make('div', 'iw-item'), note;
            row.appendChild(node);
            if (step.look.vote) {
                // A Match is a sheet of its own, under the pin.
                node = node.appendChild(make('div', 'iw-sheet'));
                sheets.push(node);
            }
            if (step.look.logs) {
                var fire = make('div', 'iw-fire');
                fire.appendChild(picture(item.image, 'iw-fire__flame'));
                fire.appendChild(picture(step.look.logs, 'iw-fire__logs'));
                fires.push(fire);
                node.appendChild(fire);
            } else {
                node.appendChild(picture(item.image, 'iw-item__photo'));
            }
            node.appendChild(make('strong', '', item.name));
            if (item.note) {
                note = make('span', '', item.note);
                if (step.look.icon) { note.insertBefore(picture(step.look.icon, 'iw-item__icon'), note.firstChild); }
                if (step.look.vote) { note.appendChild(make('b', 'iw-vote', step.look.vote)); }
                node.appendChild(note);
            }
        });
        page.appendChild(row);
        box.appendChild(page);

        // Where the camera stands to fill the box with one example, with all three, or with the whole page.
        function frame(node) {
            var w = box.clientWidth, h = box.clientHeight, size, x = 0, y = 0, inner = node;
            if (!node || !w || !h) { return { s: 1, x: 0, y: 0 }; }
            while (inner && inner !== page) { x += inner.offsetLeft; y += inner.offsetTop; inner = inner.offsetParent; }
            size = Math.max(1, Math.min(w * .94 / node.offsetWidth, h * .94 / node.offsetHeight));
            // The camera never looks past the edge of the page.
            return { s: size, x: Math.max(w - w * size, Math.min(0, w / 2 - (x + node.offsetWidth / 2) * size)),
                y: Math.max(h - h * size, Math.min(0, h / 2 - (y + node.offsetHeight / 2) * size)) };
        }
        function set(next) {
            view = next;
            page.style.transform = 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.s + ')';
        }
        function move(node, time, done) {
            var from = view;
            at = node;
            camera = animate(time, camera, function (part) {
                var to = frame(node);
                set({ s: mix(from.s, to.s, part), x: mix(from.x, to.x, part), y: mix(from.y, to.y, part) });
                if (part === 1 && done) { done(); }
            });
        }
        // The first Match ends: its white sheet fades into the navy vote on its entries, as on the real board.
        function turn() { sheets[0].classList.add('iw-sheet--vote'); }
        function burn(sizes) { fires.forEach(function (fire, n) { fire.style.setProperty('--size', sizes[n]); }); }
        return {
            box: box,
            fit: function (width, height) {
                // Everything on the page is measured in its letter size, so it keeps its proportions in any box.
                page.style.fontSize = Math.min(width / 28.5, height / 15) + 'px';
                if (!camera.on) { set(frame(at)); }
            },
            play: function (show) {
                var items = Array.prototype.slice.call(row.children);
                if (still) {
                    burn([1, 1, 1]);
                    at = row;
                    set(frame(row));
                    return;
                }
                // One example on its own is already large, so the whole page stays in view.
                if (items.length < 2) {
                    if (sheets.length) { after(1500, show, turn); }
                    return;
                }
                show.undo = function () { camera.on = false; };
                (function next(n) {
                    if (n < items.length) {
                        move(items[n], n ? 750 : 900, function () {
                            if (fires[n]) { fires[n].style.setProperty('--size', .85); }
                            if (sheets.length && !n) { after(900, show, turn); }
                            after(sheets.length && !n ? 3200 : fires[n] ? 1150 : 1000, show, function () { next(n + 1); });
                        });
                        return;
                    }
                    // The camera moves back out to all of them. The Campfires then race, and any of them can win.
                    move(row, 900);
                    if (fires.length) {
                        [[1, .6, .75], [.65, 1, .8], [.8, .7, 1], [.9, .9, .9]].forEach(function (sizes, turn) {
                            after(500 + turn * 1100, show, function () { burn(sizes); });
                        });
                    }
                })(0);
            }
        };
    }

    function tour() {
        var steps = data.steps.filter(function (step) { return shown(part(step.key)); });
        if (!steps.length) { finish(); return; }
        var at = 0, target = null, moving = { on: false };
        // What is playing for this step, and the look inside a tab that its card is showing.
        var show = { on: false }, inside = null, tall = 0;
        // Where the light and the card are now. The light opens in the middle of the window.
        var light = { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0 }, spot = null;

        // A dark screen with a soft lit hole over the part being explained.
        function draw(tag, attributes) {
            var node = document.createElementNS(SVG, tag);
            Object.keys(attributes).forEach(function (name) { node.setAttribute(name, attributes[name]); });
            return node;
        }
        var dim = draw('svg', { 'class': 'iw-dim', 'aria-hidden': 'true' }), defs = draw('defs', {});
        var soft = draw('filter', { id: 'iw-dim-soft', filterUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' });
        var mask = draw('mask', { id: 'iw-dim-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' });
        var hole = draw('rect', { fill: '#000', filter: 'url(#iw-dim-soft)' });
        soft.appendChild(draw('feGaussianBlur', { stdDeviation: 10 }));
        mask.appendChild(draw('rect', { width: '100%', height: '100%', fill: '#fff' }));
        mask.appendChild(hole);
        defs.appendChild(soft);
        defs.appendChild(mask);
        dim.appendChild(defs);
        dim.appendChild(draw('rect', { width: '100%', height: '100%', fill: '#0c1225', 'fill-opacity': '.74', mask: 'url(#iw-dim-mask)' }));

        var card = make('div', 'iw-card'), body = make('div', 'iw-card__in'), tip = make('div', 'iw-card__tip'), peek = make('div', 'iw-peek');
        var title = make('h2'), text = make('p'), row = make('div', 'iw-buttons');
        var next = button(words.next, 'iw-go', function () {
            if (at + 1 < steps.length) { go(at + 1); return; }
            end();
            // Someone who has no course yet goes on to the course list.
            if (data.courses) { location.assign(data.courses); }
        });
        var skip = button(words.skip, 'iw-quiet', end);
        card.setAttribute('role', 'dialog');
        card.setAttribute('aria-modal', 'true');
        card.setAttribute('aria-label', words.tour);
        title.tabIndex = -1;
        row.appendChild(next);
        row.appendChild(skip);
        peek.setAttribute('aria-hidden', 'true');
        [peek, title, text, row].forEach(function (node) { body.appendChild(node); });
        card.appendChild(tip);
        card.appendChild(body);
        // The pictures inside the tabs are fetched now, so they are there when their step comes.
        steps.forEach(function (step) {
            if (!step.look) { return; }
            [step.look.back, step.look.logs, step.look.icon].concat(step.look.items.map(function (item) { return item.image; })).forEach(function (src) {
                if (src) { new Image().src = src; }
            });
        });
        document.body.appendChild(dim);
        document.body.appendChild(card);

        // Where the page should be scrolled to for this step, and where the light and the card belong once it is there.
        function plan(stay) {
            var tab = TABS[steps[at].key], box = target.getBoundingClientRect(), pad = box.height < 90 ? 10 : 14, edge = 16, gap = pad + 12;
            var view = scroller(), now = view.scrollTop, to = now, most = view.scrollHeight - view.clientHeight;
            var bar = document.querySelector('.navbar.fixed-top'), sky = bar ? bar.getBoundingClientRect().bottom : 0;
            // The card's height once the look inside it is fully open.
            var height = card.offsetHeight - peek.offsetHeight + tall, foot = innerHeight - edge - height;
            if (!stay && !tab) {
                // The part and the card under it go to the middle of the window, or the part to the top when both do not fit.
                var start = sky + 24, spare = foot - start - box.height - gap;
                to = Math.max(0, Math.min(now + box.top - start - Math.max(0, spare / 2), most));
            }
            var y = box.top - (to - now), under = y + box.height + gap, top = under;
            // Under the part if it fits there, or else above it, or else at the foot of the screen.
            if (top > foot) { top = y - gap - height; }
            if (top < edge) {
                top = foot;
                var fuse = !stay && target.querySelector('.fuse');
                if (fuse) {
                    // On a small screen the card would lie over the burning fuse, so the page goes on until the fuse, and a line
                    // under it for what each bomb drops, is clear of it.
                    var rope = fuse.getBoundingClientRect();
                    var more = Math.max(0, Math.min(rope.bottom - box.top + y + 40 - foot, rope.top - box.top + y - sky - 12, most - to));
                    to += more;
                    y -= more;
                }
            }
            var left = box.width > card.offsetWidth ? box.left + (box.width - card.offsetWidth) / 2 : box.left;
            // The light stays under the bar along the top, unless it is on one of the bar's own tabs.
            var over = tab ? y - pad : Math.max(y - pad, Math.min(sky, y + box.height));
            return { scroll: to, light: { x: box.left - pad, y: over, w: box.width + 2 * pad, h: y + box.height + pad - over },
                spot: { x: Math.max(edge, Math.min(left, innerWidth - edge - card.offsetWidth)), y: top }, points: !!tab && top === under };
        }
        // How big the look inside a tab can be: as wide as the card, and no taller than the room under the tab.
        function measure() {
            tall = 0;
            if (!inside) { return; }
            var room = innerHeight - 16 - target.getBoundingClientRect().bottom - 22 - (card.offsetHeight - peek.offsetHeight) - 14;
            var width = peek.clientWidth, height = Math.floor(Math.min(width * .57, room));
            if (height < 90) { return; }
            tall = height + 14;
            inside.box.style.height = height + 'px';
            inside.fit(width, height);
        }
        function paint() {
            var room = 40;
            [['x', light.x], ['y', light.y], ['width', light.w], ['height', light.h], ['rx', Math.min(30, light.h / 2)]].forEach(function (pair) {
                hole.setAttribute(pair[0], pair[1]);
            });
            // Only the part around the light is softened, which keeps the glide smooth on slow computers.
            [['x', light.x - room], ['y', light.y - room], ['width', light.w + 2 * room], ['height', light.h + 2 * room]].forEach(function (pair) {
                soft.setAttribute(pair[0], pair[1]);
            });
            card.style.transform = 'translate(' + spot.x + 'px,' + spot.y + 'px)';
            tip.style.left = Math.max(28, Math.min(light.x + light.w / 2 - spot.x, card.offsetWidth - 28)) + 'px';
        }
        // The page scrolls to the part while the light and the card glide over to it.
        function glide() {
            var start = scroller().scrollTop, light0 = light, spot0 = spot || plan().spot, tall0 = peek.offsetHeight;
            moving = animate(650 + Math.min(1250, Math.abs(plan().scroll - start) * .35), moving, function (part) {
                // Worked out again each time, because a picture that loads on the way can push the part down the page.
                var goal = plan();
                peek.style.height = mix(tall0, tall, part) + 'px';
                scroll(mix(start, goal.scroll, part));
                light = { x: mix(light0.x, goal.light.x, part), y: mix(light0.y, goal.light.y, part),
                    w: mix(light0.w, goal.light.w, part), h: mix(light0.h, goal.light.h, part) };
                spot = { x: mix(spot0.x, goal.spot.x, part), y: mix(spot0.y, goal.spot.y, part) };
                paint();
                if (part === 1) { land(); }
            });
        }
        // The light has arrived, so this step's preview plays.
        function land() {
            show = { on: true };
            card.classList.toggle('iw-card--points', plan(true).points);
            if (inside && tall) { inside.play(show); }
            if (steps[at].key === 'fuse') { target = burnFuse(target, show); }
            if (steps[at].key === 'badge') { target = raiseBadge(target, show); }
        }
        function stop() {
            show.on = false;
            if (show.undo) { show.undo(); }
            show.undo = null;
        }
        // Between glides the light stays on its part, also when someone scrolls or turns their phone.
        function follow() {
            if (moving.on || !target) { return; }
            var goal = plan(true);
            light = goal.light;
            spot = goal.spot;
            paint();
        }
        function resize() {
            if (!target) { return; }
            measure();
            if (!moving.on) { peek.style.height = tall + 'px'; }
            follow();
            if (!moving.on) { card.classList.toggle('iw-card--points', plan(true).points); }
        }
        function go(n) {
            stop();
            at = n;
            var step = steps[n], inmenu;
            target = part(step.key);
            if (!target) { end(); return; }
            inmenu = TABS[step.key] && !target.closest('[data-key], .usermenu');
            title.textContent = step.title + ' (' + words.count.replace('{step}', n + 1).replace('{steps}', steps.length) + ')';
            text.textContent = step.text + (inmenu ? ' ' + words.inmenu : '');
            next.textContent = n + 1 < steps.length ? words.next : words.finish;
            skip.hidden = n + 1 >= steps.length;
            inside = step.look ? look(step) : null;
            peek.textContent = '';
            if (inside) { peek.appendChild(inside.box); }
            measure();
            if (!plan().points) { card.classList.remove('iw-card--points'); }
            glide();
            title.focus({ preventScroll: true });
        }
        function end() {
            stop();
            window.removeEventListener('scroll', follow, true);
            window.removeEventListener('resize', resize);
            document.removeEventListener('keydown', key);
            dim.remove();
            card.remove();
            finish();
            var start = scroller().scrollTop;
            animate(Math.min(1500, 400 + start * .35), moving, function (part) { scroll(mix(start, 0, part)); });
        }
        function key(event) { if (event.key === 'Escape') { end(); } }
        window.addEventListener('scroll', follow, true);
        window.addEventListener('resize', resize);
        document.addEventListener('keydown', key);
        go(0);
    }

    function finish() {
        wake();
        save();
    }

    function hello() {
        var screen = make('div', 'iw-hello'), inside = make('div', 'iw-hello__in'), canvas = make('canvas');
        var title = make('h2', '', data.hello), number = make('p', 'iw-hello__number', data.number), row = make('div', 'iw-buttons');
        var middle = make('div', 'iw-hello__text');
        var stop;
        function close(after) {
            document.removeEventListener('keydown', key);
            stop();
            screen.remove();
            after();
        }
        function key(event) { if (event.key === 'Escape') { close(finish); } }
        title.id = 'iw-hello-title';
        number.id = 'iw-hello-number';
        canvas.setAttribute('aria-hidden', 'true');
        screen.tabIndex = -1;
        screen.setAttribute('role', 'dialog');
        screen.setAttribute('aria-modal', 'true');
        screen.setAttribute('aria-labelledby', title.id);
        screen.setAttribute('aria-describedby', number.id);
        row.appendChild(button(words.start, 'iw-go', function () { close(tour); }));
        row.appendChild(button(words.skip, 'iw-quiet', function () { close(finish); }));
        [title, number].forEach(function (node) { middle.appendChild(node); });
        inside.appendChild(middle);
        inside.appendChild(row);
        screen.appendChild(canvas);
        screen.appendChild(inside);
        sleep();
        document.body.appendChild(screen);
        stop = confetti(canvas);
        document.addEventListener('keydown', key);
        screen.focus({ preventScroll: true });
    }

    // Home draws its fuse and moves its tabs into place as it loads, so the welcome waits for that.
    if (document.readyState === 'complete') { hello(); } else { window.addEventListener('load', hello); }
})();