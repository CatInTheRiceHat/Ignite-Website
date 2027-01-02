import { describe, expect, it } from 'vitest';
import { dawnAt, daylightAt } from '../../src/components/secondlife/daylight';

const at = (hour: number, minute = 0) => daylightAt(new Date(2027, 0, 1, hour, minute));

describe('the daylight of the camp', () => {
  it('is night from half past seven in the evening to half past five in the morning', () => {
    for (const [hour, minute] of [[19, 30], [22, 0], [0, 0], [3, 0], [5, 30]]) expect(at(hour, minute)).toBe(0);
  });

  it('is day from half past seven in the morning to half past five in the evening', () => {
    for (const [hour, minute] of [[7, 30], [9, 0], [12, 0], [15, 0], [17, 30]]) expect(at(hour, minute)).toBe(1);
  });

  it('rises through the morning and falls through the evening, never leaving 0 to 1', () => {
    const morning = [5, 6, 7].flatMap((hour) => [0, 15, 30, 45].map((minute) => at(hour, minute)));
    const evening = [17, 18, 19].flatMap((hour) => [0, 15, 30, 45].map((minute) => at(hour, minute)));
    for (let i = 1; i < morning.length; i++) expect(morning[i]).toBeGreaterThanOrEqual(morning[i - 1]);
    for (let i = 1; i < evening.length; i++) expect(evening[i]).toBeLessThanOrEqual(evening[i - 1]);
    for (const value of [...morning, ...evening]) { expect(value).toBeGreaterThanOrEqual(0); expect(value).toBeLessThanOrEqual(1); }
    expect(at(6, 30)).toBeCloseTo(0.5, 5);
    expect(at(18, 30)).toBeCloseTo(0.5, 5);
  });

  it('has a sunrise around half past six in the morning, and none at any other time', () => {
    const dawn = (hour: number, minute = 0) => dawnAt(new Date(2027, 0, 1, hour, minute));
    expect(dawn(6, 30)).toBeCloseTo(1, 5);
    expect(dawn(6)).toBeGreaterThan(0.4);
    for (const [hour, minute] of [[0, 0], [5, 30], [7, 30], [12, 0], [17, 45], [18, 30], [19, 15], [23, 0]]) expect(dawn(hour, minute)).toBe(0);
  });
});
