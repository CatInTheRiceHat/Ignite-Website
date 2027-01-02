import { describe, expect, it } from 'vitest';
import { tierLooks } from '../../src/components/thermometer/tiers';
import { dayKey, FIRST_DAY, gameNumber, nextDayAt, objectsFor, throwOrder } from '../../src/secondlife/shared/daily';
import { OBJECTS } from '../../src/secondlife/shared/objects';
import { answerKey, cleanAnswer, parseRequest } from '../../src/secondlife/shared/protocol';
import { colorOf, MAX_ANSWER, MAX_SCORE, pointsFor, RATINGS, ROUND_SECONDS, ROUNDS } from '../../src/secondlife/shared/ratings';
import { curveAt, dayCurve, percentBeaten, playersIn, rarityCap, REAL_PLAYERS, scoreCurve, shareText, similarShare, typicalDay, type Histogram } from '../../src/secondlife/shared/score';

const at = (iso: string) => Date.parse(iso);
const player = 'a'.repeat(32);

describe('ratings', () => {
  it('has the five fire ratings with the donation tier colors and the agreed points', () => {
    expect(RATINGS.map(({ name, points, color }) => [name, points, color])).toEqual([
      ['Kindling', 10, '#F5A49B'], ['Spark', 25, '#FFBC87'], ['Flame', 50, '#F8DB8A'], ['Bonfire', 75, '#EEF3FA'], ['Inferno', 100, '#9DBFF2'],
    ]);
    expect(RATINGS.map((rating) => rating.color)).toEqual(tierLooks.map((tier) => tier.color));
    expect([ROUNDS, ROUND_SECONDS, MAX_SCORE]).toEqual([5, 30, 500]);
    expect([0, 1, 2, 3, 4, 5].map((level) => pointsFor(level as 0))).toEqual([0, 10, 25, 50, 75, 100]);
    expect(colorOf(4)).toBe('#EEF3FA');
  });
});

describe('the day', () => {
  it('starts at midnight in Los Angeles, in winter and in summer', () => {
    expect(dayKey(at('2027-01-02T07:59:59Z'))).toBe('2027-01-01');
    expect(dayKey(at('2027-01-02T08:00:00Z'))).toBe('2027-01-02');
    expect(dayKey(at('2027-07-02T06:59:59Z'))).toBe('2027-07-01');
    expect(dayKey(at('2027-07-02T07:00:00Z'))).toBe('2027-07-02');
  });

  it('finds the next midnight, also on the two days the clocks move', () => {
    expect(nextDayAt(at('2027-01-01T20:15:30.250Z'))).toBe(at('2027-01-02T08:00:00Z'));
    expect(nextDayAt(at('2027-01-02T08:00:00Z'))).toBe(at('2027-01-03T08:00:00Z'));
    // March 14 2027 has 23 hours and November 7 2027 has 25.
    expect(nextDayAt(at('2027-03-14T09:00:00Z'))).toBe(at('2027-03-15T07:00:00Z'));
    expect(nextDayAt(at('2027-11-07T07:30:00Z'))).toBe(at('2027-11-08T08:00:00Z'));
    for (const moment of ['2027-03-14T12:00:00Z', '2027-11-07T12:00:00Z', '2027-06-01T03:00:00Z']) {
      const next = nextDayAt(at(moment));
      expect(dayKey(next - 1)).toBe(dayKey(at(moment)));
      expect(dayKey(next)).not.toBe(dayKey(at(moment)));
    }
  });

  it('numbers the games from the first day', () => {
    expect(gameNumber(FIRST_DAY)).toBe(1);
    expect(gameNumber('2027-02-11')).toBe(42);
  });

  it('gives everyone the same five objects in the same order, and uses every object before one comes back', () => {
    expect(objectsFor('2027-03-03')).toEqual(objectsFor('2027-03-03'));
    expect(objectsFor('2027-03-03')).toHaveLength(ROUNDS);
    expect(new Set(OBJECTS.map((object) => object.id)).size).toBe(OBJECTS.length);
    expect(OBJECTS.length % ROUNDS).toBe(0);
    const days = OBJECTS.length / ROUNDS;
    for (const start of [0, days, days * 7]) {
      const seen = Array.from({ length: days }, (_, i) => objectsFor(new Date(Date.parse(`${FIRST_DAY}T00:00:00Z`) + (start + i) * 86_400_000).toISOString().slice(0, 10))).flat();
      expect(new Set(seen.map((object) => object.id)).size).toBe(OBJECTS.length);
    }
    expect(objectsFor('2027-01-01').map((object) => object.id)).not.toEqual(objectsFor('2027-01-02').map((object) => object.id));
  });

  it('plays each of the five throws once a game, in an order that differs between players', () => {
    const orders = Array.from({ length: 40 }, (_, i) => throwOrder('2027-01-01', `player ${i}`));
    for (const order of orders) expect([...order].sort()).toEqual([0, 1, 2, 3, 4]);
    expect(new Set(orders.map((order) => order.join(''))).size).toBeGreaterThan(10);
    expect(throwOrder('2027-01-01', 'one')).toEqual(throwOrder('2027-01-01', 'one'));
  });
});

