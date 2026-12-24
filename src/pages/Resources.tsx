import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import BlurFade from '../components/ui/blur-fade';
import Embers from '../components/ui/embers';
import { HeartHandshake, MessagesSquare, Trophy, Users, type LucideIcon } from 'lucide-react';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { COURSE_LAUNCH_DAY, coursesAreOpen } from '../config/launch';
import { ENROLL_PATH, PARTNERSHIP_MEETING_URL } from '../lib/links';

const headingStyles = 'text-balance font-rammetto text-3xl/[1.35] md:text-5xl/[1.35]';
const label = 'inline-block rounded-full bg-[var(--text-charcoal)] px-4 py-1.5 text-base font-bold text-white';

const tools = [
  { title: 'Ignite Guides', art: '/mascots/Curious.webp', text: 'Short articles you can read online, for when you need help with something real today.' },
  { title: 'Printables', art: '/mascots/Finance.webp', text: 'Budget planners, study schedules and checklists to put on the fridge. You will find them in the Ignite shop too.' },
  { title: 'Short videos', art: '/mascots/Project.webp', text: 'One skill in a couple of minutes, for when you do not have time for a whole lesson.' },
  { title: 'Kits for teachers and clubs', art: '/mascots/Mentor.webp', text: 'Everything you need to run an Ignite session with your own group.' },
];

const campfireParts: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Trophy, title: 'See every Match', text: 'New competitions are posted here first.' },
  { icon: Users, title: 'Find teammates', text: 'Looking for a partner for a Match? Ask here.' },
  { icon: HeartHandshake, title: 'Ask a mentor', text: 'Real people will be here to answer your questions.' },
  { icon: MessagesSquare, title: 'Just talk', text: 'Share a win, ask for advice or say hi.' },
];

const examplePosts = [
  { who: 'A student', text: 'I have to speak in front of my whole class on Friday. How do you stop shaking?' },
  { who: 'A mentor', text: 'You don’t have to stop. Practice the first two sentences until they are easy. The rest gets calmer from there.', mentor: true },
  { who: 'A student', text: 'I can sew but I can’t draw. Anyone want to team up for the hoodie Match?' },
];

const campfires = [
  { name: 'Forgelings', line: 'The builders of Ignite.', art: '/campfire/Forgelings.webp' },
  { name: 'Candlelings', line: 'The curious minds of Ignite.', art: '/campfire/Candlelings.webp' },
  { name: 'Lanternlings', line: 'The ones who bring people together.', art: '/campfire/Lanternlings.webp' },
];

const matchSeasons = ['Winter', 'Spring', 'Summer', 'Fall'];

// The names from the shop in the Learning Hub.
const merch = [
  { name: 'Sol Mate', art: 'Plush Keychain', text: 'A tiny Sol plush' },
  { name: 'Carry the Torch Tote', art: 'Tote Bag' },
  { name: 'Burning Questions Notebook', art: 'Notebook' },
  { name: 'Sol-id Gold Pin', art: 'Enamel Pin' },
  { name: 'Printable Planners', text: 'Budgets, study plans and more' },
  { name: 'Ink-ferno Pen', art: 'Pen' },
  { name: 'Matchbox Pencil Pouch', art: 'Pencil Case' },
  { name: 'Hot Takes Sticky Notes', art: 'Sticky Notes' },
  { name: 'Sol on the Go Keychain', art: 'Keychain' },
  { name: 'Stick Around Sol Sticker', art: 'Sticker' },
  { name: 'Fired Up Button Pin', art: 'Button Pin' },
];

/** A drawn budget page, for the one item in the shop that is paper and not a photo. */
const Planner = () => (
  <svg viewBox="0 0 300 300" aria-hidden="true" className="aspect-square w-full bg-[#FFE6CC]">
    <g transform="rotate(-5 150 150)">
      <rect x="66" y="34" width="172" height="232" rx="8" fill="#D46A20" opacity=".25" />
      <rect x="60" y="28" width="172" height="232" rx="8" fill="#fff" />
      <text x="76" y="62" fill="#F07B2A" fontFamily="'Rammetto One', sans-serif" fontSize="19">My Budget</text>
      {['Save', 'Food', 'Travel', 'Fun', 'Give'].map((row, i) => (
        <g key={row}>
          <rect x="76" y={84 + i * 33} width="16" height="16" rx="4" fill="none" stroke="#F07B2A" strokeWidth="3" />
          <text x="101" y={98 + i * 33} fill="#1A1A2E" fontFamily="Poppins, sans-serif" fontSize="14" fontWeight="600">{row}</text>
          <path d={`M160 ${100 + i * 33}H216`} stroke="#E4D3C2" strokeWidth="3" strokeLinecap="round" />
        </g>
      ))}
    </g>
  </svg>
);

