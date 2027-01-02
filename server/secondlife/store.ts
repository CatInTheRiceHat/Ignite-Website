// Where Second Life keeps its games and the day's answers: Redis on the website, and this computer's memory in development,
// so that test games never end up in the real players' numbers.

type Command = (string | number)[];
export interface Store {
  /** Runs Redis commands in order and gives back what each one answered. */
  run: (commands: Command[]) => Promise<unknown[]>;
}

/** Upstash Redis over its REST address, the same database the rate limits use. */
export function redisStore(url: string, token: string, fetcher: typeof fetch = fetch): Store {
  return {
    run: async (commands) => {
      if (!commands.length) return [];
      const response = await fetcher(`${url}/pipeline`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(commands), signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) throw new Error('Store unavailable.');
      const answers = await response.json() as { result?: unknown; error?: string }[];
      if (!Array.isArray(answers) || answers.length !== commands.length || answers.some((answer) => !answer || answer.error)) throw new Error('Store unavailable.');
      return answers.map((answer) => answer.result ?? null);
    },
  };
}

/** The few Redis commands the game uses, kept in memory. It answers in the same shapes as Redis does. */
export function memoryStore(now: () => number = Date.now): Store {
  const kept = new Map<string, { value: string | Map<string, string>; until: number }>();
  const find = (key: string) => {
    const item = kept.get(key);
    if (item && item.until <= now()) { kept.delete(key); return undefined; }
    return item;
  };
  const hash = (key: string) => {
    const item = find(key);
    if (item && item.value instanceof Map) return item.value;
    const made = new Map<string, string>();
    kept.set(key, { value: made, until: Infinity });
    return made;
  };
  const one = (command: Command): unknown => {
    const [name, key, ...rest] = command.map(String);
    switch (name.toUpperCase()) {
      case 'GET': { const item = find(key); return item && typeof item.value === 'string' ? item.value : null; }
      case 'SET': {
        const options = rest.slice(1).map((option) => option.toUpperCase());
        if (options.includes('NX') && find(key)) return null;
        const seconds = options.includes('EX') ? Number(rest[1 + options.indexOf('EX') + 1]) : Infinity;
        kept.set(key, { value: rest[0], until: now() + seconds * 1000 });
        return 'OK';
      }
      case 'DEL': return kept.delete(key) ? 1 : 0;
      case 'INCR': { const next = Number(one(['GET', key]) ?? 0) + 1; kept.set(key, { value: String(next), until: find(key)?.until ?? Infinity }); return next; }
      case 'EXPIRE': { const item = find(key); if (item) item.until = now() + Number(rest[0]) * 1000; return item ? 1 : 0; }
      case 'HGET': return hash(key).get(rest[0]) ?? null;
      case 'HSET': { hash(key).set(rest[0], rest[1]); return 1; }
      case 'HSETNX': { if (hash(key).has(rest[0])) return 0; hash(key).set(rest[0], rest[1]); return 1; }
      case 'HINCRBY': { const next = Number(hash(key).get(rest[0]) ?? 0) + Number(rest[1]); hash(key).set(rest[0], String(next)); return next; }
      case 'HGETALL': return [...hash(key)].flat();
      default: throw new Error(`The memory store does not know ${name}.`);
    }
  };
  return { run: async (commands) => commands.map(one) };
}

/** Turns the answer of HGETALL into pairs. Redis gives a flat list, or an object on newer servers. */
export function pairs(answer: unknown): [string, string][] {
  if (Array.isArray(answer)) {
    const list: [string, string][] = [];
    for (let i = 0; i + 1 < answer.length; i += 2) list.push([String(answer[i]), String(answer[i + 1])]);
    return list;
  }
  return answer && typeof answer === 'object' ? Object.entries(answer as Record<string, unknown>).map(([field, value]) => [field, String(value)]) : [];
}
