// The gift code box on the Shop. A code is sent without loading the page again, so nothing on the screen moves, and confetti
// falls when it adds Embers. Without this script the form still works: the page then loads again with the answer in the box.
(() => {
    'use strict';
    const COLOURS = ['#f07b2a', '#ff9440', '#ffb066', '#ffc994', '#d46a20'];
    const between = (low, top) => low + Math.random() * (top - low);

    /** The welcome screen's confetti: two bursts from the bottom corners and a shower from the top. It clears itself away. */
    function confetti() {
        const canvas = document.createElement('canvas');
        canvas.className = 'ignite-shop-confetti';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.append(canvas);
        const pen = canvas.getContext('2d');
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
        canvas.width = wide * scale;
        canvas.height = high * scale;
        pen.scale(scale, scale);

        const many = wide < 768 ? .55 : 1;
        let bits = [];
        const add = (x, y, vx, vy, wait) => bits.push({ x, y, vx, vy, wait, w: between(7, 12), h: between(10, 18),
            round: Math.random() < .25, turn: between(0, 6.3), spin: between(-5, 5), flip: between(0, 6.3), flap: between(4, 9),
            sway: between(0, 6.3), colour: COLOURS[Math.floor(Math.random() * COLOURS.length)] });
        const draw = bit => {
            pen.save();
            pen.translate(bit.x, bit.y);
            pen.rotate(bit.turn);
            pen.scale(1, Math.max(.15, Math.abs(Math.cos(bit.flip))));
            pen.fillStyle = bit.colour;
            if (bit.round) {
                pen.beginPath();
                pen.arc(0, 0, bit.w / 2, 0, 6.3);
                pen.fill();
            } else {
                pen.fillRect(-bit.w / 2, -bit.h / 2, bit.w, bit.h);
            }
            pen.restore();
        };

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            // Someone who asked for less motion sees the confetti lying still for a moment.
            for (let i = 0; i < 90 * many; i++) {
                add(between(0, wide), between(0, high), 0, 0, 0);
            }
            bits.forEach(draw);
            setTimeout(() => canvas.remove(), 2500);
            return;
        }
        for (let i = 0; i < 70 * many; i++) {
            const [out, up] = [Math.min(wide, 1300) * .95, Math.min(high, 1000) * 1.15];
            add(-10, high * .85, between(.25, 1) * out, -between(.55, 1.1) * up, between(0, .25));
            add(wide + 10, high * .85, -between(.25, 1) * out, -between(.55, 1.1) * up, between(0, .25));
        }
        for (let i = 0; i < 130 * many; i++) {
            add(between(0, wide), -20, between(-30, 30), between(60, 160), between(.2, 4));
        }
        let last = 0;
        const step = now => {
            const gap = Math.min((now - (last || now)) / 1000, .05);
            last = now;
            pen.clearRect(0, 0, wide, high);
            bits = bits.filter(bit => bit.y <= high + 30);
            bits.forEach(bit => {
                if (bit.wait > 0) {
                    bit.wait -= gap;
                    return;
                }
                bit.vx *= 1 - 1.1 * gap;
                bit.vy = Math.min(bit.vy + 620 * gap, 190 + bit.h * 6);
                bit.sway += 2.4 * gap;
                bit.x += (bit.vx + Math.sin(bit.sway) * 34) * gap;
                bit.y += bit.vy * gap;
                bit.turn += bit.spin * gap;
                bit.flip += bit.flap * gap;
                draw(bit);
            });
            if (bits.length) {
                requestAnimationFrame(step);
            } else {
                canvas.remove();
            }
        };
        requestAnimationFrame(step);
    }

    /** Put the new page's Embers, prizes and answer in place around the form, which stays, and so does where the page is. */
    function show(form, fresh) {
        const inner = form.parentElement;
        const twin = fresh.querySelector('#gift-code');
        const top = window.scrollY;
        // Pictures already on the screen are kept, so they do not blink, and so is what was picked for a package.
        const photos = inner.querySelectorAll('.ignite-shop__photo');
        fresh.querySelectorAll('.ignite-shop__photo').forEach((photo, index) => photos[index] && photo.replaceWith(photos[index]));
        fresh.querySelectorAll('input[form="ignite-shop-basket"]').forEach(box => {
            box.value = document.getElementById(box.id)?.value ?? box.value;
        });
        [...inner.children].forEach(child => child !== form && child.remove());
        let below = false;
        [...fresh.children].forEach(child => {
            if (child === twin) {
                below = true;
            } else if (below) {
                inner.append(child);
            } else {
                form.before(child);
            }
        });
        const added = twin.hasAttribute('data-added');
        const box = form.querySelector('#ignite-shop-code');
        const [said, answer] = [form, twin].map(one => one.querySelector('.ignite-shop__gift-said'));
        said.className = answer.className;
        said.textContent = answer.textContent;
        if (added || said.textContent === '') {
            box.removeAttribute('aria-invalid');
        } else {
            box.setAttribute('aria-invalid', 'true');
        }
        if (added) {
            // After a mistake what they typed stays, so one wrong letter can be put right.
            box.value = '';
        }
        window.scrollTo({ top, behavior: 'instant' });
        document.dispatchEvent(new Event('ignite-shop:changed'));
        if (added) {
            confetti();
        }
    }

    let sending = false;
    document.addEventListener('submit', async event => {
        const form = event.target;
        if (form.id !== 'gift-code') {
            return;
        }
        event.preventDefault();
        if (sending) {
            return;
        }
        sending = true;
        try {
            const answer = await fetch(form.action, { method: 'POST', body: new URLSearchParams(new FormData(form)), credentials: 'same-origin' });
            const page = new DOMParser().parseFromString(await answer.text(), 'text/html');
            const fresh = page.querySelector('.ignite-shop__inner');
            if (!answer.ok || !fresh?.querySelector('#gift-code')) {
                // Signed out meanwhile, or gift codes were just switched off: go where Moodle sent us.
                window.location.assign(answer.url);
                return;
            }
            show(form, document.importNode(fresh, true));
        } catch {
            // The connection dropped: send it the plain way, so the browser says what is wrong. A code never counts twice.
            form.submit();
        } finally {
            sending = false;
        }
    });

    if (document.querySelector('#gift-code[data-added]')) {
        // It was sent the plain way. The address loses its ending, so loading the page again brings no second shower.
        window.history.replaceState(null, '', window.location.pathname);
        confetti();
    }
})();
