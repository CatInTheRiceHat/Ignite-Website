import { createHash, createHmac } from 'node:crypto';
import { dayKey, gameNumber, nextDayAt, objectsFor, throwOrder } from '../../src/secondlife/shared/daily.js';
import type { EverydayObject } from '../../src/secondlife/shared/objects.js';
import { answerKey, isRound, type GameView, type Reply, type ResultsView, type RoundResult, type RoundStats } from '../../src/secondlife/shared/protocol.js';
import { isLevel, pointsFor, ratingOf, ROUND_SECONDS, ROUNDS, type Level } from '../../src/secondlife/shared/ratings.js';
import { dayCurve, percentBeaten, playersIn, rarityCap, similarShare, type Histogram } from '../../src/secondlife/shared/score.js';
import type { Idea, Verdict } from './judge.js';
import { pairs, type Store } from './store.js';

// One player's day of Second Life, and what everyone's answers add up to. The clock of a round runs here, on the server, so
// loading the page again can neither give more time nor a second try.

/** How many seconds late an answer may arrive. The page sends it when its own clock runs out, and that takes a moment. */
export const GRACE_SECONDS = 4;
/** How long a day's games and answers are kept, in seconds. */
const KEEP = 4 * 86400;
/** How many other players' ideas one round shows. */
const IDEAS_SHOWN = 3;

