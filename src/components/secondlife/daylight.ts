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

/**
 * How much of the sunrise there is to see, by the same clock: 0 before 5:30 in the morning, 1 at 6:30, and 0 again from 7:30. The
 * evening has none, so the two halves of the day do not look the same.
 */
export function dawnAt(when: Date = new Date()): number {
  if (when.getHours() >= 12) return 0;
  const day = daylightAt(when);
  return 4 * day * (1 - day);
}

/** The daylight and the sunrise for a part of the page: they are looked up again every minute, so the page changes with the camp. */
export function useDaylight() {
  const [sky, setSky] = useState(() => ({ day: daylightAt(), dawn: dawnAt() }));
  useEffect(() => {
    const look = () => setSky((old) => {
      const now = { day: daylightAt(), dawn: dawnAt() };
      return now.day === old.day && now.dawn === old.dawn ? old : now;
    });
    const timer = window.setInterval(look, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return sky;
}
