import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const backgrounds = Object.fromEntries(['spring', 'summer', 'fall', 'winter', 'launch']
  .map(name => [name, `https://example.test/${name}.jpg`]));
const source = readFileSync(new URL('../../moodle/authentication.html', import.meta.url), 'utf8')
  .match(/<script>([\s\S]*?)<\/script>/)![1]
  .replace('__IGNITE_SEASONAL_BACKGROUNDS__', JSON.stringify(backgrounds));
const launch = new Date('2026-12-24T19:30:00Z'); // 11:30 AM Pacific.

type Node = Record<string, any>;

function mount({ bodyId = 'page-login-index', staff = false, alert = false, storage = true, signup = true } = {}) {
  const store = new Map<string, string>(staff ? [['ignite-staff-login', '1']] : []);
  const bodyClasses = new Set<string>();
  const state: { lock: Node | null; focused: string | null } = { lock: null, focused: null };
  const create = (tag: string): Node => {
    const node: Node = { tag, children: [] as Node[], attributes: {} as Record<string, string>, listeners: {} as Record<string, () => void> };
    node.append = (...children: Node[]) => node.children.push(...children);
    node.setAttribute = (name: string, value: string) => { node.attributes[name] = value; };
    node.addEventListener = (name: string, callback: () => void) => { node.listeners[name] = callback; };
    node.remove = () => { if (state.lock === node) state.lock = null; };
    return node;
  };
  const form = {
    querySelector: (selector: string) => alert && selector === '.alert' ? {}
      : signup && selector === 'a[href*="/login/signup.php"]' ? { href: 'https://example.test/login/signup.php' } : null,
    before: (node: Node) => { state.lock = node; },
  };
  const context = {
    Date, Intl, setTimeout, clearTimeout,
    sessionStorage: storage ? {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
    } : undefined,
    document: {
      body: { id: bodyId, classList: { add: (name: string) => bodyClasses.add(name), remove: (name: string) => bodyClasses.delete(name) } },
      hidden: false,
      createElement: create,
      querySelector: (selector: string) => selector === '.login-container .loginform' ? form : null,
      getElementById: (id: string) => id === 'ignite-launch-lock' ? state.lock
        : id === 'username' ? { focus: () => { state.focused = id; } } : null,
      addEventListener: () => {},
    },
    window: { addEventListener: () => {} },
  };
  runInNewContext(source, context);
  const all = (node: Node): Node[] => [node, ...(node.children as Node[]).flatMap(all)];
  const find = (tag: string) => state.lock ? all(state.lock).find(node => node.tag === tag) : undefined;
  const countdown = () => state.lock ? all(state.lock).filter(node => node.className === 'ignite-launch-lock-unit')
    .map(unit => `${unit.children[0].textContent} ${unit.children[1].textContent}`) : [];
  const colons = () => state.lock ? all(state.lock).filter(node => node.className === 'ignite-launch-lock-colon') : [];
  return { state, store, bodyClasses, context, find, countdown, colons };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-20T22:00:00Z'));
});
afterEach(() => vi.useRealTimers());

it('replaces the login form with the launch announcement', () => {
  const { state, bodyClasses, find, countdown, colons } = mount();
  expect(state.lock?.id).toBe('ignite-launch-lock');
  expect(bodyClasses.has('ignite-launch-locked')).toBe(true);
  expect(find('img')?.src).toBe(backgrounds.launch);
  expect(find('h1')?.textContent).toBe('Launching December 24');
  expect(find('button')?.textContent).toBe('I am part of Ignite staff');
  expect(countdown()).toEqual(['3 days', '21 hours', '30 minutes', '00 seconds']);
  expect(colons().map(colon => [colon.textContent, colon.attributes['aria-hidden']])).toEqual(Array(3).fill([':', 'true']));
});

it('lets students create an account, through Moodle’s own sign-up link', () => {
  const { find } = mount();
  expect(find('a')?.textContent).toBe('Create my account');
  expect(find('a')?.href).toBe('https://example.test/login/signup.php');
  expect(find('a')?.className).toBe('btn ignite-launch-lock-signup');
  expect(find('p')?.textContent).toBe('Student access is locked until launch. Create your account now so you’re ready!');
});

it('offers no account button while Moodle has sign-ups switched off', () => {
  const { find } = mount({ signup: false });
  expect(find('a')).toBeUndefined();
  expect(find('p')?.textContent).toBe('Student access is locked until launch. See you then!');
  expect(find('button')?.textContent).toBe('I am part of Ignite staff');
});

it('counts down every second, with singular units', () => {
  vi.setSystemTime(new Date('2026-12-23T18:28:57Z'));
  const { countdown } = mount();
  expect(countdown()).toEqual(['1 day', '01 hour', '01 minute', '03 seconds']);
  vi.advanceTimersByTime(2000);
  expect(countdown()).toEqual(['1 day', '01 hour', '01 minute', '01 second']);
});

it('opens the form at launch on a page left open', () => {
  vi.setSystemTime(new Date(launch.getTime() - 1000));
  const { state, bodyClasses, countdown } = mount();
  expect(countdown()).toEqual(['0 days', '00 hours', '00 minutes', '01 second']);
  vi.advanceTimersByTime(1000);
  expect(state.lock).toBeNull();
  expect(bodyClasses.has('ignite-launch-locked')).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('opens the form for staff and remembers the choice for the visit', () => {
  const { state, store, bodyClasses, find } = mount();
  find('button')!.listeners.click();
  expect(state.lock).toBeNull();
  expect(bodyClasses.has('ignite-launch-locked')).toBe(false);
  expect(state.focused).toBe('username');
  expect(store.get('ignite-staff-login')).toBe('1');
  expect(vi.getTimerCount()).toBe(0);
});

it('opens the form even when the browser blocks session storage', () => {
  const { state, bodyClasses, find } = mount({ storage: false });
  expect(state.lock).not.toBeNull();
  find('button')!.listeners.click();
  expect(state.lock).toBeNull();
  expect(bodyClasses.has('ignite-launch-locked')).toBe(false);
});

it.each([
  ['staff who already continued', { staff: true }],
  ['a login message such as a wrong password', { alert: true }],
  ['the sign-up page', { bodyId: 'page-login-signup' }],
])('leaves the form alone for %s', (_name, options) => {
  const { state, bodyClasses } = mount(options);
  expect(state.lock).toBeNull();
  expect(bodyClasses.size).toBe(0);
  expect(vi.getTimerCount()).toBe(0);
});

it('leaves the form alone from launch onward', () => {
  vi.setSystemTime(launch);
  const { state, bodyClasses } = mount();
  expect(state.lock).toBeNull();
  expect(bodyClasses.size).toBe(0);
});

it('keeps the launch time where the launch gate plugin reads it', () => {
  // moodle/local/ignite_launchgate refuses student logins until the time on this line of the deployed script.
  const gate = readFileSync(new URL('../../moodle/local/ignite_launchgate/classes/gate.php', import.meta.url), 'utf8');
  expect(gate).toContain(String.raw`LAUNCH_PATTERN = '/const launch = new Date\(\'([^\']+)\'\);/'`);
  const found = source.match(/const launch = new Date\('([^']+)'\);/);
  expect(new Date(found![1]).getTime()).toBe(launch.getTime());
});

it('does not add a second announcement if the enhancement runs again', () => {
  const { state, context } = mount();
  const first = state.lock;
  runInNewContext(source, context);
  expect(state.lock).toBe(first);
  expect(vi.getTimerCount()).toBe(1);
});