export class GameError extends Error {
  code: string;
  status: number;
  retryAfter?: number;
  constructor(code: string, status: number, retryAfter?: number) {
    super(code);
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

type SavedRound = RoundResult & { group: string };
interface Saved { order: number[]; rounds: SavedRound[]; pending: { round: number; at: number; answer?: string } | null; done: boolean }

export interface GameSetup {
  store: Store;
  /** Goes in front of every key, so the website and its test copies never share numbers. */
  prefix: string;
  /** Players are kept under a scrambled name, never under the one their browser sends. */
  salt: string;
  judge: (object: EverydayObject, answer: string, ideas: Idea[]) => Promise<Verdict>;
  now?: () => number;
  /** The most answers the judge rates in one minute and in one day, for everyone together. */
  perMinute: number;
  perDay: number;
  /** The most new games from one network address in a day. A school shares one address. */
  gamesPerAddress: number;
  practice?: boolean;
}

const readSaved = (text: unknown): Saved | null => {
  if (typeof text !== 'string') return null;
  try {
    const saved = JSON.parse(text) as Saved;
    const whole = Array.isArray(saved.order) && saved.order.length === ROUNDS && Array.isArray(saved.rounds) && saved.rounds.length <= ROUNDS && saved.rounds.every(isRound);
    return whole ? saved : null;
  } catch { return null; }
};

export function createGame({ store, prefix, salt, judge, now = Date.now, perMinute, perDay, gamesPerAddress, practice }: GameSetup) {
  const scramble = (kind: string, value: string) => createHmac('sha256', salt).update(`${kind}:${value}`).digest('hex').slice(0, 32);
  const keys = (day: string, player: string) => {
    const base = `${prefix}:${day}`;
    return {
      game: `${base}:g:${player}`, lock: `${base}:lock:${player}`, done: `${base}:done:${player}`, scores: `${base}:scores`, judged: `${base}:judged`,
      address: (address: string) => `${base}:ip:${address}`,
      ideas: (object: string) => `${base}:o:${object}:ideas`,
      counts: (object: string) => `${base}:o:${object}:counts`,
      next: (object: string) => `${base}:o:${object}:next`,
      answer: (object: string, answer: string) => `${base}:o:${object}:a:${createHash('sha256').update(answer).digest('hex').slice(0, 32)}`,
    };
  };
  type Keys = ReturnType<typeof keys>;

  const load = async (key: Keys, day: string, player: string): Promise<Saved> => {
    const [text] = await store.run([['GET', key.game]]);
    return readSaved(text) ?? { order: throwOrder(day, player), rounds: [], pending: null, done: false };
  };
  const save = (key: Keys, saved: Saved) => store.run([['SET', key.game, JSON.stringify(saved), 'EX', KEEP]]);

  const view = (day: string, saved: Saved, at: number): GameView => ({
    day, number: gameNumber(day), objects: objectsFor(day).map((object) => object.id), order: saved.order,
    rounds: saved.rounds.map(({ object, answer, level, points, reason }) => ({ object, answer, level, points, reason })),
    current: saved.pending ? { round: saved.pending.round, leftMs: saved.pending.answer === undefined ? Math.max(0, saved.pending.at + ROUND_SECONDS * 1000 - at) : 0 } : null,
    total: saved.rounds.reduce((sum, round) => sum + round.points, 0),
    done: saved.done, nextInMs: nextDayAt(at) - at,
    ...(practice ? { practice: true as const } : {}),
  });

  /** The ideas players gave for one object so far, with how many players had each. */
  const ideasFor = async (key: Keys, object: string) => {
    const [ideas, counts] = await store.run([['HGETALL', key.ideas(object)], ['HGETALL', key.counts(object)]]);
    const count = new Map(pairs(counts));
    const list: Idea[] = [];
    for (const [id, text] of pairs(ideas)) {
      try {
        const { label, level, shareable } = JSON.parse(text) as Idea;
        if (typeof label === 'string' && isLevel(level)) list.push({ id, label, level, shareable: shareable === true, count: Number(count.get(id)) || 0 });
      } catch { /* A broken entry is left out. */ }
    }
    return { list, all: Number(count.get('_all')) || 0 };
  };

  /** Rates one answer. The same answer to the same object always gets the same rating, and so does the same idea in other words. */
  const rate = async (key: Keys, object: EverydayObject, answer: string): Promise<{ level: Level; group: string; reason: string }> => {
    const same = answerKey(answer);
    if (!same) return { level: 0, group: '', reason: 'That does not describe a use yet. Try a few words next round.' };
    const [known] = await store.run([['GET', key.answer(object.id, same)]]);
    if (typeof known === 'string') {
      try {
        const kept = JSON.parse(known) as { level: Level; group: string; reason: string };
        if (isLevel(kept.level) && typeof kept.group === 'string' && typeof kept.reason === 'string') return kept;
      } catch { /* Rated again below. */ }
    }
    const minute = `${prefix}:minute:${Math.floor(now() / 60000)}`;
    const [inMinute, , inDay] = await store.run([['INCR', minute], ['EXPIRE', minute, 120], ['INCR', key.judged], ['EXPIRE', key.judged, KEEP]]);
    if (Number(inMinute) > perMinute) throw new GameError('busy', 429, 20);
    if (Number(inDay) > perDay) throw new GameError('full', 429, Math.ceil((nextDayAt(now()) - now()) / 1000));
    const { list } = await ideasFor(key, object.id);
    const verdict = await judge(object, answer, list).catch(() => { throw new GameError('judge_unavailable', 502); });
    let { group } = verdict;
    if (verdict.level > 0 && group === 'new') {
      const [next] = await store.run([['INCR', key.next(object.id)], ['EXPIRE', key.next(object.id), KEEP]]);
      group = `g${Number(next)}`;
      await store.run([
        ['HSET', key.ideas(object.id), group, JSON.stringify({ label: verdict.label, level: verdict.level, shareable: verdict.shareable })],
        ['EXPIRE', key.ideas(object.id), KEEP],
      ]);
    }
    const rated = { level: verdict.level, group: verdict.level > 0 ? group : '', reason: verdict.reason };
    await store.run([['SET', key.answer(object.id, same), JSON.stringify(rated), 'EX', KEEP]]);
    return rated;
  };

  const results = async (key: Keys, saved: Saved): Promise<ResultsView> => {
    const total = saved.rounds.reduce((sum, round) => sum + round.points, 0);
    const [scores, ...perRound] = await store.run([['HGETALL', key.scores], ...saved.rounds.flatMap((round) => [['HGETALL', key.ideas(round.object)], ['HGETALL', key.counts(round.object)]])]);
    const histogram: Histogram = {};
    for (const [score, players] of pairs(scores)) if (Number(players) > 0) histogram[Number(score)] = Number(players);
    const players = playersIn(histogram);
    const rounds = saved.rounds.map((round, i): RoundStats => {
      const count = new Map(pairs(perRound[i * 2 + 1]));
      const ideas: { label: string; level: Level; count: number }[] = [];
      for (const [id, text] of pairs(perRound[i * 2])) {
        if (id === round.group) continue;
        try {
          const idea = JSON.parse(text) as Idea;
          // Only the judge's own short words are shown, never what a player typed, and only for ideas it found fit to share.
          if (idea.shareable === true && typeof idea.label === 'string' && idea.label && isLevel(idea.level) && idea.level >= 3) ideas.push({ label: idea.label, level: idea.level, count: Number(count.get(id)) || 0 });
        } catch { /* A broken entry is left out. */ }
      }
      ideas.sort((a, b) => b.level - a.level || a.count - b.count || a.label.localeCompare(b.label));
      return {
        similar: round.group ? similarShare(Number(count.get(round.group)) || 0, Number(count.get('_all')) || 0) : null,
        ideas: ideas.slice(0, IDEAS_SHOWN).map((idea) => idea.label),
      };
    });
    // While few have finished, the curve leans on a typical day, and the page says so.
    const curve = dayCurve(histogram);
    return { players, histogram: curve.histogram, typical: curve.typical, beaten: percentBeaten(curve.histogram, total), rounds };
  };

  const reply = async (key: Keys, day: string, saved: Saved): Promise<Reply> => ({ game: view(day, saved, now()), ...(saved.done ? { results: await results(key, saved) } : {}) });

  return {
    /** Moves the free round someone played before signing in into their account's game, unless that game has already begun. */
    adopt: async (token: string, guest: string): Promise<void> => {
      const day = dayKey(now());
      const [to, from] = [keys(day, scramble('player', token)), scramble('player', guest)];
      const begun = (saved: Saved) => saved.rounds.length > 0 || !!saved.pending;
      if (begun(await load(to, day, scramble('player', token)))) return;
      const played = await load(keys(day, from), day, from);
      if (!begun(played)) return;
      // One free round goes to one account.
      const [first] = await store.run([['SET', `${prefix}:${day}:moved:${from}`, '1', 'NX', 'EX', KEEP]]);
      if (first) await save(to, played);
    },

    /** Where the player's game stands today. */
    state: async (token: string): Promise<Reply> => {
      const day = dayKey(now());
      const player = scramble('player', token);
      const key = keys(day, player);
      return reply(key, day, await load(key, day, player));
    },

    /** Starts the clock of a round. A round that already runs keeps its clock. */
    start: async (token: string, round: number, address: string): Promise<Reply> => {
      const day = dayKey(now());
      const player = scramble('player', token);
      const key = keys(day, player);
      const saved = await load(key, day, player);
      if (saved.done || saved.pending || saved.rounds.length !== round) return reply(key, day, saved);
      if (round === 0) {
        const spot = key.address(scramble('address', address));
        const [games] = await store.run([['INCR', spot], ['EXPIRE', spot, KEEP]]);
        if (Number(games) > gamesPerAddress) throw new GameError('too_many_games', 429, Math.ceil((nextDayAt(now()) - now()) / 1000));
      }
      saved.pending = { round, at: now() };
      await save(key, saved);
      return reply(key, day, saved);
    },

    /** Takes the one answer of a round and rates it. Sending it again gives the same result back. */
    answer: async (token: string, round: number, text: string): Promise<Reply> => {
      const day = dayKey(now());
      const player = scramble('player', token);
      const key = keys(day, player);
      const [locked] = await store.run([['SET', key.lock, '1', 'NX', 'EX', 40]]);
      if (!locked) throw new GameError('in_progress', 409, 2);
      try {
        const saved = await load(key, day, player);
        if (saved.rounds[round]) return await reply(key, day, saved);
        const pending = saved.pending;
        if (!pending || pending.round !== round) throw new GameError('not_started', 409);
        if (pending.answer === undefined) {
          // The first answer that arrives is the final one, even if rating it fails and the page has to ask again.
          pending.answer = now() > pending.at + (ROUND_SECONDS + GRACE_SECONDS) * 1000 ? '' : text;
          await save(key, saved);
        }
        const object = objectsFor(day)[round];
        const rated = pending.answer ? await rate(key, object, pending.answer) : { level: 0 as Level, group: '', reason: 'No answer this round.' };
        // How common the idea is among real players can lower the rating, never raise it.
        const [all, same] = await store.run([
          ['HINCRBY', key.counts(object.id), '_all', 1], ...(rated.group ? [['HINCRBY', key.counts(object.id), rated.group, 1]] : []), ['EXPIRE', key.counts(object.id), KEEP],
        ]);
        const level = Math.min(rated.level, rated.group ? rarityCap(Number(same), Number(all)) : 5) as Level;
        const reason = level < rated.level ? `${rated.reason} Many players had this idea today, so it scores as ${ratingOf(level)!.name}.` : rated.reason;
        saved.rounds.push({ object: object.id, answer: pending.answer, level, points: pointsFor(level), reason, group: rated.group });
        saved.pending = null;
        saved.done = saved.rounds.length === ROUNDS;
        await save(key, saved);
        if (saved.done) {
          // A finished game is counted once, whatever happens after.
          const [first] = await store.run([['SET', key.done, '1', 'NX', 'EX', KEEP]]);
          if (first) await store.run([['HINCRBY', key.scores, saved.rounds.reduce((sum, item) => sum + item.points, 0), 1], ['EXPIRE', key.scores, KEEP]]);
        }
        return await reply(key, day, saved);
      } finally {
        await store.run([['DEL', key.lock]]).catch(() => { /* The lock ends by itself. */ });
      }
    },

    /** The day so far, for a player who has finished. */
    results: async (token: string): Promise<Reply> => {
      const day = dayKey(now());
      const player = scramble('player', token);
      const key = keys(day, player);
      const saved = await load(key, day, player);
      if (!saved.done) throw new GameError('not_finished', 409);
      return reply(key, day, saved);
    },
  };
}
export type Game = ReturnType<typeof createGame>;
