// The Sol editor. The drawings come from build/art.js and everything else from the page's config.
// What is shown here is a preview: on save only the ids and colors are sent, and the server checks them and draws the picture.
(() => {
    const root = document.getElementById('ignite-sol');
    if (!root || !window.IgniteAvatarArt) return;
    const config = JSON.parse(root.dataset.config);
    const { defs, art } = window.IgniteAvatarArt;
    const words = config.strings;
    const SLOTS = config.slots;
    const items = new Map(config.items.map((item) => [item.id, item]));
    const find = (selector, within = root) => within.querySelector(selector);
    const make = (tag, props = {}, ...children) => {
        const node = document.createElement(tag);
        for (const [name, value] of Object.entries(props)) {
            if (name in node && name !== 'list') node[name] = value; else node.setAttribute(name, value);
        }
        node.append(...children);
        return node;
    };

    // What Sol wears, and the colors picked for every accessory touched on this visit, worn or not.
    const wearing = Object.fromEntries(SLOTS.map((slot) => [slot, '']));
    const picked = new Map();
    // Whose colors he has: his own, or those of the person's Campfire team.
    let skin = config.skin;
    for (const slot of SLOTS) {
        const choice = config.look[slot];
        if (!choice || !items.has(choice.id)) continue;
        wearing[slot] = choice.id;
        picked.set(choice.id, { ...choice.colors });
    }
    const colorsOf = (id) => ({ ...Object.fromEntries(items.get(id).colors.map((color) => [color.key, color.default])), ...picked.get(id) });
    const snapshot = () => JSON.stringify([skin, ...SLOTS.map((slot) => wearing[slot] && [wearing[slot], colorsOf(wearing[slot])])]);
    let saved = snapshot();
    let active = config.active;
    let busy = false;

    // Shared shading and outlines, once for the page. Hidden by size, because browsers skip shading inside display: none.
    const shared = make('div', { className: 'ignite-sol__defs', ariaHidden: 'true' });
    shared.innerHTML = `<svg width="0" height="0"><defs>${defs}</defs></svg>`;
    root.prepend(shared);

    let count = 0;
    /** One layer of an accessory. Its own ids are made new each time, since the same drawing is on the page more than once. */
    const layer = (id, name) => {
        const markup = id ? art[id][name] : '';
        if (!markup) return '';
        const own = `ia-${id}-`;
        count += 1;
        const style = Object.entries(colorsOf(id)).map(([key, value]) => `--${key}:${value}`).join(';');
        return `<g data-wears="${id}" style="${style}">${markup.replaceAll(own, `${own}${count}-`).replaceAll('{{sol}}', config.sols[skin]).replaceAll('{{pictures}}', config.pictures)}</g>`;
    };
    /** Sol himself. An accessory's "head" is the outline his flame is cut to under it. */
    const sol = (head, own = skin) => `<image href="${config.sols[own]}" width="1920" height="1920"${head ? ` clip-path="url(#ia-${head})"` : ''}/>`;
    /** All of Sol, with the room around him that the accessories have. The other views end just above his lowest point, for a circle. */
    const WHOLE = [67, 67, 1784];
    /** A view is where it starts and how long its sides are: every one is a square. */
    const picture = ([x, y, size], content) => `<svg viewBox="${x} ${y} ${size} ${size}" aria-hidden="true" focusable="false">${content}</svg>`;

    const stage = find('[data-region="stage"]');
    stage.setAttribute('role', 'img');
    const drawStage = () => {
        const { headwear, eyewear } = wearing;
        const hat = items.get(headwear);
        stage.style.background = config.backgrounds[skin];
        stage.innerHTML = picture(config.frames[hat ? hat.frame : 'bare'], layer(headwear, 'back') + sol(hat && hat.head) + layer(eyewear, 'front') + layer(headwear, 'front'));
        const names = SLOTS.map((slot) => wearing[slot] && items.get(wearing[slot]).name).filter(Boolean);
        stage.setAttribute('aria-label', names.length ? `${words.preview_wearing} ${names.join(` ${words.and} `)}` : words.preview_plain);
    };
    /** A changed color only needs new values on what is already drawn. */
    const recolor = (id) => {
        for (const node of root.querySelectorAll(`[data-wears="${id}"]`)) {
            for (const [key, value] of Object.entries(colorsOf(id))) node.style.setProperty(`--${key}`, value);
        }
    };

    const status = find('[data-region="status"]');
    const save = find('[data-action="save"]');
    const remove = find('[data-action="remove"]');
    const changed = () => snapshot() !== saved || !active;
    const update = (message = '') => {
        status.textContent = message;
        save.disabled = busy || !changed();
        remove.disabled = busy;
        remove.hidden = !active || !config.photo;
    };

    /* The accessories: one group of radio buttons for each slot, so the arrow keys work as they do everywhere. */
    const thumbnail = (item) => {
        const [x, y, width, height] = item.box;
        const size = Math.max(width, height) * 1.12;
        return picture([x + width / 2 - size / 2, y + height / 2 - size / 2, size].map(Math.round), layer(item.id, 'back') + layer(item.id, 'front'));
    };
    /** One choice of a group: a radio button that covers its picture and its name. */
    const option = (group, value, checked, choose, ...content) => {
        const input = make('input', { type: 'radio', name: `ignite-sol-${group}`, value });
        input.checked = checked;
        input.addEventListener('change', () => choose(value));
        return make('label', { className: 'ignite-sol__tile' }, input, ...content);
    };
    const faceOf = (drawing) => {
        const face = make('span', { className: 'ignite-sol__face' });
        face.innerHTML = drawing;
        return face;
    };
    const tile = (slot, item) => {
        const face = faceOf(item ? thumbnail(item) : picture(WHOLE, sol()));
        const name = make('span', { className: 'ignite-sol__name' }, item ? item.name : words.none);
        if (item && item.locked) {
            const tip = make('span', { className: 'ignite-sol__tip', id: `ignite-sol-tip-${item.id}`, role: 'tooltip' }, words.locked_short);
            const lock = make('span', { className: 'ignite-sol__lock', ariaHidden: 'true' });
            const button = make('button', { type: 'button', className: 'ignite-sol__tile is-locked' }, face, name, lock, tip);
            button.setAttribute('aria-disabled', 'true');
            button.setAttribute('aria-describedby', tip.id);
            button.addEventListener('keydown', (event) => { if (event.key === 'Escape') button.blur(); });
            // Safari does not focus a button that is tapped, so a tap shows the tooltip by itself for a moment.
            let timer = 0;
            button.addEventListener('click', () => {
                button.classList.add('is-told');
                clearTimeout(timer);
                timer = setTimeout(() => button.classList.remove('is-told'), 2500);
            });
            return button;
        }
        const id = item ? item.id : '';
        return option(slot, id, wearing[slot] === id, (value) => wear(slot, value), face, name);
    };
    const panel = (slot) => find(`[data-panel="${slot}"]`);
    const drawGrid = (slot) => {
        find('[data-region="grid"]', panel(slot)).replaceChildren(tile(slot, null), ...config.items.filter((item) => item.slot === slot).map((item) => tile(slot, item)));
    };

    /* The colors of the accessory being worn. */
    const drawColors = (slot) => {
        const region = find('[data-region="colors"]', panel(slot));
        region.hidden = !config.recolor;
        if (!config.recolor) return;
        const item = items.get(wearing[slot]);
        if (!item || !item.colors.length) {
            region.replaceChildren(make('p', { className: 'ignite-sol__hint' }, item ? words.colors_none : words.colors_pick));
            return;
        }
        const choose = (key, value) => {
            picked.set(item.id, { ...picked.get(item.id), [key]: value.toLowerCase() });
            recolor(item.id);
            mark();
            update();
        };
        const rows = item.colors.map((color) => {
            const label = `ignite-sol-${item.id}-${color.key}`;
            const standard = config.swatches[color.swatches].filter((swatch) => swatch.value !== color.default);
            const buttons = [{ name: words.color_default, value: color.default }, ...standard].map((swatch) => {
                const button = make('button', { type: 'button', className: 'ignite-sol__swatch', title: swatch.name });
                button.style.setProperty('--swatch', swatch.value);
                button.dataset.value = swatch.value;
                button.setAttribute('aria-label', swatch.name);
                button.addEventListener('click', () => choose(color.key, swatch.value));
                return button;
            });
            const custom = make('input', { type: 'color', title: words.color_custom });
            custom.setAttribute('aria-label', words.color_custom);
            custom.addEventListener('input', () => choose(color.key, custom.value));
            const row = make('div', { className: 'ignite-sol__row' }, make('span', { className: 'ignite-sol__label', id: label }, color.label),
                make('div', { className: 'ignite-sol__swatches' }, ...buttons, make('span', { className: 'ignite-sol__custom' }, custom)));
            row.setAttribute('role', 'group');
            row.setAttribute('aria-labelledby', label);
            return { key: color.key, row, buttons, custom };
        });
        const reset = make('button', { type: 'button', className: 'ignite-sol__link' }, words.colors_reset);
        reset.addEventListener('click', () => { picked.delete(item.id); recolor(item.id); mark(); update(); });
        const mark = () => {
            const now = colorsOf(item.id);
            for (const { key, buttons, custom } of rows) {
                const match = buttons.find((button) => button.dataset.value === now[key]);
                for (const button of buttons) button.setAttribute('aria-pressed', String(button === match));
                custom.value = now[key];
                custom.parentNode.classList.toggle('is-chosen', !match);
                custom.parentNode.style.setProperty('--swatch', now[key]);
            }
            reset.disabled = item.colors.every((color) => now[color.key] === color.default);
        };
        region.replaceChildren(make('div', { className: 'ignite-sol__colorhead' }, make('h2', {}, item.name), reset), ...rows.map(({ row }) => row));
        mark();
    };

    const wear = (slot, id) => {
        if (id && (!items.has(id) || items.get(id).locked)) return;
        wearing[slot] = id;
        drawStage();
        drawColors(slot);
        update();
    };
    /* The skins are only there for someone whose team has colors of its own. */
    const skins = find('[data-region="skins"]');
    const drawSkins = () => {
        if (!skins) return;
        skins.replaceChildren(...config.skins.map(({ id, name }) => {
            const face = faceOf(picture(config.frames.bare, sol('', id)));
            face.style.background = config.backgrounds[id];
            return option('skin', id, skin === id, (value) => {
                skin = value;
                // "None" shows Sol himself.
                for (const slot of SLOTS) drawNone(slot);
                drawStage();
                update();
            }, face, make('span', { className: 'ignite-sol__name' }, name));
        }));
    };
    const drawNone = (slot) => {
        find('input[value=""] + .ignite-sol__face', panel(slot)).innerHTML = picture(WHOLE, sol());
    };
    /** After Randomize or Reset, everything may be different. */
    const drawAll = () => {
        drawStage();
        drawSkins();
        for (const slot of SLOTS) {
            drawNone(slot);
            for (const input of panel(slot).querySelectorAll('input[type="radio"]')) input.checked = input.value === wearing[slot];
            drawColors(slot);
        }
    };

    /* Tabs */
    const tabs = [...root.querySelectorAll('[data-tab]')];
    const open = (tab, focus = false) => {
        for (const other of tabs) {
            other.setAttribute('aria-selected', String(other === tab));
            other.tabIndex = other === tab ? 0 : -1;
            panel(other.dataset.tab).hidden = other !== tab;
        }
        if (focus) tab.focus();
    };
    tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => open(tab));
        tab.addEventListener('keydown', (event) => {
            const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
            if (step) { event.preventDefault(); open(tabs[(index + step + tabs.length) % tabs.length], true); }
        });
    });

    const any = (list) => list[Math.floor(Math.random() * list.length)];
    find('[data-action="random"]').addEventListener('click', () => {
        const before = snapshot();
        do {
            for (const slot of SLOTS) {
                // Locked accessories are never drawn from the hat. One time in eight a slot stays empty.
                const item = Math.random() < 0.125 ? null : any(config.items.filter((one) => one.slot === slot && !one.locked));
                wearing[slot] = item ? item.id : '';
                if (!item) continue;
                picked.delete(item.id);
                if (config.recolor && Math.random() < 0.6) {
                    picked.set(item.id, Object.fromEntries(item.colors.map((color) => [color.key, any(config.swatches[color.swatches]).value])));
                }
                recolor(item.id);
            }
        } while (snapshot() === before);
        drawAll();
        update();
    });
    find('[data-action="reset"]').addEventListener('click', () => {
        const touched = [...picked.keys()];
        picked.clear();
        touched.forEach(recolor);
        for (const slot of SLOTS) wearing[slot] = '';
        skin = 'campfire';
        drawAll();
        update();
    });

    /** The picture in the top bar follows at once. */
    const showPicture = ({ small, initials }) => {
        for (const old of document.querySelectorAll('#usernavigation .usermenu .avatar.current :is(img.userpicture, .userinitials)')) {
            const fresh = small ? make('img', { src: small, alt: '', className: 'userpicture', width: 35, height: 35 }) :
                make('span', { className: 'userinitials size-35' }, initials);
            old.replaceWith(fresh);
        }
    };
    const call = (methodname, args) => new Promise((resolve, reject) => {
        window.require(['core/ajax'], (ajax) => ajax.call([{ methodname, args }])[0].then(resolve, reject), reject);
    });
    const send = async (methodname, args, done) => {
        if (busy) return;
        busy = true;
        update(words.saving);
        try {
            const result = await call(methodname, args);
            busy = false;
            done();
            showPicture(result);
        } catch (error) {
            busy = false;
            update(error && error.message && error.errorcode ? error.message : words.savefailed);
        }
    };
    save.addEventListener('click', () => {
        const sent = snapshot();
        const colors = !config.recolor ? [] : SLOTS.flatMap((slot) => wearing[slot] ? Object.entries(colorsOf(wearing[slot])).map(([key, value]) => ({ slot, key, value })) : []);
        send('local_ignite_avatar_save', { ...wearing, colors, skin }, () => {
            saved = sent;
            active = true;
            update(words.saved);
        });
    });
    remove.addEventListener('click', () => {
        send('local_ignite_avatar_remove', {}, () => { active = false; update(words.removed); });
    });

    SLOTS.forEach(drawGrid);
    drawAll();
    update();
    root.classList.toggle('has-colors', config.recolor);
    root.classList.add('is-ready');
})();