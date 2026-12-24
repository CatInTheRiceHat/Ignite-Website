import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { HeartHandshake, MessagesSquare, Trophy, Users, type LucideIcon } from 'lucide-react';
import BlurFade from '../ui/blur-fade';
import type { Circle, CircleAct } from './circleScene';

const parts: { icon: LucideIcon; title: string; text: string; act: CircleAct }[] = [
  { icon: Trophy, title: 'See Every Match', text: 'New competitions are posted here first.', act: 'match' },
  { icon: Users, title: 'Find Teammates', text: 'Looking for a partner for a Match? Ask here.', act: 'team' },
  { icon: HeartHandshake, title: 'Ask a Mentor', text: 'Real people will be here to answer your questions.', act: 'mentor' },
  { icon: MessagesSquare, title: 'Just Talk', text: 'Share a win, ask for advice or say hi.', act: 'talk' },
];

const posts = [
  { who: 'A student', text: 'I have to speak in front of my whole class on Friday. How do you stop shaking?' },
  { who: 'A mentor', text: 'You don’t have to stop. Practice the first two sentences until they are easy. The rest gets calmer from there.', mentor: true },
  { who: 'A student', text: 'I can sew but I can’t draw. Anyone want to team up for the hoodie Match?' },
];
const note = 'Example posts. Every post is checked before anyone else sees it.';

const Icon = ({ icon: Shape }: { icon: LucideIcon }) => <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-orange)] text-white"><Shape className="h-7 w-7" /></span>;

/** The same words without the scene, for people who turned motion off and for browsers that cannot draw it. */
const Plain = () => (
  <div className="mt-12 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
    <ul className="grid gap-7 sm:grid-cols-2">
      {parts.map(({ icon, title, text }) => (
        <li key={title}><Icon icon={icon} /><h3 className="mt-3 text-2xl">{title}</h3><p className="mt-1 text-lg leading-relaxed text-[var(--text-light)]">{text}</p></li>
      ))}
    </ul>
    <div>
      <ul aria-label="Example posts" className="space-y-4">
        {posts.map((post, i) => (
          <li key={post.text}><BlurFade delay={i * 0.25} className={`w-[90%] rounded-3xl p-5 text-lg leading-relaxed shadow-sm ${post.mentor ? 'ml-auto rounded-br-md bg-[var(--primary-orange)] font-bold text-white' : 'rounded-bl-md bg-white'}`}>
            <span className={`block font-display text-base font-bold ${post.mentor ? 'text-white' : 'text-[var(--text-light)]'}`}>{post.who}</span>{post.text}
          </BlurFade></li>
        ))}
      </ul>
      <p className="mt-4 text-center text-base text-[var(--text-light)]">{note}</p>
    </div>
  </div>
);

/** Three Sols, one from each team, around a fire drawn in 3D (circleScene.ts). They say the example posts, and each of the four parts below gives them something to do. */
export default function CampfireCircle() {
  const still = useReducedMotion();
  const [scene, setScene] = useState<'loading' | '3d' | 'plain'>('loading');
  // Which posts have been said, with the newest one last.
  const [said, setSaid] = useState<number[]>([]);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bubbles = useRef<(HTMLLIElement | null)[]>([]);
  const circle = useRef<Circle | null>(null);
  const last = said[said.length - 1];

  useEffect(() => {
    if (still) { setScene('plain'); return; }
    const element = frame.current;
    if (!element) return;
    let left = false;
    let inView = false;
    // The scene is a big download, so it starts when it is about to come into view. The talking waits until people can see it.
    const see = new IntersectionObserver((entries) => { inView = entries[entries.length - 1].isIntersecting; if (inView) circle.current?.begin(); }, { threshold: 0.4 });
    const watch = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watch.disconnect();
      void import('./circleScene').then(async ({ createCircle }) => {
        if (left || !canvas.current) return;
        const built = await createCircle(canvas.current, {
          says: (who) => setSaid((now) => (who === null ? [] : [...now.filter((one) => one !== who), who])),
          heads: (spots) => spots.forEach(({ x, y }, i) => {
            const bubble = bubbles.current[i];
            if (!bubble) return;
            bubble.style.setProperty('--x', `${x.toFixed(1)}px`);
            bubble.style.setProperty('--y', `${y.toFixed(1)}px`);
          }),
        });
        if (left) { built.dispose(); return; }
        circle.current = built;
        if (inView) built.begin();
        setScene('3d');
      }).catch(() => { if (!left) setScene('plain'); });
    }, { rootMargin: '80% 0px' });
    watch.observe(element);
    see.observe(element);
    return () => {
      left = true;
      watch.disconnect();
      see.disconnect();
      circle.current?.dispose();
      circle.current = null;
    };
  }, [still]);

  if (scene === 'plain') return <Plain />;
  return (
    <>
      <div ref={frame} className="relative isolate mt-10 h-[34rem] overflow-hidden rounded-[2.5rem] bg-[#2a2050] md:h-[40rem]">
        <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full transition-opacity duration-500 [touch-action:pan-y] ${scene === '3d' ? 'opacity-100' : 'opacity-0'}`} />
        {/* On phones one bubble at a time sits at the top. From md up a bubble stays over the head of whoever says it, and from lg up there is room for all three. */}
        <ul aria-label="Example posts" className="pointer-events-none absolute inset-0">
          {posts.map((post, i) => (
            <li key={post.text} ref={(element) => { bubbles.current[i] = element; }} className={`absolute inset-x-4 top-4 md:inset-x-auto md:left-[clamp(9.5rem,var(--x,50%),calc(100%-9.5rem))] md:top-[calc(var(--y,50%)-1.5rem)] md:w-[18rem] lg:w-[15.5rem] xl:w-[18rem] md:-translate-x-1/2 md:-translate-y-full ${last === i ? 'z-10' : ''}`}>
              <div className={`relative origin-bottom rounded-3xl p-5 text-lg leading-snug transition-[opacity,transform] duration-300 ${post.mentor ? 'bg-[var(--primary-orange)] font-bold text-white' : 'bg-white text-[var(--text-charcoal)]'} ${said.includes(i) ? (last === i ? 'opacity-100' : 'opacity-0 lg:opacity-100') : 'translate-y-4 scale-75 opacity-0'}`}>
                <span className={`block font-display text-base font-bold ${post.mentor ? 'text-white' : 'text-[var(--text-light)]'}`}>{post.who}</span>{post.text}
                <span aria-hidden="true" className={`absolute -bottom-2 left-[clamp(1.5rem,calc(var(--x,50%)-1rem),calc(100%-1.5rem))] h-5 w-5 -translate-x-1/2 rotate-45 rounded-[3px] md:left-1/2 ${post.mentor ? 'bg-[var(--primary-orange)]' : 'bg-white'}`} />
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 text-center text-base text-[var(--text-light)]">{note}</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {parts.map(({ icon, title, text, act }) => (
          <li key={title} className="relative flex gap-4 rounded-3xl bg-white p-5 transition-colors hover:bg-[#FFE6CC] lg:flex-col">
            <Icon icon={icon} />
            <div>
              <h3 className="text-2xl"><button type="button" onClick={() => circle.current?.act(act)} className="text-left after:absolute after:inset-0 after:rounded-3xl after:content-['']">{title}</button></h3>
              <p className="mt-1 text-lg leading-relaxed text-[var(--text-light)]">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
