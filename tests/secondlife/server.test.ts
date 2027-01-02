import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it, vi } from 'vitest';
import { createGame, GameError, GRACE_SECONDS } from '../../server/secondlife/game';
import { createSecondLifeHandler } from '../../server/secondlife/http';
import { guestCookie, passSecret, readGuest, readPass, signPass } from '../../server/secondlife/pass';
import { cleanLabel, practiceJudge, readVerdict, type Idea, type Verdict } from '../../server/secondlife/judge';
import { memoryStore, pairs } from '../../server/secondlife/store';
import { objectsFor } from '../../src/secondlife/shared/daily';
import { OBJECTS } from '../../src/secondlife/shared/objects';
import type { Failure, Reply } from '../../src/secondlife/shared/protocol';
import { playersIn, REAL_PLAYERS } from '../../src/secondlife/shared/score';

const START = Date.parse('2027-01-05T20:00:00Z');
const DAY = '2027-01-05';
const token = (n: number) => n.toString(16).padStart(32, '0');

/** A judge that gives what the test tells it to: "4 glasses sleeve" is a new idea worth 4, "=g1 anything" is idea g1 again. */
const scripted = async (_object: unknown, answer: string, ideas: Idea[]): Promise<Verdict> => {
  const again = /^=(g\d+)/.exec(answer);
  if (again) return readVerdict({ rating: 1, group: again[1], label: 'ignored', reason: 'Same idea.', shareable: true }, ideas);
  const level = Number(answer[0]);
  return readVerdict({ rating: level, group: 'new', label: answer.slice(2).toLowerCase(), reason: `Rated ${level}.`, shareable: !answer.includes('private') }, ideas);
};

function setup(judge = vi.fn(scripted), limits = {}) {
  const clock = { at: START };
  const store = memoryStore(() => clock.at);
  const game = createGame({ store, prefix: 'test', salt: 'salt', judge, now: () => clock.at, perMinute: 1000, perDay: 10000, gamesPerAddress: 1000, ...limits });
  /** Plays one whole game with the given answers. */
  const play = async (player: string, answers: string[]) => {
    let reply: Reply | null = null;
    for (const [round, answer] of answers.entries()) {
      await game.start(player, round, '10.0.0.1');
      reply = await game.answer(player, round, answer);
    }
    return reply!;
  };
  return { clock, store, game, judge, play };
}

