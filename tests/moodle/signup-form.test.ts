import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../moodle/${path}`, import.meta.url), 'utf8');
const source = read('authentication.html')
  .match(/<script>([\s\S]*?)<\/script>/)![1]
  .replace('__IGNITE_SEASONAL_BACKGROUNDS__', '{}');
const styles = read('raw.scss');

type Listener = (event: { preventDefault: () => void }) => void;

// Just enough of a page element for the script: a tree, attributes, classes, listeners and copying.
class Fake {
  id = ''; value = ''; type = ''; textContent = ''; htmlFor = ''; className = ''; innerHTML = ''; hidden = false;
  style: Record<string, string> = {};
  attributes: Record<string, string> = {};
  classes = new Set<string>();
  events: Record<string, Listener[]> = {};
  children: Fake[] = [];
  parent: Fake | null = null;
  form: Fake | null = null;
  page: { activeElement: Fake | null } | null = null;
  classList = {
    add: (name: string) => { this.classes.add(name); },
    contains: (name: string) => this.classes.has(name),
    toggle: (name: string, on: boolean) => { if (on) this.classes.add(name); else this.classes.delete(name); },
  };
  constructor(public tag: string, fields: Partial<Fake> = {}, children: Fake[] = []) {
    Object.assign(this, fields);
    this.append(...children);
  }
  setAttribute(name: string, value: string) { this.attributes[name] = value; }
  removeAttribute(name: string) { delete this.attributes[name]; }
  addEventListener(name: string, callback: Listener, capture = false) {
    (this.events[capture ? `${name} (capture)` : name] ??= []).push(callback);
  }
  fire(name: string) {
    const event = { prevented: false, preventDefault() { this.prevented = true; } };
    (this.events[name] ?? []).forEach(callback => callback(event));
    return event;
  }
  all(): Fake[] { return [this, ...this.children.flatMap(child => child.all())]; }
  closest(tag: string): Fake | null { return this.tag === tag ? this : this.parent?.closest(tag) ?? null; }
  querySelector(selector: string) {
    return this.all().slice(1).find(node => selector.startsWith('.') ? node.classes.has(selector.slice(1)) : node.tag === selector) ?? null;
  }
  cloneNode(): Fake {
    const { id, value, type, textContent, htmlFor, className, form, page } = this;
    const copy = new Fake(this.tag, { id, value, type, textContent, htmlFor, className, form, page }, this.children.map(child => child.cloneNode()));
    Object.assign(copy.style, this.style);
    Object.assign(copy.attributes, this.attributes);
    this.classes.forEach(name => copy.classes.add(name));
    return copy;
  }
  private place(nodes: Fake[], at: (siblings: Fake[]) => number, parent: Fake) {
    for (const node of nodes) node.parent?.children.splice(node.parent.children.indexOf(node), 1);
    parent.children.splice(at(parent.children), 0, ...nodes);
    for (const node of nodes) node.parent = parent;
  }
  append(...nodes: Fake[]) { this.place(nodes, siblings => siblings.length, this); }
  before(...nodes: Fake[]) { this.place(nodes, siblings => siblings.indexOf(this), this.parent!); }
  after(...nodes: Fake[]) { this.place(nodes, siblings => siblings.indexOf(this) + 1, this.parent!); }
  focus() { this.page!.activeElement = this; }
}

// Moodle's sign-up form, in the order Moodle prints it.
function mount({ emails = true, moodleModules = true, marked = false, password = '', passwordError = '', profile = [] as string[] } = {}) {
  const page = { activeElement: null as Fake | null };
  const form = new Fake('form');
  if (marked) form.classes.add('ignite-signup-ready');
  const row = (name: string, label: string) => {
    const input = new Fake('input', { id: `id_${name}`, type: name === 'password' ? 'password' : 'text', form, page });
    input.setAttribute('name', name);
    const message = new Fake('div', { id: `id_error_${name}` });
    message.classes.add('invalid-feedback');
    const made = new Fake('div', { id: `fitem_id_${name}` }, [new Fake('label', { id: `id_${name}_label`, htmlFor: input.id, textContent: label }), input, message]);
    made.classes.add('fitem');
    return made;
  };
  form.append(row('username', 'Username'), new Fake('div', { id: 'fitem_id_passwordpolicyinfo' }), row('password', 'Password'),
    ...(emails ? [row('email', 'Email address'), row('email2', 'Email (again)')] : []),
    row('firstname', 'First name'), row('lastname', 'Last name'), row('city', 'City/town'), row('country', 'Country'));
  // Profile fields shown on sign-up come after Country, inside a titled section.
  if (profile.length) {
    form.append(new Fake('fieldset', { id: 'id_category_1' }, [new Fake('legend', { textContent: 'Other fields' }),
      new Fake('div', { id: 'id_category_1container' }, profile.map(name => row(`profile_field_${name}`, name)))]));
  }
  const byId = (id: string) => form.all().find(node => node.id === id) ?? null;
  const typed = byId('id_password')!;
  typed.value = password;
  if (passwordError) {
    typed.classes.add('is-invalid');
    typed.setAttribute('autofocus', '');
    Object.assign(byId('id_error_password')!, { textContent: passwordError }).style.display = 'block';
  }
  const pageEvents: Record<string, (() => void)[]> = {};
  const asked: string[] = [];
  runInNewContext(source, {
    Date, Intl, setTimeout, clearTimeout,
    document: {
      body: { id: 'page-login-signup' }, hidden: false,
      get activeElement() { return page.activeElement; },
      querySelector: () => null,
      getElementById: byId,
      createElement: (tag: string) => new Fake(tag, { page }),
      addEventListener: (name: string, callback: () => void) => { (pageEvents[name] ??= []).push(callback); },
    },
    window: {
      addEventListener: () => {},
      ...(moodleModules ? {
        require: (modules: string[], ready: (templates: { renderPix: (icon: string) => Promise<string> }) => void) => {
          asked.push(...modules);
          ready({ renderPix: icon => Promise.resolve(`<i class="${icon}"></i>`) });
        },
      } : {}),
    },
  });
  return {
    form, page, byId, asked, pageEvents,
    rows: () => form.children.map(child => child.id.replace('fitem_id_', '')),
    type: (id: string, value: string, event = 'input') => { byId(id)!.value = value; return byId(id)!.fire(event); },
    send: () => form.fire('submit (capture)'),
    complaint: () => byId('id_error_ignite_confirm')!.textContent,
    pageLoaded: async () => {
      (pageEvents.DOMContentLoaded ?? []).forEach(callback => callback());
      await new Promise(resolve => setImmediate(resolve));
    },
  };
}

it('puts the fields in the page in the order of the rows, so the Tab key and phones follow it', () => {
  expect(mount().rows()).toEqual(['firstname', 'lastname', 'username', 'email', 'email2', 'passwordpolicyinfo',
    'password', 'ignite_confirm', 'city', 'country']);
});

it('lays the rows out as names, username and email, the two password boxes, then country beside the password checklist', () => {
  for (const placement of [
    '#fitem_id_firstname { grid-column: 1; grid-row: 1; }', '#fitem_id_lastname { grid-column: 2; grid-row: 1; }',
    '#fitem_id_username { grid-column: 1; grid-row: 2; }', '#fitem_id_email { grid-column: 2; grid-row: 2; }',
    '#fitem_id_password { grid-column: 1; grid-row: 3 / span 2; }',
    '#fitem_id_email2,\n        #fitem_id_ignite_confirm { grid-column: 2; grid-row: 3; }',
    '#fitem_id_country { grid-column: 2; grid-row: 4; }',
  ]) expect(styles).toContain(placement);
});

it('moves Grade and School up to the row under Country and hides the section Moodle printed them in', () => {
  const page = mount({ profile: ['grade', 'school'] });
  expect(page.rows()).toEqual(['firstname', 'lastname', 'username', 'email', 'email2', 'passwordpolicyinfo',
    'password', 'ignite_confirm', 'city', 'country', 'profile_field_grade', 'profile_field_school', 'id_category_1']);
  const section = page.byId('id_category_1')!;
  expect(section.hidden).toBe(true);
  expect(section.classes.has('d-none')).toBe(true);
  expect(page.byId('id_profile_field_grade')!.attributes.name).toBe('profile_field_grade');
});

it('leaves the section showing while it still holds another field', () => {
  const page = mount({ profile: ['grade', 'pronouns', 'school'] });
  expect(page.rows().slice(-4)).toEqual(['country', 'profile_field_grade', 'profile_field_school', 'id_category_1']);
  const section = page.byId('id_category_1')!;
  expect(section.hidden).toBe(false);
  expect(section.classes.has('d-none')).toBe(false);
  expect(page.byId('fitem_id_profile_field_pronouns')!.closest('fieldset')).toBe(section);
});

it('gives Grade and School the row under Country, and lets the rows below follow only on a form with profile fields', () => {
  for (const rule of [
    '#fitem_id_profile_field_grade { grid-column: 1; grid-row: 5; }',
    '#fitem_id_profile_field_school { grid-column: 2; grid-row: 5; }',
    '#fitem_id_passwordpolicyinfo { grid-row: 5; font-size: .875rem; }\n        #fgroup_id_buttonar { grid-row: 6; }',
    `.mform:has(> #fitem_id_profile_field_grade, > #fitem_id_profile_field_school, > fieldset) {
            #fitem_id_passwordpolicyinfo,
            #fgroup_id_buttonar { grid-row: auto; }
        }`,
  ]) expect(styles).toContain(rule);
});

it('makes Grade and School the way the sign-up script and styles expect them', () => {
  const maker = read('signup-fields.php');
  expect([...maker.matchAll(/^ {4}'(\w+)' => \['name' => '(\w+)', 'datatype' => '(\w+)'/gm)].map(match => match.slice(1)))
    .toEqual([['grade', 'Grade', 'menu'], ['school', 'School', 'text']]);
  // Required on sign-up, and locked so that Moodle never stops an older account at login to ask for them.
  expect(maker).toContain("'required' => 1, 'locked' => 1, 'visible' => PROFILE_VISIBLE_PRIVATE, 'forceunique' => 0, 'signup' => 1,");
});

it('ends the password checklist on the bottom edge of the Country box beside it', () => {
  for (const rule of [
    '#fitem_id_password { display: grid; grid-template: auto 1fr / minmax(0, 1fr); }',
    '#fitem_id_password .ignite-password-rules { align-self: flex-end; margin-bottom: -.25em; }',
  ]) expect(styles).toContain(rule);
});

it('hides City/town at every width and gives it no place in the rows', () => {
  expect(styles).toContain('\n    #fitem_id_city { display: none; }');
  expect(styles.match(/#fitem_id_city/g)).toHaveLength(1);
});

it('centres the CAPTCHA and its label in the card', () => {
  const captcha = styles.match(/#fitem_id_recaptcha_element \{[\s\S]*?\n    \}/)?.[0] ?? '';
  expect(captcha).toContain('> * { justify-content: center; }');
});

it('hides Email (again) only on a form the script has marked, so the box is still there if the script fails', () => {
  expect(mount().form.classes.has('ignite-signup-ready')).toBe(true);
  const hidden = [...styles.matchAll(/([^{}]*#fitem_id_email2[^{}]*)\{[^{}]*display: none/g)]
    .map(match => match[1].trim().split('\n').pop()!.trim());
  expect(hidden).toEqual(['.ignite-signup-ready #fitem_id_email2']);
});

it.each(['input', 'change'])('copies the email into Email (again) on %s', (event) => {
  const page = mount();
  page.type('id_email', 'sam@example.test', event);
  expect(page.byId('id_email2')!.value).toBe('sam@example.test');
});

it('copies the email again as the form is sent, before Moodle checks it, in case a browser filled the box silently', () => {
  const page = mount();
  page.byId('id_email')!.value = 'filled@example.test';
  expect(page.form.events.submit).toBeUndefined();
  page.send();
  expect(page.byId('id_email2')!.value).toBe('filled@example.test');
});

it('adds a Confirm password box that looks like the password box and is never sent', () => {
  const page = mount();
  const row = page.byId('fitem_id_ignite_confirm')!;
  const box = page.byId('id_ignite_confirm')!;
  expect(row.querySelector('label')).toMatchObject({ textContent: 'Confirm password', htmlFor: 'id_ignite_confirm', id: 'id_ignite_confirm_label' });
  expect(box.type).toBe('password');
  expect(box.attributes).toEqual({ 'aria-describedby': 'id_error_ignite_confirm' });
  expect(page.byId('id_password')!.attributes.name).toBe('password');
});

it('stops the form and says so while the two passwords differ', () => {
  const page = mount();
  page.type('id_password', 'Secret-pass1');
  page.type('id_ignite_confirm', 'Secret-pass2');
  expect(page.send().prevented).toBe(true);
  expect(page.complaint()).toBe('These passwords do not match');
  expect(page.byId('id_ignite_confirm')!.classes.has('is-invalid')).toBe(true);
  expect(page.byId('id_error_ignite_confirm')!.style.display).toBe('block');
  expect(page.page.activeElement?.id).toBe('id_ignite_confirm');
});

it('stops a form whose Confirm password box was left empty', () => {
  const page = mount();
  page.type('id_password', 'Secret-pass1');
  expect(page.send().prevented).toBe(true);
});

it('lets the form go once the passwords match, and leaves two empty boxes to Moodle', () => {
  const page = mount();
  expect(page.send().prevented).toBe(false);
  page.type('id_password', 'Secret-pass1');
  page.type('id_ignite_confirm', 'Secret-pass1');
  expect(page.send().prevented).toBe(false);
  expect(page.complaint()).toBe('');
});

it('says the passwords differ on leaving the Confirm box, and stops saying it as soon as they match', () => {
  const page = mount();
  page.type('id_password', 'Secret-pass1');
  page.type('id_ignite_confirm', 'Secret', 'input');
  expect(page.complaint()).toBe('');
  page.byId('id_ignite_confirm')!.fire('change');
  expect(page.complaint()).toBe('These passwords do not match');
  page.type('id_ignite_confirm', 'Secret-pass1', 'input');
  expect(page.complaint()).toBe('');
  expect(page.byId('id_ignite_confirm')!.classes.has('is-invalid')).toBe(false);
  expect(page.byId('id_error_ignite_confirm')!.style.display).toBe('');
});

it('starts the Confirm box clean and already matching when Moodle hands back a rejected form', () => {
  const page = mount({ password: 'short', passwordError: 'Passwords must be at least 8 characters long.' });
  const box = page.byId('id_ignite_confirm')!;
  expect(box.value).toBe('short');
  expect(box.classes.has('is-invalid')).toBe(false);
  expect(box.attributes.autofocus).toBeUndefined();
  expect(page.complaint()).toBe('');
  expect(page.byId('id_error_password')!.textContent).toBe('Passwords must be at least 8 characters long.');
});

it('puts a show and hide eye on the password box once the page has loaded, and none on Confirm password', async () => {
  const page = mount();
  expect(page.asked).toEqual([]);
  await page.pageLoaded();
  expect(page.asked).toEqual(['core/templates']);
  const box = page.byId('id_password')!;
  const confirm = page.byId('id_ignite_confirm')!;
  expect(box.parent!.className).toBe('toggle-sensitive-wrapper input-group');
  expect(box.parent!.children.map(child => child.tag)).toEqual(['input', 'button']);
  const eye = box.parent!.children[1];
  expect(eye).toMatchObject({ type: 'button', className: 'toggle-sensitive-btn btn btn-secondary', innerHTML: '<i class="t/hide"></i>' });
  expect(eye.attributes['aria-label']).toBe('Show password');
  eye.fire('click');
  expect([box.type, confirm.type]).toEqual(['text', 'password']);
  expect(eye).toMatchObject({ innerHTML: '<i class="t/show"></i>', attributes: { 'aria-label': 'Hide password' } });
  eye.fire('click');
  expect([box.type, confirm.type]).toEqual(['password', 'password']);
  expect(confirm.parent!.id).toBe('fitem_id_ignite_confirm');
  expect(page.form.all().filter(node => node.tag === 'button')).toHaveLength(1);
});

it('keeps the cursor in a password box that gets its eye while someone is typing in it', async () => {
  const page = mount();
  page.byId('id_password')!.focus();
  await page.pageLoaded();
  expect(page.page.activeElement?.id).toBe('id_password');
});

it('leaves the form working when Moodle modules are not there', async () => {
  const page = mount({ moodleModules: false });
  await page.pageLoaded();
  expect(page.byId('id_password')!.parent!.id).toBe('fitem_id_password');
  page.type('id_password', 'Secret-pass1');
  expect(page.send().prevented).toBe(true);
});

it('sets a form up once, even if the snippet is on the page twice', () => {
  const page = mount({ marked: true });
  expect(page.byId('fitem_id_ignite_confirm')).toBeNull();
  expect(page.byId('id_email')!.events).toEqual({});
  expect(page.pageEvents.DOMContentLoaded).toBeUndefined();
});

it('does nothing more to a sign-up page without the email boxes', () => {
  const page = mount({ emails: false });
  expect(page.form.classes.size).toBe(0);
  expect(page.byId('fitem_id_ignite_confirm')).toBeNull();
});

it('gives the login and sign-up card no border line', () => {
  const card = styles.match(/\n {4}\.login-container \{[\s\S]*?\n {4}\}/)?.[0] ?? '';
  expect(card).toContain('background: #fff;');
  expect(card).not.toContain('border:');
});

it('lets no Moodle page be pulled past its top or bottom edge', () => {
  expect(styles).toMatch(/^html,\nbody \{ overscroll-behavior: none; \}$/m);
});
