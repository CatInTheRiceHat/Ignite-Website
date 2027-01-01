// The fuse: draws a rope and its bombs, and burns the rope on from where the learner last saw it. Home has the month's fuse
// with three bombs; the card for inviting friends has a longer one, which shows three at a time and scrolls on to the next three.
// The page for parents, Ignite Family Referrals, has all of its bombs on one line, which the parent scrolls: a lane.
(function() {
    const NS = 'http://www.w3.org/2000/svg';
    const GRADES = ['bronze', 'silver', 'gold'];
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    function draw(parent, name, attributes = {}) {
        const node = document.createElementNS(NS, name);
        for (const [key, value] of Object.entries(attributes)) {
            if (key === 'style') {
                // The page for parents allows no style attributes, only styles that a script sets.
                node.style.cssText = value;
            } else {
                node.setAttribute(key, value);
            }
        }
        return parent.appendChild(node);
    }

    /** A star's corner points around the origin. */
    function star(tips, outer, inner) {
        return Array.from({ length: tips * 2 }, (_, index) => {
            const angle = Math.PI * index / tips - Math.PI / 2;
            const reach = index % 2 ? inner : outer;
            return `${(reach * Math.cos(angle)).toFixed(1)},${(reach * Math.sin(angle)).toFixed(1)}`;
        }).join(' ');
    }

    /**
     * Take charge of one fuse. Its length, bombs and messages are read from the element's data attributes
     * each time it is laid out. Amounts are in XP on Home, and in milestones on the card for inviting friends.
     */
    function fuse(home) {
        const svg = home.querySelector('.fuse__svg');
        const toast = home.querySelector('.fuse__toast');
        let scene; // The drawn fuse: its rope, flame and bombs.
        let goal;
        let shown = 0; // How far along the fuse the flame is drawn.
        let row = 0; // How many bombs have scrolled out of sight on the left.
        let burning = 0;
        /** Say what a bomb gave, where the fuse has a place for it. */
        const say = words => {
            if (toast) {
                toast.textContent = words;
            }
        };

        /** Where the three bombs on show begin: once all three have gone off, with the next one. At the end it is always the last three. */
        const rowat = value => {
            if (scene.lane) {
                return 0; // Nothing scrolls out of sight by itself there.
            }
            const gone = scene.bombs.filter(bomb => value >= bomb.at).length;
            return Math.max(0, Math.min(scene.bombs.length - 3, 3 * Math.floor(gone / 3)));
        };

        const LINE = 22; // From one line of words under a bomb to the next.
        /** Where the words under a bomb stand: as close to it as they can, and clear of the bigger badge once it has gone off. */
        const below = (bomb, value) => bomb.radius * (value >= bomb.at ? 1.5 : 1) + 19;

        /**
         * Draw the fuse to fit its box: one straight, unbroken rope ending at the big bomb, with the bombs sitting on it.
         * Three bombs fill the box. A rope with more, which stand evenly apart, runs on past its edge. In a lane the drawing itself
         * is wider than its box, a bomb is bigger the more it is worth, and right under each is what they come to together, then any Embers that come with it.
         */
        function layout() {
            const width = Math.max(300, Math.round(svg.parentElement.clientWidth));
            const wide = width >= 640;
            // The drawing is just tall enough for a bomb, its tip and the badge it leaves, with no empty band above or below.
            let level = wide ? 62 : 41;
            let [left, right] = wide ? [30, width - 70] : [14, width - 40];
            const marks = home.dataset.marks.split(',').map(Number);
            const lane = svg.parentElement.matches('.fuse__lane');
            // What is written on the bombs: words of their own, such as $5, or else the Embers they drop.
            const words = home.dataset.labels ? home.dataset.labels.split('|') :
                home.dataset.drops.split(',').map(drop => Number(drop).toLocaleString('en-US'));
            const many = marks.length > 3 || Boolean(home.dataset.labels);
            let total = (right - left) * marks.length / Math.min(3, marks.length);
            let radii = marks.map(() => wide ? 40 : 26);
            if (lane) {
                // $500 is a hundred times $5, so the sizes grow more slowly than the amounts. The biggest two still fit side by side.
                const worth = words.map(word => Number(word.replace(/\D/g, '')) ** .3);
                const [least, most] = [Math.min(...worth), Math.max(...worth)];
                const [small, large] = wide ? [28, 58] : [23, 40];
                radii = most > least ? worth.map(one => small + (large - small) * (one - least) / (most - least)) : radii;
                level = Math.round(Math.max(...radii) * 1.6);
                // The lane goes from edge to edge of the box, so the rope starts under the words above it.
                const edge = parseFloat(getComputedStyle(home).paddingLeft);
                left = edge + 8;
                total = Math.max((wide ? 176 : 128) * marks.length, width - left - edge - 60);
            }
            const full = lane ? Math.round(left + total + left + 52) : width;
            goal = Number(home.dataset.goal);
            svg.replaceChildren();
            const d = `M${left} ${level}H${left + total}`;
            draw(svg, 'path', { class: 'fuse__rope', d });
            draw(svg, 'path', { class: 'fuse__sheen', d });
            const ash = draw(svg, 'path', { class: 'fuse__ash', d });

            // The flame is drawn before the bombs, so it burns in under a bomb it is about to reach.
            const flame = draw(svg, 'g', { class: 'fuse__flame' });
            // The glow fades out through a gradient of its own, which every browser draws the same way.
            const glow = draw(draw(svg, 'defs'), 'radialGradient', { id: 'fuse-glow-' + Math.random().toString(36).slice(2) });
            draw(glow, 'stop', { offset: '0', 'stop-color': '#f07b2a', 'stop-opacity': .75 });
            draw(glow, 'stop', { offset: '1', 'stop-color': '#f07b2a', 'stop-opacity': 0 });
            draw(flame, 'circle', { class: 'fuse__glow', r: 46, fill: `url(#${glow.id})` });
            [-8, 3, 9].forEach((drift, index) => draw(flame, 'circle', { class: 'fuse__spark', r: 2.2,
                style: `--dx: ${drift}px; animation-delay: ${index * -.37}s` }));
            draw(flame, 'path', { class: 'fuse__flame-shape', d: 'M0 7C-13 7-17-6-9-17-6-11-3-14 0-33 7-20 17-11 13 0 11 7 6 7 0 7Z' });
            draw(flame, 'path', { class: 'fuse__flame-shape fuse__flame-core', d: 'M0 6C-7 6-9-1-4-9-3-6-1-7 0-17 4-10 9-4 7 1 6 6 3 6 0 6Z' });

            // Without a sum, as of dollars and euros, it is how many referrals the bomb takes.
            const under = lane ? (home.dataset.totals || home.dataset.steps || '').split('|') : [];
            const embers = lane && home.dataset.embers ? home.dataset.embers.split('|') : [];
            const bombs = marks.map((at, index) => {
                // Outside a lane all bombs are drawn the same size; the last one is the big bomb, with the louder blast.
                const big = index === marks.length - 1;
                const radius = radii[index];
                const along = total * at / goal;
                const centre = [left + along, level];
                const word = words[index];
                // Numbers of three digits and more are written smaller where they would not fit.
                const size = (usual, room) => radius * Math.min(usual, room / word.length);
                const group = draw(svg, 'g', { class: 'fuse__bomb', transform: `translate(${centre[0]} ${centre[1]})` });
                const body = draw(group, 'g', { class: 'fuse__body' });
                // The tip that makes it a bomb: a cap on top, with a short wick and its spark.
                const tip = draw(body, 'g', { transform: 'rotate(24)' });
                draw(tip, 'path', { class: 'fuse__wick', d: `M0 ${-radius * 1.2}q${radius * .08} ${-radius * .34} ${radius * .38} ${-radius * .3}` });
                draw(tip, 'polygon', { class: 'fuse__spark-tip', points: star(4, radius * .24, radius * .09),
                    transform: `translate(${radius * .44} ${-radius * 1.5})` });
                draw(tip, 'rect', { class: 'fuse__cap', x: -radius * .3, y: -radius * 1.24, width: radius * .6, height: radius * .36, rx: radius * .08 });
                draw(body, 'circle', { r: radius });
                draw(body, 'ellipse', { class: 'fuse__shine', cx: -radius * .35, cy: -radius * .4, rx: radius * .28, ry: radius * .17,
                    transform: `rotate(-35 ${-radius * .35} ${-radius * .4})` });
                // What it drops is written on the bomb, and on the star it leaves behind.
                draw(body, 'text', { class: 'fuse__count', 'font-size': size(.8, 2.7) }).textContent = word;
                // Bronze, silver and gold are the month's badge. Milestones are no badge, so all of theirs are gold.
                const medal = draw(group, 'g', { class: 'fuse__medal', 'data-grade': many ? 'gold' : GRADES[index] });
                draw(medal, 'polygon', { class: 'fuse__burst', points: star(12, radius * 1.5, radius * 1.12) });
                draw(medal, 'circle', { r: radius * .92 });
                draw(medal, 'polygon', { class: 'fuse__star', points: star(5, radius * .84, radius * .44) });
                draw(medal, 'text', { class: 'fuse__count', 'font-size': size(.6, 2.2) }).textContent = word;
                const sum = under[index] ? draw(group, 'text', { class: home.dataset.totals ? 'fuse__step fuse__sum' : 'fuse__step' }) : null;
                if (sum) {
                    sum.textContent = under[index];
                }
                const extra = embers[index] ? draw(group, 'text', { class: 'fuse__step' }) : null;
                if (extra) {
                    extra.textContent = embers[index];
                }
                return { at, big, group, centre, radius, along, sum, extra, says: home.dataset['boom' + (index + 1)] };
            });
            svg.style.width = lane ? full + 'px' : '';
            // Room for the lowest words, which a bomb that has gone off pushes down.
            const low = Math.max(...bombs.map(bomb => below(bomb, Number(home.dataset.xp)) + (bomb.extra ? LINE : 0)));
            scene = { width: full, height: lane ? Math.round(level + low + 12) : wide ? 124 : 82, left, level, many, ash, bombs, flame, total, lane, fx: draw(svg, 'g') };
            paint(shown);
        }

        /** Show the fuse burnt as far as the given XP. */
        function paint(value) {
            const { width, height, left, level, many, ash, bombs, flame, total, lane } = scene;
            svg.setAttribute('viewBox', `${total * row / bombs.length} 0 ${width} ${height}`);
            let burnt = total * Math.min(value, goal) / goal;
            // Just past an earlier bomb that has gone off, the flame stands clear of the badge it left on the rope.
            const cleared = bombs.find(bomb => !bomb.big && value >= bomb.at && burnt - bomb.along < bomb.radius + 10);
            if (cleared) {
                burnt = Math.min(total, cleared.along + cleared.radius + 10);
            }
            // Where one friend can be the whole way to a bomb, the flame also waits in front of the next one and never hides under it.
            const ahead = many && bombs.find(bomb => value < bomb.at);
            if (ahead && value > 0) {
                burnt = Math.max(cleared ? burnt : 0, Math.min(burnt, ahead.along - ahead.radius - 10));
            }
            const alight = value > 0 && value < goal;
            ash.style.strokeDasharray = `${burnt} ${total}`;
            ash.style.visibility = burnt ? '' : 'hidden';
            flame.setAttribute('transform', `translate(${left + burnt} ${level})`);
            flame.classList.toggle('is-out', !alight);
            bombs.forEach((bomb, index) => {
                bomb.group.classList.toggle('is-exploded', value >= bomb.at);
                bomb.sum?.setAttribute('y', below(bomb, value));
                bomb.extra?.setAttribute('y', below(bomb, value) + LINE);
                bomb.group.classList.toggle('is-away', !lane && (index < row || index >= Math.ceil(row) + 3));
            });
            scene.along = left + burnt;
        }

        /** In a lane, bring the flame into view with the bombs that come next. */
        function follow() {
            if (scene.lane) {
                svg.parentElement.scrollLeft = scene.along - svg.parentElement.clientWidth * .35;
            }
        }

        /** A bomb going off: say what it gave, then flash, throw sparks and, for the big one, shake the fuse. */
        function boom(bomb) {
            say(bomb.says);
            if (calm) {
                return;
            }
            const burst = draw(scene.fx, 'g', { transform: `translate(${bomb.centre[0]} ${bomb.centre[1]})` });
            draw(burst, 'circle', { class: 'fuse__flash', r: bomb.radius });
            const shards = bomb.big ? 16 : 10;
            for (let index = 0; index < shards; index++) {
                const angle = 2 * Math.PI * index / shards;
                const reach = bomb.radius * (bomb.big ? 3.2 : 2.8);
                draw(burst, 'circle', { class: 'fuse__shard', r: bomb.big ? 4 : 3,
                    style: `--dx: ${Math.cos(angle) * reach}px; --dy: ${Math.sin(angle) * reach}px` });
            }
            bomb.group.classList.add('is-fresh');
            home.classList.toggle('is-shaking', bomb.big);
            setTimeout(() => {
                burst.remove();
                home.classList.remove('is-shaking');
            }, 900);
        }

        /** Scroll on to the next bombs, once the last blast has settled, then call back. */
        function scroll(to, done) {
            const from = row;
            const start = performance.now() + 900;
            const step = now => {
                const progress = calm ? 1 : Math.max(0, Math.min(1, (now - start) / 900));
                row = from + (to - from) * (1 - Math.cos(Math.PI * progress)) / 2;
                paint(shown);
                if (progress < 1) {
                    burning = requestAnimationFrame(step);
                } else {
                    done();
                }
            };
            step(performance.now());
        }

        /** Burn the fuse on to newly earned XP, setting off any bomb it reaches, then call back. */
        function burn(wanted, done) {
            cancelAnimationFrame(burning);
            // With more bombs to come it burns to the third one on show at most. The rest follows once the next ones have scrolled in.
            const target = !scene.lane && row + 3 < scene.bombs.length ? Math.min(wanted, scene.bombs[row + 2].at) : wanted;
            const from = shown;
            const start = performance.now();
            // About a second for each award, but never a long wait for someone who earned a lot.
            const time = Math.min(2600, 900 * Math.abs(target - from) / Number(home.dataset.award));
            const step = now => {
                const progress = calm || !time ? 1 : Math.min(1, (now - start) / time);
                const next = from + (target - from) * progress;
                scene.bombs.filter(bomb => shown < bomb.at && next >= bomb.at).forEach(boom);
                shown = next;
                paint(shown);
                follow();
                if (progress < 1) {
                    burning = requestAnimationFrame(step);
                } else if (rowat(target) !== row) {
                    scroll(rowat(target), () => burn(wanted, done));
                } else if (done) {
                    done();
                }
            };
            step(start);
        }

        /** Redraw at the given XP with no burn. */
        function show(value) {
            cancelAnimationFrame(burning);
            shown = value;
            say('');
            layout();
            row = rowat(value);
            paint(value);
            follow();
        }

        // Redraw when the box changes width; the first report repeats the size already drawn.
        let drawn = svg.parentElement.clientWidth;
        new ResizeObserver(([entry]) => {
            if (scene && Math.round(entry.contentRect.width) !== drawn) {
                drawn = Math.round(entry.contentRect.width);
                layout();
            }
        }).observe(svg.parentElement);
        return { show, burn };
    }
    // The preview page drives a fuse by hand.
    window.igniteFuse = fuse;

    /** Pick up where this fuse was last seen on this device. */
    fuse.resume = home => {
        const xp = Number(home.dataset.xp);
        const slot = 'ignite-fuse-' + home.dataset.key;
        let seen = xp;
        try {
            seen = Math.min(xp, Number(localStorage.getItem(slot)) || 0);
        } catch (error) {
            // Without storage there is nothing to compare with, so the fuse is simply shown as it stands.
        }
        const control = fuse(home);
        control.show(seen);
        const start = () => {
            try {
                localStorage.setItem(slot, xp);
            } catch (error) {
                // It simply burns the same way next time.
            }
            if (seen < xp) {
                control.burn(xp);
            }
        };
        // Home's fuse is at the top of its page. The one for inviting friends is further down, so it waits until it can be seen.
        if (home.matches('.camp-friends, .family-fuse')) {
            new IntersectionObserver((entries, watch) => {
                if (entries.some(entry => entry.isIntersecting)) {
                    watch.disconnect();
                    start();
                }
            // Of a drawing that scrolls in its lane, most is never on show, so there it is the lane that counts.
            }, { threshold: .6 }).observe(home.querySelector('.fuse__lane') ?? home.querySelector('.fuse__svg'));
        } else {
            start();
        }
    };
    document.querySelectorAll('.fuse-home[data-key]').forEach(fuse.resume);
})();