describe('one game', () => {
  it('runs five rounds, adds up the points and ends with the results', async () => {
    const { game, play } = setup();
    const fresh = await game.state(token(1));
    expect(fresh.game).toMatchObject({ day: DAY, number: 5, rounds: [], current: null, total: 0, done: false });
    expect(fresh.game.objects).toEqual(objectsFor(DAY).map((object) => object.id));
    expect([...fresh.game.order].sort()).toEqual([0, 1, 2, 3, 4]);
    const end = await play(token(1), ['1 rag', '2 puppet', '3 eraser', '4 sleeve', '5 nozzle cover']);
    expect(end.game.rounds.map((round) => [round.level, round.points])).toEqual([[1, 10], [2, 25], [3, 50], [4, 75], [5, 100]]);
    expect(end.game).toMatchObject({ total: 260, done: true, current: null });
    expect(end.game.rounds[3]).toMatchObject({ object: objectsFor(DAY)[3].id, answer: '4 sleeve', reason: 'Rated 4.' });
    // The first to finish is compared with a typical day.
    expect(end.results).toMatchObject({ players: 1, typical: true });
    expect(playersIn(end.results!.histogram)).toBeCloseTo(REAL_PLAYERS, 9);
    expect(end.results!.beaten).toBeGreaterThan(50);
    // The day ends at midnight in Los Angeles, 08:00 UTC in winter.
    expect(end.game.nextInMs).toBe(Date.parse('2027-01-06T08:00:00Z') - START);
  });

  it('keeps the clock of a round running when the page is loaded again', async () => {
    const { game, clock } = setup();
    expect((await game.start(token(1), 0, '10.0.0.1')).game.current).toEqual({ round: 0, leftMs: 30000 });
    clock.at += 12000;
    expect((await game.start(token(1), 0, '10.0.0.1')).game.current).toEqual({ round: 0, leftMs: 18000 });
    expect((await game.state(token(1))).game.current).toEqual({ round: 0, leftMs: 18000 });
  });

  it('gives zero for an empty answer and for one that comes too late, without asking the judge', async () => {
    const { game, clock, judge } = setup();
    await game.start(token(1), 0, '10.0.0.1');
    expect((await game.answer(token(1), 0, '')).game.rounds[0]).toMatchObject({ level: 0, points: 0, answer: '' });
    await game.start(token(1), 1, '10.0.0.1');
    clock.at += (30 + GRACE_SECONDS) * 1000 + 1;
    expect((await game.answer(token(1), 1, '5 too late')).game.rounds[1]).toMatchObject({ level: 0, points: 0, answer: '' });
    await game.start(token(1), 2, '10.0.0.1');
    clock.at += (30 + GRACE_SECONDS) * 1000 - 1;
    expect((await game.answer(token(1), 2, '3 just in time')).game.rounds[2]).toMatchObject({ level: 3, points: 50 });
    expect(judge).toHaveBeenCalledTimes(1);
  });

  it('takes one answer a round: sending another changes nothing', async () => {
    const { game, judge } = setup();
    await game.start(token(1), 0, '10.0.0.1');
    const first = await game.answer(token(1), 0, '2 puppet');
    const second = await game.answer(token(1), 0, '5 something better');
    expect(second.game.rounds).toEqual(first.game.rounds);
    expect(second.game.total).toBe(25);
    expect(judge).toHaveBeenCalledTimes(1);
  });

  it('refuses an answer to a round that was not started, and a second start of a finished round', async () => {
    const { game } = setup();
    await expect(game.answer(token(1), 0, '3 idea')).rejects.toMatchObject({ code: 'not_started' });
    await game.start(token(1), 0, '10.0.0.1');
    await expect(game.answer(token(1), 1, '3 idea')).rejects.toMatchObject({ code: 'not_started' });
    await game.answer(token(1), 0, '3 idea');
    expect((await game.start(token(1), 0, '10.0.0.1')).game.current).toBeNull();
    await expect(game.results(token(1))).rejects.toBeInstanceOf(GameError);
  });

  it('keeps the first answer when the judge fails, and rates that one on the next try', async () => {
    let broken = true;
    const judge = vi.fn(async (object: unknown, answer: string, ideas: Idea[]) => { if (broken) throw new Error('down'); return scripted(object, answer, ideas); });
    const { game, clock } = setup(judge);
    await game.start(token(1), 0, '10.0.0.1');
    await expect(game.answer(token(1), 0, '4 first idea')).rejects.toMatchObject({ code: 'judge_unavailable', status: 502 });
    expect((await game.state(token(1))).game).toMatchObject({ rounds: [], current: { round: 0, leftMs: 0 } });
    broken = false;
    clock.at += 120000;
    const again = await game.answer(token(1), 0, '5 a different idea');
    expect(again.game.rounds[0]).toMatchObject({ answer: '4 first idea', level: 4 });
  });

  it('holds off a second request for the same player while the first is being rated', async () => {
    let release = () => {};
    const judge = vi.fn((object: unknown, answer: string, ideas: Idea[]) => new Promise<Verdict>((done) => { release = () => done(scripted(object, answer, ideas)); }));
    const { game } = setup(judge);
    await game.start(token(1), 0, '10.0.0.1');
    const first = game.answer(token(1), 0, '3 idea');
    await vi.waitFor(() => expect(judge).toHaveBeenCalled());
    await expect(game.answer(token(1), 0, '3 idea')).rejects.toMatchObject({ code: 'in_progress', status: 409 });
    release();
    expect((await first).game.rounds).toHaveLength(1);
    expect((await game.answer(token(1), 0, '3 idea')).game.rounds).toHaveLength(1);
  });

  it('starts a new game on the next day', async () => {
    const { game, clock, play } = setup();
    await play(token(1), ['1 a b', '1 c d', '1 e f', '1 g h', '1 i j']);
    clock.at = Date.parse('2027-01-06T08:00:01Z');
    expect((await game.state(token(1))).game).toMatchObject({ day: '2027-01-06', number: 6, rounds: [], done: false });
  });
});

