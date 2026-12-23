import { motion, useReducedMotion } from 'framer-motion';
import StaffImage from '../ui/staff-image';
import { teamMembers } from '../../data/mentors';

const pairs = [
  { ai: 'write the message', you: 'know what you want to say', skill: 'Communicating' },
  { ai: 'list ten options', you: 'pick one and live with it', skill: 'Making decisions' },
  { ai: 'sound sure and still be wrong', you: 'notice', skill: 'Thinking for yourself' },
  { ai: 'plan your whole week', you: 'get up and do it', skill: 'Managing yourself' },
  { ai: 'change the job you wanted', you: 'learn the next one', skill: 'Adapting' },
];

/** Why these skills matter more now that AI is everywhere. The quote is from Austin's LinkedIn post. */
export default function StillYou() {
  const still = useReducedMotion();
  return (
    <section className="overflow-hidden px-4 py-20 md:py-28" aria-labelledby="still-you-heading">
      <div className="mx-auto max-w-6xl">
        <h2 id="still-you-heading" className="mx-auto max-w-4xl text-balance text-center font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">AI can do a lot. The rest is still you.</h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">Nobody can say what jobs will look like in 20 years. These five skills will help with any of them.</p>
        <ul className="mt-12 space-y-4 md:space-y-5">
          {pairs.map((pair) => (
            <li key={pair.skill} className="grid gap-2 md:grid-cols-2 md:gap-5">
              <motion.p initial={still ? false : { x: -70, opacity: 0 }} whileInView={{ x: 0, opacity: 1 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.4 }} className="mr-10 flex items-center rounded-3xl rounded-bl-md bg-white px-6 py-4 text-xl leading-snug text-[var(--text-light)] md:mr-0 md:justify-end md:text-right md:text-2xl/snug">AI can {pair.ai}.</motion.p>
              <motion.p initial={still ? false : { x: 70, opacity: 0 }} whileInView={{ x: 0, opacity: 1 }} viewport={{ once: true, margin: '-60px' }} transition={{ type: 'spring', stiffness: 130, damping: 14, delay: 0.3 }} className="ml-10 rounded-3xl rounded-br-md bg-[var(--primary-orange)] px-6 py-4 text-xl font-bold leading-snug text-white md:ml-0 md:text-2xl/snug"><span className="mb-0.5 block font-display text-base">{pair.skill}</span>You still have to {pair.you}.</motion.p>
            </li>
          ))}
        </ul>
        <figure className="mx-auto mt-14 flex max-w-4xl flex-col items-center gap-6 text-center sm:flex-row sm:gap-8 sm:text-left">
          <StaffImage src={teamMembers.find((member) => member.name === 'Austin Zhao')?.image} alt="" loading="lazy" className="h-28 w-28 flex-none rounded-full object-cover" />
          <div>
            <blockquote className="text-xl font-semibold leading-relaxed md:text-2xl/relaxed">“It’s difficult to predict what the world will look like in 10 or 20 years, but there are certain skills that will remain valuable regardless of how much technology advances.”</blockquote>
            <figcaption className="mt-2 text-lg text-[var(--text-light)]">Austin Zhao, Cofounder and CEO</figcaption>
          </div>
        </figure>
      </div>
    </section>
  );
}