describe('the numbers on the results screen', () => {
  const many: Histogram = { 50: 2, 100: 3, 150: 4, 200: 6, 250: 3, 300: 1, 400: 1 };

  it('counts only the other players with a strictly lower score', () => {
    // 20 players. A score of 200 beat the 9 below it out of 19 others. The 5 others with 200 are ties.
    expect(percentBeaten(many, 200)).toBe(Math.floor((9 / 19) * 100));
    expect(percentBeaten(many, 400)).toBe(100);
    expect(percentBeaten(many, 50)).toBe(0);
    expect(percentBeaten({ 100: 12 }, 100)).toBe(0);
  });

  it('says nothing when there is nobody to compare with', () => {
    expect(percentBeaten({ 200: 1 }, 200)).toBeNull();
    expect(percentBeaten({}, 0)).toBeNull();
    expect(percentBeaten({ 100: 1, 200: 1 }, 200)).toBe(100);
  });

  it('knows what a typical day looks like', () => {
    const day = typicalDay();
    const totals = Object.keys(day).map(Number);
    expect(playersIn(day)).toBeCloseTo(1, 9);
    expect(Math.min(...totals)).toBe(0);
    expect(Math.max(...totals)).toBe(MAX_SCORE);
    expect(totals.every((total) => total % 5 === 0)).toBe(true);
    // Most games end in the lower middle, and a perfect game is rare.
    const mean = totals.reduce((sum, total) => sum + total * day[total], 0);
    expect(mean).toBeGreaterThan(120);
    expect(mean).toBeLessThan(220);
    expect(day[MAX_SCORE]).toBeLessThan(0.001);
  });

  it('starts the curve from a typical day and lets every finished game take the place of a typical one', () => {
    const first = dayCurve({ 325: 1 });
    expect(first.typical).toBe(true);
    expect(playersIn(first.histogram)).toBeCloseTo(REAL_PLAYERS, 9);
    expect(first.histogram[325]).toBeGreaterThanOrEqual(1);
    // The first player is compared with typical games: 325 is a good day.
    expect(percentBeaten(first.histogram, 325)).toBeGreaterThan(85);
    expect(percentBeaten(dayCurve({ 0: 1 }).histogram, 0)).toBe(0);

    const half: Histogram = { 100: REAL_PLAYERS / 2 };
    const mixed = dayCurve(half);
    expect(mixed.typical).toBe(true);
    expect(playersIn(mixed.histogram)).toBeCloseTo(REAL_PLAYERS, 9);
    expect(mixed.histogram[100] - REAL_PLAYERS / 2).toBeCloseTo(typicalDay()[100] * (REAL_PLAYERS / 2), 9);
  });

  it('draws the curve from the day’s own players alone once enough have finished', () => {
    const full: Histogram = { 50: 10, 150: REAL_PLAYERS - 10 };
    expect(dayCurve(full)).toEqual({ histogram: full, typical: false });
    expect(dayCurve({ 50: 400, 300: 100 }).typical).toBe(false);
    expect(Object.values(dayCurve({ 50: REAL_PLAYERS - 1 }).histogram).reduce((sum, players) => sum + players, 0)).toBeCloseTo(REAL_PLAYERS, 9);
  });

  it('keeps two peaks as two peaks', () => {
    const curve = scoreCurve({ 75: 30, 100: 40, 125: 30, 375: 25, 400: 35, 425: 25 });
    expect(Math.max(...curve)).toBe(1);
    expect(curveAt(curve, 100)).toBeGreaterThan(0.9);
    expect(curveAt(curve, 400)).toBeGreaterThan(0.7);
    expect(curveAt(curve, 250)).toBeLessThan(0.2);
  });

  it('keeps a lopsided day lopsided', () => {
    const curve = scoreCurve({ 25: 10, 50: 30, 75: 40, 100: 25, 150: 12, 225: 6, 300: 3, 400: 1 });
    const peak = (curve.indexOf(1) / (curve.length - 1)) * MAX_SCORE;
    expect(peak).toBeGreaterThan(50);
    expect(peak).toBeLessThan(100);
    expect(curveAt(curve, 250)).toBeGreaterThan(curveAt(curve, 450));
    expect(curve.every((value) => value >= 0 && value <= 1)).toBe(true);
  });

  it('draws nothing from nothing', () => {
    expect(scoreCurve({}).every((value) => value === 0)).toBe(true);
  });

  it('lowers a rating only when real answers show the idea is common', () => {
    expect(rarityCap(6, 19)).toBe(5);
    expect(rarityCap(2, 40)).toBe(5);
    expect(rarityCap(12, 40)).toBe(1);
    expect(rarityCap(8, 40)).toBe(2);
    expect(rarityCap(5, 40)).toBe(3);
    expect(rarityCap(3, 40)).toBe(4);
    expect(rarityCap(3, 100)).toBe(5);
  });

  it('gives the share of other players with a similar idea once enough have answered', () => {
    expect(similarShare(4, 9)).toBeNull();
    expect(similarShare(4, 31)).toBe(10);
    expect(similarShare(1, 31)).toBe(0);
  });

  it('writes share words that give nothing away, and leaves the comparison out when there is none', () => {
    expect(shareText({ number: 42, total: 325, levels: [2, 4, 5, 3, 4], beaten: 83 })).toBe('Second Life #042\n325/500\n🟠 ⚪ 🔵 🟡 ⚪\nHigher than 83% of players\nignitefindyourfire.org');
    expect(shareText({ number: 7, total: 10, levels: [0, 1, 0, 0, 0], beaten: null })).toBe('Second Life #007\n10/500\n⚫ 🔴 ⚫ ⚫ ⚫\nignitefindyourfire.org');
  });
});