describe('everyone together', () => {
  it('rates the same answer once, and the same idea in other words the same', async () => {
    const { game, judge } = setup();
    await game.start(token(1), 0, '10.0.0.1');
    await game.answer(token(1), 0, '4 Glasses Sleeve');
    await game.start(token(2), 0, '10.0.0.2');
    const same = await game.answer(token(2), 0, '4  glasses sleeve!');
    expect(same.game.rounds[0]).toMatchObject({ level: 4, reason: 'Rated 4.' });
    expect(judge).toHaveBeenCalledTimes(1);
    await game.start(token(3), 0, '10.0.0.3');
    const reworded = await game.answer(token(3), 0, '=g1 a cover to keep my glasses safe');
    expect(reworded.game.rounds[0]).toMatchObject({ level: 4, points: 75 });
    expect(judge).toHaveBeenCalledTimes(2);
    expect(judge.mock.calls[1][2]).toEqual([{ id: 'g1', label: 'glasses sleeve', level: 4, count: 2, shareable: true }]);
  });

  it('lowers a common idea once real answers show it is common, and never changes a score already given', async () => {
    const { game } = setup();
    const scores: number[] = [];
    for (let i = 0; i < 24; i++) {
      await game.start(token(i), 0, '10.0.0.1');
      // Most say the same thing. Every fourth player has an idea of their own.
      const reply = await game.answer(token(i), 0, i % 4 === 3 ? `3 own idea ${'abcdefgh'[i >> 2]}` : (i ? '=g1 puppet again' : '3 hand puppet'));
      scores.push(reply.game.rounds[0].level);
    }
    // Up to 19 answers there is too little to go on. From the 20th on, three in four is far too common for more than Kindling.
    expect(scores.slice(0, 19).every((level) => level === 3)).toBe(true);
    expect(scores[20]).toBe(1);
    expect(scores[23]).toBe(3);
    const late = await game.state(token(20));
    expect(late.game.rounds[0].reason).toBe('Same idea. Many players had this idea today, so it scores as Kindling.');
    expect((await game.state(token(0))).game.rounds[0]).toMatchObject({ level: 3, points: 50 });
  });

  it('counts a finished game once and compares only finished games', async () => {
    const { game, play, store } = setup();
    // Enough players for the day's own curve: six ended on each of the five totals.
    const totals = Array.from({ length: REAL_PLAYERS }, (_, i) => [10, 25, 50, 75, 100][Math.floor(i / 6)]);
    for (const [i, points] of totals.entries()) {
      const level = [10, 25, 50, 75, 100].indexOf(points) + 1;
      await play(token(i), [`${level} idea number ${i}`, '', '', '', '']);
    }
    // Someone who is still playing is not in the numbers.
    await game.start(token(99), 0, '10.0.0.9');
    await game.answer(token(99), 0, '5 unfinished idea');
    const top = await game.results(token(29));
    expect(top.results).toEqual(expect.objectContaining({ players: 30, typical: false, histogram: { 10: 6, 25: 6, 50: 6, 75: 6, 100: 6 } }));
    // 100 points beat the 24 below, out of 29 others. The five other players with 100 are ties.
    expect(top.results!.beaten).toBe(82);
    expect((await game.results(token(12))).results!.beaten).toBe(41);
    await game.answer(token(29), 4, '');
    expect(pairs((await store.run([['HGETALL', `test:${DAY}:scores`]]))[0]).reduce((sum, [, players]) => sum + Number(players), 0)).toBe(30);
  });

  it('leans on a typical day until enough players have finished, then shows the day’s own curve', async () => {
    const { game, play } = setup();
    // Everyone has an idea of their own, so none is marked down for being common.
    for (let i = 0; i < REAL_PLAYERS - 1; i++) await play(token(i), [`2 idea number ${i}`, '', '', '', '']);
    const before = (await game.results(token(0))).results!;
    expect(before).toMatchObject({ players: REAL_PLAYERS - 1, typical: true });
    // One typical game is still in the curve, spread over the totals it could have.
    expect(playersIn(before.histogram)).toBeCloseTo(REAL_PLAYERS, 9);
    expect(before.histogram[25]).toBeGreaterThan(REAL_PLAYERS - 1);
    expect(before.histogram[25]).toBeLessThan(REAL_PLAYERS - 0.9);
    await play(token(50), ['2 one more idea', '', '', '', '']);
    expect((await game.results(token(0))).results).toMatchObject({ players: REAL_PLAYERS, typical: false, histogram: { 25: REAL_PLAYERS }, beaten: 0 });
  });

  it('shows other players’ good ideas in the judge’s words, never the player’s own idea or one not fit to share', async () => {
    const { game, play } = setup();
    await play(token(1), ['4 door stopper', '', '', '', '']);
    await play(token(2), ['5 earring finder', '', '', '', '']);
    await play(token(3), ['2 hand puppet', '', '', '', '']);
    await play(token(4), ['4 private joke', '', '', '', '']);
    await play(token(5), ['3 phone stand', '', '', '', '']);
    await play(token(6), ['3 Call 555 0100 now', '', '', '', '']);
    const mine = (await game.results(token(1))).results!.rounds;
    expect(mine[0]).toEqual({ similar: null, ideas: ['earring finder', 'phone stand'] });
    expect(mine[1]).toEqual({ similar: null, ideas: [] });
    expect((await game.results(token(3))).results!.rounds[0].ideas).toEqual(['earring finder', 'door stopper', 'phone stand']);
  });

  it('gives the share of players with a similar idea once enough have answered', async () => {
    const { game, play } = setup();
    await play(token(0), ['3 hand puppet', '', '', '', '']);
    for (let i = 1; i < 11; i++) await play(token(i), [i < 3 ? '=g1 puppet' : `2 idea ${'abcdefghijk'[i]}`, '', '', '', '']);
    const rounds = (await game.results(token(0))).results!.rounds;
    // 2 of the 10 others
    expect(rounds[0].similar).toBe(20);
    expect(rounds[1].similar).toBeNull();
  });

  it('stops when the judge has rated its share for the minute, the day or one address', async () => {
    const busy = setup(undefined, { perMinute: 2 });
    for (const [i, answer] of ['1 aa bb', '1 cc dd'].entries()) { await busy.game.start(token(i), 0, '10.0.0.1'); await busy.game.answer(token(i), 0, answer); }
    await busy.game.start(token(7), 0, '10.0.0.1');
    await expect(busy.game.answer(token(7), 0, '1 ee ff')).rejects.toMatchObject({ code: 'busy', status: 429 });
    busy.clock.at += 61000;
    expect((await busy.game.answer(token(7), 0, 'ignored')).game.rounds[0]).toMatchObject({ answer: '1 ee ff', level: 1 });

    const full = setup(undefined, { perDay: 1 });
    await full.game.start(token(1), 0, '10.0.0.1');
    await full.game.answer(token(1), 0, '1 aa bb');
    await full.game.start(token(2), 0, '10.0.0.1');
    await expect(full.game.answer(token(2), 0, '1 cc dd')).rejects.toMatchObject({ code: 'full' });

    const crowded = setup(undefined, { gamesPerAddress: 2 });
    await crowded.game.start(token(1), 0, '10.0.0.1');
    await crowded.game.start(token(2), 0, '10.0.0.1');
    await expect(crowded.game.start(token(3), 0, '10.0.0.1')).rejects.toMatchObject({ code: 'too_many_games' });
    expect((await crowded.game.start(token(3), 0, '10.0.0.2')).game.current).toMatchObject({ round: 0 });
  });
});

