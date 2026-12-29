import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { HeartHandshake, MessagesSquare, Trophy, Users, type LucideIcon } from 'lucide-react';
import { campfireStills } from '../home/camp/files';
import { whenNear } from '../home/camp/pace';
import BlurFade from '../ui/blur-fade';
import { SceneStill } from '../ui/scene-still';
import type { Circle } from './circleScene';

const parts: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Trophy, title: 'See Every Match', text: 'New competitions are posted here first.' },
  { icon: Users, title: 'Find Teammates', text: 'Looking for a partner for a Match? Ask here.' },
  { icon: HeartHandshake, title: 'Ask a Mentor', text: 'Real people will be here to answer your questions.' },
  { icon: MessagesSquare, title: 'Just Talk', text: 'Share a win, ask for advice or say hi.' },
];

const posts = [
  { who: 'A student', text: 'I have to speak in front of my whole class on Friday. How do you stop shaking?' },
  { who: 'A mentor', text: 'You don’t have to stop. Practice the first two sentences until they are easy. The rest gets calmer from there.', mentor: true },
  { who: 'A student', text: 'I can sew but I can’t draw. Anyone want to team up for the hoodie Match?' },
];
const note = 'Example posts. Every post is checked before anyone else sees it.';

const Icon = ({ icon: Shape }: { icon: LucideIcon }) => <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-orange)] text-white"><Shape className="h-7 w-7" /></span>;

/** What people can do there, in white on the picture. */
const Parts = ({ className }: { className: string }) => (
  <ul className={className}>
    {parts.map(({ icon, title, text }) => (
      <li key={title} className="flex gap-4 lg:flex-col">
        <Icon icon={icon} />
        <div>
          <h3 className="text-2xl">{title}</h3>
          <p className="mt-1 text-lg leading-relaxed">{text}</p>
        </div>
      </li>
    ))}
  </ul>
);

/** The same words without the scene, for people who turned motion off and for browsers that cannot draw it. */
const Plain = () => (
  <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
    <Parts className="grid gap-7 sm:grid-cols-2" />
    <div>
      <ul aria-label="Example posts" className="space-y-4">
        {posts.map((post, i) => (
          <li key={post.text}><BlurFade delay={i * 0.25} className={`w-[90%] rounded-3xl p-5 text-lg leading-relaxed shadow-sm ${post.mentor ? 'ml-auto rounded-br-md bg-[var(--primary-orange)] font-bold text-white' : 'rounded-bl-md bg-white text-[var(--text-charcoal)]'}`}>
            <span className={`block font-display text-base font-bold ${post.mentor ? 'text-white' : 'text-[var(--text-light)]'}`}>{post.who}</span>{post.text}
          </BlurFade></li>
        ))}
      </ul>
      <p className="mt-4 text-center text-base">{note}</p>
    </div>
  </div>
);

/** Three Sols, one from each team, around a fire drawn in 3D (circleScene.ts). They say the example posts. The picture fills the block this stands in (CampfireCircle's nearest positioned parent), behind all the words. */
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
    const stop = whenNear(element, '80% 0px', () => import('./circleScene').then(async ({ createCircle }) => {
        if (left || !canvas.current) return;
        const built = await createCircle(canvas.current, element, {
          says: (who) => setSaid((now) => [...now.filter((one) => one !== who), who]),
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
      }).catch(() => { if (!left) setScene('plain'); }), true);
    see.observe(element);
    return () => {
      left = true;
      stop();
      see.disconnect();
      circle.current?.dispose();
      circle.current = null;
    };
  }, [still]);

  if (scene === 'plain') return <Plain />;
  return (
    <>
      <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 -z-10 h-full w-full transition-opacity duration-500 ${scene === '3d' ? 'opacity-100' : 'opacity-0'}`} />
      <div ref={frame} className="relative h-[34rem] md:h-[40rem]">
        {/* A still of the scene while it loads. Like the camera (resize in circleScene.ts) it goes by this frame: as wide as 1.2 or 2 frames, with the ground at the same height. It reaches far enough above the frame to stand behind the title too. */}
        <SceneStill stills={campfireStills} lazy className="left-1/2 top-[29.24rem] -z-20 h-auto w-[120%] min-w-[100vw] max-w-none -translate-x-1/2 -translate-y-[51.1%] md:top-[32.8rem] md:-translate-y-[63.5%] min-[1100px]:w-[200%] min-[1100px]:-translate-y-[61.5%]" />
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
      <p className="mt-2 text-balance text-center text-xl font-bold leading-snug md:mt-0">{note}</p>
      <Parts className="mt-10 grid gap-7 sm:grid-cols-2 md:mt-12 lg:grid-cols-4" />
    </>
  );
}