describe('what the page sends', () => {
  it('keeps an answer to one clean line of the allowed length', () => {
    expect(cleanAnswer('  a   sock\n\tpuppet\u200b ')).toBe('a sock puppet');
    expect(cleanAnswer('x'.repeat(500))).toHaveLength(MAX_ANSWER);
    expect(cleanAnswer('\u0000\u0007')).toBe('');
  });

  it('treats the same words as the same answer', () => {
    expect(answerKey('A Hand-Puppet!')).toBe(answerKey('a hand puppet'));
    expect(answerKey('Títere de mano')).toBe('titere de mano');
    expect(answerKey('?!')).toBe('');
  });

  it('reads the four requests and refuses everything else', () => {
    expect(parseRequest({ action: 'state', player })).toEqual({ action: 'state', player });
    expect(parseRequest({ action: 'start', player, round: 2 })).toEqual({ action: 'start', player, round: 2 });
    expect(parseRequest({ action: 'answer', player, round: 4, answer: ' a  kite tail ' })).toEqual({ action: 'answer', player, round: 4, answer: 'a kite tail' });
    for (const bad of [null, {}, { action: 'state', player: 'me' }, { action: 'start', player, round: 5 }, { action: 'start', player, round: 1.5 }, { action: 'answer', player, round: 0 },
      { action: 'answer', player, round: 0, answer: 'x'.repeat(MAX_ANSWER * 4 + 1) }, { action: 'delete', player }]) {
      expect(() => parseRequest(bad)).toThrow();
    }
  });
});
