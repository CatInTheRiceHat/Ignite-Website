import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import StaffImage from '../ui/staff-image';
import { internCount, teamMembers } from '../../data/mentors';

// Plain words for what each founder does. Add a `note` with something in their own words when they have written one.
const founders: { name: string; does: string; taught: string; note?: string; tilt: number }[] = [
  { name: 'Austin Zhao', does: 'Runs the big picture', taught: 'Taught marketing and productivity', tilt: -4 },
  { name: 'Elaine Che', does: 'Builds the website and the Learning Hub', taught: 'Taught project and nonprofit building', tilt: 2.5 },
  { name: 'Michael Zhao', does: 'Keeps everything moving', taught: 'Taught science research', tilt: -2 },
];

const story = [
  { when: 'Before Ignite', title: 'Our First Try Wasn’t Even Ignite.', text: 'It was a school club called Saratoga Synergy. It was there to connect young people with adults and help them form that connection, and it didn’t work out.' },
  { when: 'January 2026', title: 'So We Started Over.', text: 'We still wanted to help kids, so the three of us started Ignite.' },
  { when: 'June 2026', title: 'We Were Teaching Live Classes on Zoom.', text: '110 students came, from 77 schools. Some of them were in Canada, Japan, Thailand and Hong Kong.' },
  { when: 'December 2026', title: `Now ${internCount} Interns Build It with Us.`, text: 'Our first six courses are open now, with Sol built in. More are on the way.' },
];

export default function Founders() {
  const line = useRef<HTMLOListElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: line, offset: ['start 70%', 'end 60%'] });
  const grow = useSpring(scrollYProgress, { stiffness: 120, damping: 26 });
  return (
    <section id="founders" className="relative isolate scroll-mt-[var(--header)] overflow-hidden bg-[#faf4e2] px-4 pb-[62vw] pt-20 md:pb-[38vw] md:pt-28" aria-labelledby="founders-heading">
      {/* The section is the color of the picture's top edge, so the picture runs straight into it. */}
      <img src="/backgrounds/CoFounders.webp" alt="" width={1920} height={1072} loading="lazy" className="absolute bottom-0 left-1/2 -z-10 h-auto w-[150%] max-w-none -translate-x-1/2 md:w-full" />
      <div className="mx-auto max-w-6xl">
        <h2 id="founders-heading" className="text-center font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">Hi, We’re the Ones Who Started This!</h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">We go to high school in California. We do homework, then we do Ignite.</p>
        <ul className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-6">
          {founders.map((founder, i) => (
            <motion.li key={founder.name} initial={still ? false : { opacity: 0, y: 90, rotate: founder.tilt * 4 }} whileInView={{ opacity: 1, y: 0, rotate: founder.tilt }} whileHover={still ? undefined : { rotate: 0, scale: 1.04 }} viewport={{ once: true, margin: '-60px' }} transition={{ type: 'spring', stiffness: 120, damping: 12, delay: i * 0.12 }} className="mx-auto w-full max-w-xs bg-white p-4 pb-7 shadow-[0_14px_40px_rgba(26,26,46,.16)]">
              <StaffImage src={teamMembers.find((member) => member.name === founder.name)?.image} alt={founder.name} width={400} height={400} loading="lazy" className="aspect-square w-full object-cover" />
              <h3 className="mt-5 text-2xl">{founder.name}</h3>
              <p className="mt-1 text-lg font-bold leading-snug">{founder.does}</p>
              <p className="mt-2 text-base leading-relaxed text-[var(--text-light)]">{founder.note ?? founder.taught}</p>
            </motion.li>
          ))}
        </ul>
        <ol ref={line} style={{ gridTemplateRows: `repeat(${story.length}, auto)` }} className="relative mx-auto mt-20 grid max-w-3xl grid-cols-1 gap-y-12 pl-14 sm:pl-20">
          {/* The line spans every step but the last, then crosses the gap and ends behind the last Sol. */}
          <span aria-hidden="true" style={{ gridRow: `1 / ${story.length}` }} className="absolute -bottom-[68px] left-[17px] top-2 w-1.5 rounded-full bg-orange-100 sm:-bottom-[76px] sm:left-[25px]" />
          <motion.span aria-hidden="true" style={{ gridRow: `1 / ${story.length}`, scaleY: still ? 1 : grow }} className="absolute -bottom-[68px] left-[17px] top-2 w-1.5 origin-top rounded-full bg-[var(--primary-orange)] sm:-bottom-[76px] sm:left-[25px]" />
          {story.map((step) => (
            <motion.li key={step.when} className="relative" initial={still ? false : { opacity: 0, x: 50 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '-100px' }} transition={{ duration: 0.45 }}>
              <img src="/mascots/Logo.webp" alt="" className="absolute -left-14 top-0 h-10 w-10 object-contain sm:-left-20 sm:h-14 sm:w-14" />
              <p className="text-lg font-bold text-[var(--text-light)]">{step.when}</p>
              <h3 className="mt-1 text-2xl leading-snug sm:text-3xl">{step.title}</h3>
              <p className="mt-2 text-xl leading-relaxed text-[var(--text-light)]">{step.text}</p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
