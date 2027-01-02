import { useEffect, useState } from 'react';

/**
 * How much daylight the camp has by the player's own clock: 0 at night, 1 in the day. The sun comes up from 5:30 to 7:30 in the
 * morning and goes down from 5:30 to 7:30 in the evening, and the camp changes slowly all through those two hours.
 */
export function daylightAt(when: Date = new Date()): number {
  const hour = when.getHours() + when.getMinutes() / 60;
  const rise = (from: number, to: number) => {
    const t = Math.min(1, Math.max(0, (hour - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  return rise(5.5, 7.5) * (1 - rise(17.5, 19.5));
}

/** The same for a part of the page: it is looked up again every minute, so the page changes with the camp. */
export function useDaylight(): number {
  const [day, setDay] = useState(() => daylightAt());
  useEffect(() => {
    const timer = window.setInterval(() => setDay(daylightAt()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return day;
}
