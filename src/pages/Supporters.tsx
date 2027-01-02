import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { art, tierLooks } from '../components/thermometer/tiers';
import { fetchSupporters } from '../lib/donations';

/** Where the wall ends in the picture of the sky, from 0 at its top to 1 at its bottom, by its lowest rank: from Ember in the meadow up to Nova in the galaxy. */
const ends = [1, 0.85, 0.65, 0.5, 0.4];
/** How fast the names go by, in pixels a second. */
const SPEED = 45;

/** One rank's names. While they fit on the screen they stand still in the middle. Once there are more, they go by from right to
 * left, and nobody is on the screen twice: a name comes in again on the right only after it has left on the left. They stop while the
 * mouse is moved over them, and not when they only pass under it as the page scrolls. With reduced motion they stay put, and the row
 * scrolls by hand. */
function Names({ names }: { names: string[] }) {
  const row = useRef<HTMLDivElement>(null);
  const [rolling, setRolling] = useState(false);
  useLayoutEffect(() => {
    const element = row.current!;
    const measure = () => {
      const list = element.firstElementChild as HTMLElement;
      const people = Array.from(list.children) as HTMLElement[];
      const last = people[people.length - 1];
      const width = last.offsetLeft + last.offsetWidth - people[0].offsetLeft;
      // The line above the names takes up to 90% of the screen, and so do names that stand still.
      setRolling(width > element.clientWidth * 0.9);
      // The way round is at least the screen and the widest name, so the last of a name is gone before it comes in again.
      const round = Math.max(width + parseFloat(getComputedStyle(list).columnGap), element.clientWidth + Math.max(...people.map((name) => name.offsetWidth)));
      element.style.setProperty('--round', `${round}px`);
      element.style.setProperty('--time', `${round / SPEED}s`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [names]);
  return (
    <div ref={row} onPointerMove={(event) => { if (event.pointerType === 'mouse' && (event.movementX || event.movementY)) event.currentTarget.dataset.held = ''; }} onPointerLeave={(event) => { delete event.currentTarget.dataset.held; }} className="group mt-5 flex overflow-hidden motion-reduce:overflow-x-auto md:mt-6">
      {(rolling ? [0, 1] : [0]).map((copy) => (
        <ul key={copy} aria-hidden={copy > 0 || undefined} className={`flex shrink-0 gap-4 md:gap-5 ${rolling ? 'motion-safe:w-[var(--round)] motion-safe:animate-marquee motion-safe:[animation-duration:var(--time)] group-data-[held]:[animation-play-state:paused]' : 'mx-auto'} ${copy ? 'motion-reduce:hidden' : ''}`}>
          {names.map((name) => <li key={name} className="whitespace-nowrap rounded-full bg-white px-6 py-3 text-lg font-bold text-[var(--text-charcoal)] md:text-[max(1.25rem,1.3vw)]">{name}</li>)}
        </ul>
      ))}
    </div>
  );
}

function Rank({ index, names }: { index: number; names: string[] }) {
  const { name } = tierLooks[index];
  return <>
    <h2 className="flex items-center justify-center gap-4 font-rammetto text-3xl md:gap-6 md:text-[max(3rem,3.2vw)]">
      <img src={art(`${name}.webp`)} alt="" width="400" height="400" loading="lazy" draggable="false" className="h-28 w-28 md:h-[max(11rem,11.6vw)] md:w-[max(11rem,11.6vw)]" />{name}
    </h2>
    <hr className="mx-auto mt-4 w-[min(90%,max(64rem,68vw))] border-t-2 border-current md:mt-5" />
    <Names names={names} />
  </>;
}

/** What the page says when there is nobody to show. */
const alone = {
  loading: 'These people donated to keep Ignite free.',
  nobody: 'Your name can be the first one here!',
  away: 'We can’t show the names right now. Please come back later.',
};

/**
 * People who donated and asked to be named here, by the rank of their donation. Companies are on /sponsors. The Learning Hub sends
 * the names and ranks only, no amounts and no emails, and staff can take a name down there. A rank without names is left out.
 * The sky is the one of the Donate page, from the highest rank with names down to the lowest. It scrolls with the page like any
 * other section: a sky that scripts moved against the scrolling looked jumpy.
 */
const Supporters = () => {
  const [wall, setWall] = useState<string[][]>([]);
  const [state, setState] = useState<keyof typeof alone>('loading');

  useEffect(() => {
    const stop = new AbortController();
    fetchSupporters(stop.signal).then((names) => { setWall(names); setState('nobody'); }, () => { if (!stop.signal.aborted) setState('away'); });
    return () => stop.abort();
  }, []);

  const ranks = wall.flatMap((names, index) => (names.length ? [index] : [])).reverse();
  const loading = state === 'loading';
  // While the names load, the title and the galaxy are already where a full wall has them, so they do not jump.
  const end = ranks.length ? ends[ranks[ranks.length - 1]] : loading ? 0.33 : 0.5;
  /** About where in the picture a rank's name is, counted from the lowest rank. The sky is light from the sunset on, so the words there are dark. */
  const place = (rank: number) => end - 0.15 - 0.17 * (ranks.length - 1 - rank);
  const ink = (y: number) => (y > 0.61 ? 'text-[var(--text-charcoal)]' : 'text-white');

  return (
    <section className="relative flex min-h-[calc(100svh-var(--header))] flex-col justify-end overflow-hidden bg-[#141C45]" aria-labelledby="supporters-heading">
      <img src={art('Wall Sky.webp')} alt="" width="1536" height="2221" draggable="false" style={{ height: `max(144.6vw, ${100 / end}%, var(--least))`, transform: `translateY(${-end * 100}%)` }} className="absolute left-0 top-full w-full max-w-none object-cover [--least:106rem] md:[--least:132rem]" />
      <div className={`relative ${ranks.length || loading ? 'pb-32 pt-14 md:pb-[max(8rem,8.6vw)] md:pt-20' : 'my-auto py-14'} ${!ranks.length && loading ? 'mb-auto' : ''}`}>
        <div className={`px-4 text-center ${ranks.length ? `pb-[4.5rem] md:pb-[max(6rem,6.4vw)] ${ink(place(0) - 0.11)}` : 'text-white'}`}>
          <h1 id="supporters-heading" className="text-balance font-rammetto text-[clamp(2.5rem,12vw,3rem)]/[1.15] md:text-[max(3.5rem,5.6vw)]/[1.15]">Wall of Supporters</h1>
          <p className="mx-auto mt-1 max-w-[46ch] text-balance text-xl font-bold leading-snug md:text-[max(1.5rem,1.9vw)]/[1.35]">{ranks.length ? alone.loading : alone[state]}</p>
          {!ranks.length && state === 'nobody' && <Link to="/donate" className="mt-8 inline-flex min-h-14 items-center rounded-full bg-[var(--primary-orange)] px-10 py-4 font-sans text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Donate Now</Link>}
        </div>
        {ranks.length > 0 && <div className="space-y-[4.5rem] md:space-y-[max(6rem,6.4vw)]">
          {ranks.map((index, rank) => <div key={index} className={ink(place(rank))}><Rank index={index} names={wall[index]} /></div>)}
        </div>}
      </div>
    </section>
  );
};

export default Supporters;