describe('the judge’s answer', () => {
  const ideas: Idea[] = [{ id: 'g1', label: 'hand puppet', level: 2, count: 9, shareable: true }];

  it('keeps the rating of an idea that is already known', () => {
    expect(readVerdict({ rating: 5, group: 'g1', label: 'sock theatre', reason: ' Nice. ', shareable: true }, ideas)).toEqual({ level: 2, group: 'g1', label: 'hand puppet', reason: 'Nice.', shareable: true });
    expect(readVerdict({ rating: 0, group: 'g1', label: 'none', reason: 'That would not work.', shareable: false }, ideas)).toMatchObject({ level: 0, group: '' });
    expect(readVerdict({ rating: 4, group: 'g7', label: 'Glasses Sleeve', reason: 'Smart.', shareable: true }, ideas)).toMatchObject({ level: 4, group: 'new', label: 'glasses sleeve', shareable: true });
  });

  it('refuses a verdict that is not whole', () => {
    expect(() => readVerdict({ rating: 6, group: 'new', label: 'x', reason: 'y', shareable: true }, ideas)).toThrow();
    expect(() => readVerdict({ rating: 3, group: 'new', label: 'phone stand', reason: '', shareable: true }, ideas)).toThrow();
  });

  it('only lets a few plain words through as a label for other students', () => {
    expect(cleanLabel('  Eraser for a   Whiteboard ')).toBe('eraser for a whiteboard');
    for (const bad of ['call 555 0100', 'visit example.com', 'a', 'one two three four five six seven eight nine', 'hi <b>there</b>', 7, null]) expect(cleanLabel(bad)).toBe('');
    expect(readVerdict({ rating: 3, group: 'new', label: 'see example.com', reason: 'Fine.', shareable: true }, ideas)).toMatchObject({ label: '', shareable: false });
  });

  it('has a practice judge for development that follows the first word', () => {
    const sock = OBJECTS.find((object) => object.id === 'sock')!;
    expect(practiceJudge(sock, 'inferno cover a vacuum nozzle', []).level).toBe(5);
    expect(practiceJudge(sock, 'inferno cover a vacuum nozzle', []).shareable).toBe(false);
    expect(practiceJudge(sock, 'kindling rag', []).level).toBe(1);
    expect(practiceJudge(sock, 'zero', []).level).toBe(0);
    expect(practiceJudge(sock, 'wearing it on a foot', []).level).toBe(0);
    expect(practiceJudge(sock, 'a phone stand', [])).toEqual(practiceJudge(sock, 'A phone stand!', []));
  });
});

