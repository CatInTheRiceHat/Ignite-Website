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
