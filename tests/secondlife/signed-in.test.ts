import { afterEach, describe, expect, it, vi } from 'vitest';
import { noteSignedIn, wasSignedIn } from '../../src/components/secondlife/api';

describe('what the Overview page knows about the player', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it('remembers a sign-in for as long as the pass from the Hub lasts, and forgets it when the game does not find one', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) });
    vi.useFakeTimers({ now: Date.UTC(2027, 0, 2, 8) });
    expect(wasSignedIn()).toBe(false);
    noteSignedIn(true);
    expect(wasSignedIn()).toBe(true);
    vi.advanceTimersByTime(12 * 3600 * 1000);
    expect(wasSignedIn()).toBe(false);
    noteSignedIn(true);
    noteSignedIn(false);
    expect(wasSignedIn()).toBe(false);
  });

  it('speaks to a visitor where a browser keeps nothing', () => {
    vi.stubGlobal('localStorage', undefined);
    noteSignedIn(true);
    expect(wasSignedIn()).toBe(false);
  });
});