function Merch() {
  return (
    <section id="merch" className="scroll-mt-32 overflow-hidden bg-[var(--primary-orange)] px-4 py-16 text-white md:py-24" aria-labelledby="merch-heading">
      <div className="text-center">
        <span className={label}>Coming soon</span>
        <h2 id="merch-heading" className={`${headingStyles} mt-4 text-white`}>Ignite Merch</h2>
        <p className="mx-auto mt-4 max-w-2xl text-xl font-bold leading-relaxed">Take a little Sol with you. These are on the way. Start learning now to earn Embers, and save them to trade for your favorites.</p>
      </div>
      <ul className="mx-auto mt-12 flex max-w-7xl flex-wrap justify-center gap-3 sm:gap-4">
        {merch.map((item, i) => (
          <li key={item.name} className="w-[calc(50%-.375rem)] sm:w-[calc(33.333%-.75rem)] lg:w-[calc(16.666%-.875rem)]"><BlurFade delay={(i % 6) * 0.06} className={`h-full overflow-hidden rounded-3xl bg-white text-center text-[var(--text-charcoal)] transition-transform duration-300 hover:-translate-y-2 hover:rotate-0 ${i % 2 ? 'rotate-1' : '-rotate-1'}`}>
            {item.art ? <img src={`/shop/${encodeURIComponent(item.art)}.webp`} alt="" width={1024} height={1024} loading="lazy" className="aspect-square w-full object-cover" /> : <Planner />}
            <p className="px-2 pt-3 font-display text-lg font-bold leading-snug">{item.name}</p>
            <p className="px-2 pb-4 pt-1 text-base leading-snug text-[var(--text-light)]">{item.text}</p>
          </BlurFade></li>
        ))}
      </ul>
    </section>
  );
}

