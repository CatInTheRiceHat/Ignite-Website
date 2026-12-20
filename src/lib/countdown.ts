const UNITS = [['day', 86_400_000], ['hour', 3_600_000], ['minute', 60_000], ['second', 1_000]] as const;

export interface CountdownUnit {
  name: (typeof UNITS)[number][0];
  count: number;
  /** Two digits, except days. */
  value: string;
  /** Singular for exactly one. */
  label: string;
}

/** The whole days, hours, minutes and seconds left until `target`, or null once it has arrived. */
export function timeUntil(target: number, now: number): CountdownUnit[] | null {
  let left = target - now;
  if (left <= 0) return null;
  return UNITS.map(([name, size]) => {
    const count = Math.floor(left / size);
    left -= count * size;
    return {
      name,
      count,
      value: name === 'day' ? String(count) : String(count).padStart(2, '0'),
      label: count === 1 ? name : `${name}s`,
    };
  });
}