describe('POST /api/second-life', () => {
  const player = token(7);
  const keys = {
    ANTHROPIC_API_KEY: 'test-key', WEBSITE_BASE_URL: 'https://ignite.test', ALLOWED_ORIGINS: 'https://ignite.test', UPSTASH_REDIS_REST_URL: 'https://redis.test',
    UPSTASH_REDIS_REST_TOKEN: 'test-token', RATE_LIMIT_SALT: 's'.repeat(40), SOL_MENTOR_SECRET: 'm'.repeat(40),
  };
  /** The cookie the Learning Hub gives someone who is signed in there. */
  const pass = (env: Record<string, string>, who = player, until = START / 1000 + 3600) => `other=1; ignite_second_life=${signPass(passSecret({ ...env, VERCEL: undefined })!, who, until)}`;
  async function call(body: unknown, { env = {}, origin = 'http://127.0.0.1:5190', method = 'POST', store = memoryStore(), fetcher, cookie = pass(env) }: { env?: Record<string, string>; origin?: string; method?: string; store?: ReturnType<typeof memoryStore>; fetcher?: typeof fetch; cookie?: string } = {}) {
    const headers: Record<string, string> = { origin, cookie, 'content-type': 'application/json', 'x-vercel-forwarded-for': '203.0.113.9' };
    const sent: { status: number; body: string; headers: Record<string, unknown> } = { status: 0, body: '', headers: {} };
    const res = { setHeader: (name: string, value: unknown) => { sent.headers[name] = value; }, end: (text: string) => { sent.body = text; }, set statusCode(value: number) { sent.status = value; } };
    const failing: typeof fetch = async () => { throw new Error('No network in tests.'); };
    await createSecondLifeHandler({ env, store, fetcher: fetcher ?? failing, now: () => START })({ method, headers, body, socket: { remoteAddress: '127.0.0.1' } } as unknown as IncomingMessage, res as unknown as ServerResponse);
    return { status: sent.status, headers: sent.headers, json: JSON.parse(sent.body) as Reply & Failure };
  }

  it('plays with the practice judge on a computer with no keys, and says so', async () => {
    const store = memoryStore();
    const state = await call({ action: 'state' }, { store });
    expect(state.status).toBe(200);
    expect(state.headers['Cache-Control']).toBe('no-store');
    expect(state.json.game).toMatchObject({ day: DAY, practice: true, rounds: [] });
    await call({ action: 'start', round: 0 }, { store });
    const scored = await call({ action: 'answer', round: 0, answer: 'bonfire  hold a door open' }, { store });
    expect(scored.json.game.rounds[0]).toMatchObject({ answer: 'bonfire hold a door open', level: 4, points: 75 });
    expect((await call({ action: 'results' }, { store })).json.error.code).toBe('not_finished');
  });

  it('lets only people who are signed in to the Learning Hub past the first round, and tells the page to ask them to', async () => {
    const live = { env: { ...keys, VERCEL: '1', VERCEL_ENV: 'production' }, origin: 'https://ignite.test' };
    const asked = { status: 401, json: { error: { code: 'sign_in' } } };
    const good = pass(live.env), other = `ignite_second_life=${signPass('x'.repeat(40), player, START / 1000 + 3600)}`;
    expect((await call({ action: 'state' }, { ...live, cookie: good })).status).toBe(200);
    for (const cookie of ['', 'ignite_second_life=', 'ignite_second_life=a.b.c', other, pass(live.env, player, START / 1000), good.replace(player, token(8)), good.replace(String(START / 1000 + 3600), String(START / 1000 + 7200)), good.slice(0, -1)]) {
      expect((await call({ action: 'state' }, { ...live, cookie })).json.game, cookie).toMatchObject({ guest: true, rounds: [] });
      for (const request of [{ action: 'start', round: 1, player }, { action: 'answer', round: 1, answer: 'a lamp' }, { action: 'results' }]) expect(await call(request, { ...live, cookie }), cookie).toMatchObject(asked);
    }
    // Without the secret it shares with the Hub the website lets nobody in, rather than everybody.
    expect(await call({ action: 'state' }, { ...live, env: { ...live.env, SOL_MENTOR_SECRET: 'short' }, cookie: good })).toMatchObject({ status: 503, json: { error: { code: 'unavailable' } } });
  });

  describe('the free round', () => {
    /** One browser: it keeps the guest cookie it is given, and has the Hub's pass once it is signed in. */
    const browser = (setting: Record<string, unknown> = {}) => {
      const store = (setting.store as ReturnType<typeof memoryStore> | undefined) ?? memoryStore();
      const jar = { guest: '', pass: '' };
      const ask = async (request: unknown) => {
        const reply = await call(request, { ...setting, store, cookie: [jar.guest, jar.pass].filter(Boolean).join('; ') });
        const given = reply.headers['Set-Cookie'];
        if (given) jar.guest = String(given).split(';')[0];
        return reply;
      };
      return { jar, store, ask };
    };
    const signIn = { status: 401, json: { error: { code: 'sign_in' } } };

    it('is open to everyone, and the second round is not', async () => {
      const { ask, jar } = browser();
      expect((await ask({ action: 'state' })).json.game).toMatchObject({ guest: true, rounds: [], current: null });
      expect(jar.guest).toBe('');
      expect((await ask({ action: 'start', round: 0 })).json.game).toMatchObject({ guest: true, current: { round: 0, leftMs: 30000 } });
      expect(readGuest(jar.guest)).toEqual({ token: expect.stringMatching(/^[a-f0-9]{32}$/) as string, began: START });
      expect((await ask({ action: 'answer', round: 0, answer: 'flame  a lamp shade' })).json.game).toMatchObject({ guest: true, total: 50, done: false });
      // Starting it again, or coming back, gives no second try.
      expect((await ask({ action: 'start', round: 0 })).json.game).toMatchObject({ current: null, rounds: [{ points: 50 }] });
      expect((await ask({ action: 'state' })).json.game.rounds).toHaveLength(1);
      for (const request of [{ action: 'start', round: 1 }, { action: 'answer', round: 1, answer: 'a hat' }, { action: 'results' }]) expect(await ask(request)).toMatchObject(signIn);
    });

    it('moves into the account the player signs in with, and the game goes on from there', async () => {
      const { ask, jar } = browser();
      await ask({ action: 'start', round: 0 });
      await ask({ action: 'answer', round: 0, answer: 'flame  a lamp shade' });
      jar.pass = pass({}, token(5));
      const back = (await ask({ action: 'state' })).json.game;
      expect(back).toMatchObject({ total: 50, rounds: [{ answer: 'flame a lamp shade' }] });
      expect(back.guest).toBeUndefined();
      await ask({ action: 'start', round: 1 });
      expect((await ask({ action: 'answer', round: 1, answer: 'spark  a door stop' })).json.game).toMatchObject({ total: 75 });
      // A second account in the same browser does not get the same round.
      jar.pass = pass({}, token(6));
      expect((await ask({ action: 'state' })).json.game.rounds).toHaveLength(0);
    });

    it('never touches a game the account has already begun', async () => {
      const store = memoryStore();
      await call({ action: 'start', round: 0 }, { store, cookie: pass({}, token(5)) });
      await call({ action: 'answer', round: 0, answer: 'kindling  a cleaning rag' }, { store, cookie: pass({}, token(5)) });
      const { ask, jar } = browser({ store });
      await ask({ action: 'start', round: 0 });
      await ask({ action: 'answer', round: 0, answer: 'inferno  a dropped earring finder' });
      jar.pass = pass({}, token(5));
      expect((await ask({ action: 'state' })).json.game).toMatchObject({ total: 10 });
    });

    it('is free once in a browser, and stays behind when someone signs in much later', async () => {
      const yesterday = guestCookie({ token: token(7), began: START - 86400000 }, true);
      expect(yesterday).toMatch(/; Path=\/api\/second-life; Max-Age=31536000; HttpOnly; SameSite=Lax; Secure$/);
      const cookie = yesterday.split(';')[0];
      for (const request of [{ action: 'state' }, { action: 'start', round: 0 }]) expect(await call(request, { cookie })).toMatchObject(signIn);
      expect((await call({ action: 'state' }, { cookie: `${cookie}; ${pass({}, token(5))}` })).status).toBe(200);
      const store = memoryStore();
      const early = guestCookie({ token: token(7), began: START - 3600000 }, false).split(';')[0];
      await call({ action: 'start', round: 0 }, { store, cookie: early });
      await call({ action: 'answer', round: 0, answer: 'flame  a lamp shade' }, { store, cookie: early });
      expect((await call({ action: 'state' }, { store, cookie: `${early}; ${pass({}, token(5))}` })).json.game.rounds).toHaveLength(0);
    });
  });

  it('knows the player by the pass alone: one account has one game on every device', async () => {
    const store = memoryStore();
    await call({ action: 'start', round: 0 }, { store });
    await call({ action: 'answer', round: 0, answer: 'flame  a lamp shade' }, { store });
    expect((await call({ action: 'state' }, { store, cookie: pass({}, player, START / 1000 + 60) })).json.game.rounds).toHaveLength(1);
    // Naming another player in the request changes nothing, and another account has a game of its own.
    expect((await call({ action: 'state', player: token(9) }, { store })).json.game.rounds).toHaveLength(1);
    expect((await call({ action: 'state' }, { store, cookie: pass({}, token(9)) })).json.game.rounds).toHaveLength(0);
  });

  it('reads the pass the Hub signs', () => {
    // tests/ignite-second-life.php has the Hub sign this very one.
    const signed = signPass('0123456789abcdef0123456789abcdef', 'bf38a6fdf02a2a5ad1d6b4bd9bd7e9b0', 1800000000);
    expect(signed).toBe('bf38a6fdf02a2a5ad1d6b4bd9bd7e9b0.1800000000.a620f12b8ed47da36dabd3c262bda02348f4edcd9f7da8466204bc114423588c');
    expect(readPass(`ignite_second_life=${signed}`, '0123456789abcdef0123456789abcdef', 1799999999000)).toBe('bf38a6fdf02a2a5ad1d6b4bd9bd7e9b0');
    expect(readPass(`ignite_second_life=${signed}`, '0123456789abcdef0123456789abcdef', 1800000000000)).toBeNull();
  });

  it('fails closed on the website without its keys, and never uses the practice judge there', async () => {
    expect(await call({ action: 'state' }, { env: { VERCEL: '1' } })).toMatchObject({ status: 503, json: { error: { code: 'unavailable' } } });
    const store = memoryStore();
    const live = { env: { ...keys, VERCEL: '1', VERCEL_ENV: 'production' }, origin: 'https://ignite.test', store };
    expect((await call({ action: 'state' }, live)).json.game.practice).toBeUndefined();
    await call({ action: 'start', round: 0 }, live);
    // The real judge is asked, and a failure there is an error for the player, not a made-up score.
    expect(await call({ action: 'answer', round: 0, answer: 'inferno idea here' }, live)).toMatchObject({ status: 502, json: { error: { code: 'judge_unavailable' } } });
  });

  it('asks the judge with the day’s object and reads its verdict', async () => {
    const store = memoryStore();
    const requests: { url: string; body: Record<string, unknown>; key: string | null }[] = [];
    const fetcher: typeof fetch = async (input, init) => {
      const request = new Request(input as string, init);
      requests.push({ url: request.url, body: await request.clone().json() as Record<string, unknown>, key: request.headers.get('authorization') ?? request.headers.get('x-api-key') });
      return new Response(JSON.stringify({
        id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 },
        content: [{ type: 'text', text: JSON.stringify({ rating: 4, group: 'new', label: 'door wedge', reason: 'Clever use of its shape.', shareable: true }) }],
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const live = { env: { ...keys, VERCEL: '1', VERCEL_ENV: 'production' }, origin: 'https://ignite.test', store, fetcher };
    await call({ action: 'start', round: 0 }, live);
    const scored = await call({ action: 'answer', round: 0, answer: 'wedge a door open' }, live);
    expect(scored.json.game.rounds[0]).toMatchObject({ level: 4, points: 75, reason: 'Clever use of its shape.' });
    expect(requests).toHaveLength(1);
    expect(requests[0].url).toContain('/v1/messages');
    expect(requests[0].key).toContain('test-key');
    expect(requests[0].body).toMatchObject({ model: 'claude-opus-5-6', fallbacks: 'default', output_config: { effort: 'low', format: { type: 'json_schema' } } });
    const asked = JSON.parse((requests[0].body.messages as { content: string }[])[0].content) as Record<string, unknown>;
    expect(asked).toEqual({ object: objectsFor(DAY)[0].name, normal_use: objectsFor(DAY)[0].usual, ideas_so_far: [], answer: 'wedge a door open' });
    // Production numbers live under their own name.
    expect(pairs((await store.run([['HGETALL', `sl:${DAY}:o:${objectsFor(DAY)[0].id}:counts`]]))[0])).toEqual([['_all', '1'], ['g1', '1']]);
  });

  it('refuses other websites, other methods and broken requests', async () => {
    expect((await call({ action: 'state' }, { origin: 'https://elsewhere.example' })).status).toBe(403);
    expect((await call({ action: 'state' }, { origin: '' })).status).toBe(403);
    expect((await call({ action: 'state' }, { env: { ...keys, VERCEL: '1' }, origin: 'http://localhost:5173' })).status).toBe(403);
    expect((await call({ action: 'state' }, { method: 'GET' })).status).toBe(405);
    expect((await call({ action: 'cheat' })).status).toBe(400);
    expect((await call({ action: 'answer', round: 0, answer: 'x'.repeat(5000) })).status).toBe(413);
  });
});
