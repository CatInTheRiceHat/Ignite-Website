// This file is part of Moodle - https://moodle.org/
// Licensed under the GNU GPL v3 or later.
/* Ignite Family Referrals: the copy and share buttons, and the numbers that keep themselves up to date. Without this script the page still works. */
(() => {
    const link = document.getElementById('family-link');
    const button = document.getElementById('family-copy');
    const said = document.getElementById('family-copy-said');
    link.addEventListener('focus', () => link.select());
    // It copies what is in the box, which is the public link. The page's own address is never copied.
    button.addEventListener('click', async() => {
        said.textContent = '';
        let copied = false;
        try {
            await navigator.clipboard.writeText(link.value);
            copied = true;
        } catch (error) {
            // Older browsers, and browsers inside other apps. The link stays selected, so it can also be copied by hand.
            link.focus();
            link.select();
            link.setSelectionRange(0, link.value.length);
            try {
                copied = document.execCommand('copy');
            } catch (refused) {
                copied = false;
            }
        }
        said.textContent = copied ? button.dataset.copied : button.dataset.failed;
    });

    const send = document.getElementById('family-send');
    const sent = document.getElementById('family-send-said');
    const more = document.getElementById('send-more');
    // At once and not a moment later, because a link opens its app right after this, and then this page may not copy any more.
    const copy = (text) => {
        const box = document.createElement('textarea');
        const from = document.activeElement;
        box.value = text;
        box.readOnly = true;
        box.className = 'hidden';
        document.body.append(box);
        box.focus({preventScroll: true});
        box.setSelectionRange(0, text.length);
        let copied = false;
        try {
            copied = document.execCommand('copy');
        } catch (refused) {
            copied = false;
        }
        box.remove();
        from?.focus({preventScroll: true});
        return copied;
    };
    send.addEventListener('click', () => {
        sent.textContent = '';
    }, true);
    // These apps take no words from a website, so the message is copied for them.
    send.querySelectorAll('[data-copied]').forEach((to) => {
        to.closest('li').hidden = false;
        to.addEventListener('click', async() => {
            const message = to.dataset.message ?? send.dataset.message;
            const copied = copy(message) || await navigator.clipboard?.writeText(message).then(() => true, () => false);
            sent.textContent = copied ? to.dataset.copied : send.dataset.failed;
        });
    });
    // The phone's own list of apps.
    more.closest('li').hidden = !navigator.share;
    more.addEventListener('click', () => {
        navigator.share({text: send.dataset.text, url: send.dataset.link}).catch(() => {});
    });

    // The two pictures. Their art is a file, and the words, the numbers and the QR code are written on it here, so that each is this person's own.
    const pictures = document.getElementById('family-image');
    const shown = document.getElementById('family-image-said');
    const give = JSON.parse(pictures.dataset.image);
    const TITLE = '"Rammetto One", sans-serif';
    const BODY = 'Nunito, sans-serif';
    // Where the lines stand, in the middle of their height. A story keeps clear of the top and the bottom, where the apps have their own buttons.
    const places = {
        post: {title: 200, lead: 401, leadsize: 41, card: 788, counts: 1218},
        story: {title: 420, lead: 623, leadsize: 45, card: 1148, counts: 1582},
    };
    const draw = async(name, art) => {
        const at = places[name];
        await art.decode();
        const canvas = document.createElement('canvas');
        canvas.width = art.naturalWidth;
        canvas.height = art.naturalHeight;
        const pen = canvas.getContext('2d');
        pen.drawImage(art, 0, 0);
        const write = (text, x, middle, font, color, align = 'center') => {
            pen.font = font;
            pen.fillStyle = color;
            pen.textAlign = align;
            const size = pen.measureText(text);
            pen.fillText(text, x, middle + (size.fontBoundingBoxAscent - size.fontBoundingBoxDescent) / 2);
            return size.width;
        };
        const wrap = (text, font, width) => {
            pen.font = font;
            return text.split(' ').reduce((lines, word) => {
                const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
                return lines.length && pen.measureText(longer).width <= width ? [...lines.slice(0, -1), longer] : [...lines, word];
            }, []);
        };
        write(give.title, 540, at.title, `400 92px ${TITLE}`, '#fff');
        write(give.free, 540, at.title + 103, `400 92px ${TITLE}`, '#FFB25E');
        const font = `700 ${at.leadsize}px ${BODY}`;
        // As narrow as it can be without another line, so that the lines are about equally long.
        const rows = wrap(give.lead, font, 920).length;
        let width = 920;
        while (width > 400 && wrap(give.lead, font, width - 10).length === rows) {
            width -= 10;
        }
        wrap(give.lead, font, width).forEach((line, index) => write(line, 540, at.lead + index * at.leadsize * 1.3, font, '#fff'));
        // Whole pixels for each module, or the edges blur and it scans worse.
        const module = Math.floor(290 / give.qr.length);
        const inset = Math.round((290 - module * give.qr.length) / 2);
        pen.fillStyle = '#1A1A2E';
        give.qr.forEach((row, y) => [...row].forEach((on, x) => {
            if (on === '1') {
                pen.fillRect(100 + inset + x * module, at.card + 36 + inset + y * module, module, module);
            }
        }));
        write(give.scan, 430, at.card + 102, `400 50px ${TITLE}`, '#F07B2A', 'left');
        // The code and the address are bolder than the words around them.
        const weight = (word) => `${word === give.code || word.endsWith('.org') ? 800 : 700} 37px ${BODY}`;
        pen.font = weight('');
        const space = pen.measureText(' ').width;
        let x = 430;
        let y = at.card + 169;
        give.how.split(' ').forEach((word) => {
            pen.font = weight(word);
            const wide = pen.measureText(word).width;
            if (x > 430 && x + wide > 980) {
                x = 430;
                y += 48;
            }
            write(word, x, y, weight(word), '#1A1A2E', 'left');
            x += wide + space;
        });
        give.counts.forEach(({number, words}, index) => {
            const middle = 64 + 952 * (index + .5) / give.counts.length;
            write(String(number), middle, at.counts, `400 62px ${TITLE}`, '#FFB25E');
            write(words, middle, at.counts + 55, `700 35px ${BODY}`, '#fff');
        });
        return new Promise((done, failed) => {
            canvas.toBlob((blob) => blob ? done(new File([blob], `ignite-${name}.jpg`, {type: 'image/jpeg'})) : failed(new Error('No picture')), 'image/jpeg', .92);
        });
    };
    // A phone has its list of apps. A computer gets the file.
    const touch = !matchMedia('(hover: hover) and (pointer: fine)').matches;
    const ready = async() => {
        // Safari runs this script before it has read the fonts' stylesheet, and then finds no font to load. By the page's load event it has.
        if (document.readyState !== 'complete') {
            await new Promise((done) => addEventListener('load', done, {once: true}));
        }
        await Promise.all([`400 92px ${TITLE}`, `700 41px ${BODY}`, `800 37px ${BODY}`].map((font) => document.fonts.load(font)));
        await Promise.all([...pictures.querySelectorAll('button')].map(async(press) => {
            const art = press.parentElement.querySelector('img');
            const file = await draw(press.dataset.image, art);
            const url = URL.createObjectURL(file);
            const apps = touch && !!navigator.canShare?.({files: [file]});
            art.src = url;
            press.textContent = apps ? press.textContent : press.dataset.save;
            press.disabled = false;
            const save = (copied) => {
                const to = document.createElement('a');
                to.href = url;
                to.download = file.name;
                to.click();
                shown.textContent = copied ? pictures.dataset.saved : pictures.dataset.savedonly;
            };
            press.addEventListener('click', () => {
                const copied = copy(send.dataset.message);
                shown.textContent = '';
                if (!apps) {
                    save(copied);
                    return;
                }
                shown.textContent = copied ? pictures.dataset.copied : '';
                navigator.share({files: [file]}).catch((error) => {
                    // Closing the list is fine. Anything else, and they still get the picture.
                    if (error.name !== 'AbortError') {
                        save(copied);
                    }
                });
            });
        }));
    };
    pictures.hidden = false;
    ready().catch(() => {
        pictures.hidden = true;
    });

    const parts = [...document.querySelectorAll('.live')];
    // What was last received, because the fuse is drawn into it afterwards. This script runs before the one that draws it.
    const had = parts.map((part) => part.innerHTML);
    const from = parts[0].dataset.from;
    let asking = false;
    // Never under somebody's finger: not while a button in it has the focus, and not while nobody is looking. A row that scrolls has it after a mere click.
    const busy = () => document.hidden || parts.some((part) => part.contains(document.activeElement) && !document.activeElement.matches('[tabindex]'));
    const refresh = async() => {
        if (asking || busy()) {
            return;
        }
        asking = true;
        try {
            const answer = await fetch(from, {credentials: 'same-origin', cache: 'no-store'});
            if (answer.status === 403) {
                // The private link has run out or was ended. The page itself says how to get a new one.
                location.reload();
                return;
            }
            const text = answer.ok && !answer.redirected ? await answer.text() : null;
            if (text !== null && !busy()) {
                const fresh = new DOMParser().parseFromString(text, 'text/html');
                parts.forEach((part, index) => {
                    const now = fresh.getElementById(part.id)?.innerHTML;
                    if (now && now !== had[index]) {
                        part.innerHTML = had[index] = now;
                        // The new fuse burns on from where the old one was.
                        part.querySelectorAll('.fuse-home').forEach((home) => window.igniteFuse?.resume(home));
                    }
                });
            }
        } catch (error) {
            // Offline for a moment. The next round asks again.
        } finally {
            asking = false;
        }
    };
    setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
})();