const Resources = () => (
  <div className="bg-[var(--bg-cream)]">
    <section className="relative isolate overflow-hidden px-4 py-20 text-center text-white md:py-28" aria-labelledby="resources-heading">
      <img src="/matches/Background.webp" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_70%]" fetchPriority="high" />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(26_26_46/0.68),rgb(26_26_46/0.25))]" />
      <Embers count={60} />
      <div className="relative mx-auto max-w-4xl">
        <h1 id="resources-heading" className="font-rammetto text-4xl/[1.3] text-white md:text-6xl/[1.3]">The courses are just the start</h1>
        <p className="mx-auto mt-6 max-w-2xl text-xl font-semibold leading-relaxed md:text-2xl/relaxed">Here is what we are building next. We are working very hard on it.</p>
      </div>
    </section>

    <section className="px-4 py-16 md:py-24" aria-labelledby="tools-heading">
      <div className="mx-auto max-w-7xl">
        <div className="text-center"><span className={label}>Coming next</span><h2 id="tools-heading" className={`${headingStyles} mt-4 text-[var(--primary-orange)]`}>Ignite Resources</h2><p className="mx-auto mt-4 max-w-2xl text-xl leading-relaxed text-[var(--text-light)]">Free tools for students, families and teachers.</p></div>
        <ul className="mt-12 flex flex-wrap justify-center gap-6">
          {tools.map((tool, i) => (
            <li key={tool.title} className="w-full sm:w-[calc(50%-.75rem)] lg:w-[calc(25%-1.125rem)]"><BlurFade delay={i * 0.08} className="group h-full rounded-[2rem] border-2 border-orange-100 bg-white p-7 text-center transition hover:-translate-y-1 hover:shadow-lg">
              <img src={tool.art} alt="" loading="lazy" className="mx-auto h-32 w-32 object-contain transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
              <h3 className="mt-5 text-2xl leading-snug">{tool.title}</h3>
              <p className="mt-3 text-lg leading-relaxed text-[var(--text-light)]">{tool.text}</p>
            </BlurFade></li>
          ))}
        </ul>
      </div>
    </section>

    <section id="matches" className="scroll-mt-32 overflow-x-clip bg-[var(--text-charcoal)] px-4 py-16 text-white md:py-24" aria-labelledby="matches-heading">
      <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <span className="inline-block rounded-full bg-white px-4 py-1.5 text-base font-bold text-[var(--text-charcoal)]">{coursesAreOpen() ? 'Open now' : `Opens ${COURSE_LAUNCH_DAY}`}</span>
          <h2 id="matches-heading" className={`${headingStyles} mt-4 text-white`}>Ignite Matches</h2>
          <p className="mt-5 text-xl leading-relaxed">Pick a challenge, make something and send it in. Everyone votes, and the top three win Embers and a spot in the Hall of Flames.</p>
          <p className="mt-4 text-xl leading-relaxed">A new season of Matches starts four times a year.</p>
        </div>
        <motion.div initial={{ rotate: 6, y: -30, opacity: 0 }} whileInView={{ rotate: -2, y: 0, opacity: 1 }} viewport={{ once: true, margin: '-80px' }} transition={{ type: 'spring', stiffness: 90, damping: 7 }} style={{ transformOrigin: '50% 0' }} className="rounded-lg bg-[var(--bg-cream)] p-4 pb-6 text-[var(--text-charcoal)] shadow-2xl">
          <img src="/matches/Hoodie1.webp" alt="Three flame mascots sewing a hoodie in a cozy workshop" width={1376} height={768} loading="lazy" className="h-auto w-full rounded" />
          <h3 className="mt-4 px-2 text-2xl">Design the Next Ignite Hoodie</h3>
        </motion.div>
      </div>
      <ul aria-label="Match seasons" className="mx-auto mt-14 grid max-w-7xl grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
        {matchSeasons.map((name, i) => (
          <li key={name}><BlurFade delay={i * 0.08} className="group relative isolate flex aspect-[4/3] items-end overflow-hidden rounded-3xl p-4 sm:p-6">
            <img src={`/backgrounds/${name}.webp`} alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />
            <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[rgb(26_26_46/0.9)] to-transparent" />
            <p className="text-xl font-bold sm:text-2xl">{name}{i === 0 && <span className="block text-base sm:text-lg">{coursesAreOpen() ? 'Season one, on now' : `Season one, ${COURSE_LAUNCH_DAY}`}</span>}</p>
          </BlurFade></li>
        ))}
      </ul>
    </section>

    <section id="campfires" className="scroll-mt-32 px-4 py-16 md:py-24" aria-labelledby="campfires-heading">
      <div className="mx-auto max-w-7xl">
        <h2 id="campfires-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>Find your people at Campfire</h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">Campfire has two separate moderated forums: one for high school students, and one for college students and adults.</p>
        <div className="mt-12 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <ul className="grid gap-7 sm:grid-cols-2">
            {campfireParts.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary-orange)] text-white"><Icon className="h-7 w-7" /></span>
                <h3 className="mt-3 text-2xl">{title}</h3>
                <p className="mt-1 text-lg leading-relaxed text-[var(--text-light)]">{text}</p>
              </li>
            ))}
          </ul>
          <div>
            <ul aria-label="Example posts" className="space-y-4">
              {examplePosts.map((post, i) => (
                <li key={post.text}><BlurFade delay={i * 0.25} className={`w-[90%] rounded-3xl p-5 text-lg leading-relaxed shadow-sm ${post.mentor ? 'ml-auto rounded-br-md bg-[var(--primary-orange)] font-bold text-white' : 'rounded-bl-md bg-white'}`}>
                  <span className={`block font-display text-base font-bold ${post.mentor ? 'text-white' : 'text-[var(--text-light)]'}`}>{post.who}</span>{post.text}
                </BlurFade></li>
              ))}
            </ul>
            <p className="mt-4 text-center text-base text-[var(--text-light)]">Example posts. Every post is checked before anyone else sees it.</p>
          </div>
        </div>
        <h3 className="mt-20 text-center text-3xl">Which team is yours?</h3>
        <p className="mx-auto mt-3 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">Students join one of three teams. The things you finish help your team win the monthly Campfire Cup.</p>
        <ul className="mt-10 grid gap-6 md:grid-cols-3">
          {campfires.map((team, i) => <li key={team.name}><BlurFade delay={i * 0.1} className="group h-full overflow-hidden rounded-[2rem] bg-white shadow-sm"><div className="overflow-hidden"><img src={team.art} alt="" width={1200} height={670} loading="lazy" className="aspect-[4/3] h-auto w-full object-cover transition-transform duration-500 group-hover:scale-110" /></div><div className="p-6 text-center"><h4 className="font-display text-2xl font-bold">{team.name}</h4><p className="mt-1 text-lg text-[var(--text-light)]">{team.line}</p></div></BlurFade></li>)}
        </ul>
        <div className="mt-10 text-center"><Link to={ENROLL_PATH} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Enroll Free<RedirectArrow /></Link></div>
      </div>
    </section>

    <section id="organizations" className="relative isolate scroll-mt-32 overflow-hidden px-4 py-16 md:py-28" aria-labelledby="organizations-heading">
      <img src="/backgrounds/Practical%20Learning.webp" alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover" />
      <div className="mx-auto max-w-4xl rounded-[2.5rem] bg-[var(--bg-cream)] p-7 text-center shadow-2xl sm:p-12">
        <span className={label}>Our next big project</span>
        <h2 id="organizations-heading" className={`${headingStyles} mt-4 text-[var(--primary-orange)]`}>Ignite for Organizations</h2>
        <p className="mt-5 font-display text-2xl font-bold leading-snug">Your students know you. Let’s bring life skills to where they already are.</p>
        <p className="mx-auto mt-4 max-w-2xl text-xl leading-relaxed text-[var(--text-light)]">We want to design lessons and activities with schools, clubs and nonprofits, built around your students and the program you already run. This is a huge part of where Ignite is going, and the first groups will shape it with us.</p>
        <a href={PARTNERSHIP_MEETING_URL} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Talk About Your Program<RedirectArrow /></a>
        <p className="mt-4 text-lg text-[var(--text-light)]">Pick a time and tell us what your students need.</p>
      </div>
    </section>

    <Merch />
  </div>
);

export default Resources;
