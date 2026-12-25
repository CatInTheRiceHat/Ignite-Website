import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import BlurFade from '../components/ui/blur-fade';
import CampfireCircle from '../components/resources/CampfireCircle';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { COURSE_LAUNCH_DAY, coursesAreOpen } from '../config/launch';
import { ENROLL_PATH, PARTNERSHIP_MEETING_URL } from '../lib/links';

const headingStyles = 'text-balance font-rammetto text-3xl/[1.35] md:text-5xl/[1.35]';

const tools = [
  { title: 'Ignite Guides', art: '/mascots/Curious.webp', text: 'Short articles you can read online, for when you need help with something real today.' },
  { title: 'Printables', art: '/mascots/Finance.webp', text: 'Budget planners, study schedules and checklists to put on the fridge.' },
  { title: 'Short Videos', art: '/mascots/Project.webp', text: 'One skill in a couple of minutes, for when you do not have time for a whole lesson.' },
  { title: 'Kits for Teachers and Clubs', art: '/mascots/Mentor.webp', text: 'Everything you need to run an Ignite session with your own group.' },
];

const campfires = [
  { name: 'Forgelings', line: 'The builders of Ignite.', art: '/campfire/Forgelings.webp' },
  { name: 'Candlelings', line: 'The curious minds of Ignite.', art: '/campfire/Candlelings.webp' },
  { name: 'Lanternlings', line: 'The ones who bring people together.', art: '/campfire/Lanternlings.webp' },
];

const matchSeasons = ['Winter', 'Spring', 'Summer', 'Fall'];

// The names from the shop in the Learning Hub, in its order: fewest Embers first.
const merch = [
  { name: 'Fired Up Button Pin', art: 'Button Pin', text: 'A glossy Sol for your bag' },
  { name: 'Hot Takes Sticky Notes', art: 'Sticky Notes', text: 'With Sol in the corner' },
  { name: 'Stick Around Sol Sticker', art: 'Sticker', text: 'For your laptop or bottle' },
  { name: 'Sol-id Gold Pin', art: 'Enamel Pin', text: 'Enamel with shiny gold lines' },
  { name: 'Sol on the Go Keychain', art: 'Keychain', text: 'A clear acrylic Sol charm' },
  { name: 'Ink-ferno Pen', art: 'Pen', text: 'With a tiny Sol charm' },
  { name: 'Matchbox Pencil Pouch', art: 'Pencil Case', text: 'Canvas with an orange zipper' },
  { name: 'Burning Questions Notebook', art: 'Notebook', text: 'For notes and big ideas' },
  { name: 'Sol Mate', art: 'Plush Keychain', text: 'A tiny Sol plush' },
  { name: 'Carry the Torch Tote', art: 'Tote Bag', text: 'A cream canvas bag' },
];

function Merch() {
  return (
    <section id="merch" className="scroll-mt-32 overflow-hidden bg-[var(--bg-cream)] px-4 py-16 md:py-24" aria-labelledby="merch-heading">
      <div className="text-center">
        <h2 id="merch-heading" className={`${headingStyles} text-[var(--primary-orange)]`}>Ignite Merch</h2>
        <p className="mx-auto mt-4 max-w-2xl text-xl leading-relaxed text-[var(--text-light)]">Take a little Sol with you. These are on the way. Start learning now to earn Embers, and save them to trade for your favorites.</p>
      </div>
      <ul className="mx-auto mt-12 flex max-w-6xl flex-wrap justify-center gap-3 sm:gap-4">
        {merch.map((item, i) => (
          <li key={item.name} className="w-[calc(50%-.375rem)] sm:w-[calc(33.333%-.75rem)] lg:w-[calc(20%-.8rem)]"><BlurFade delay={(i % 5) * 0.06} className={`h-full overflow-hidden rounded-3xl bg-white text-center text-[var(--text-charcoal)] transition-transform duration-300 hover:-translate-y-2 hover:rotate-0 ${i % 2 ? 'rotate-1' : '-rotate-1'}`}>
            <img src={`/shop/${encodeURIComponent(item.art)}.webp`} alt="" width={1024} height={1024} loading="lazy" className="aspect-square w-full object-cover" />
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
    <section className="relative text-center lg:aspect-[2064/512] lg:text-white" aria-labelledby="resources-heading">
      <div className="mx-auto max-w-3xl px-4 py-12 lg:absolute lg:left-0 lg:top-1/2 lg:z-10 lg:w-[39%] lg:-translate-y-1/2 lg:px-[2.5vw] lg:py-0 lg:[text-shadow:0_2px_8px_rgb(0_0_0/0.6)]">
        <h1 id="resources-heading" className="text-balance font-rammetto text-4xl/[1.3] text-[var(--primary-orange)] md:text-5xl/[1.3] lg:text-[3vw]/[1.3] lg:text-white">The Courses Are Just the Start</h1>
        <p className="mt-4 text-balance text-xl font-semibold leading-relaxed lg:mt-[1vw] lg:font-bold lg:text-[1.55vw]/[1.5]">Here is what we are building next. We are working very hard on it.</p>
      </div>
      <img src="/backgrounds/ComingH.webp" alt="" width={2064} height={512} className="h-60 w-full object-cover object-[52%_50%] sm:h-72 lg:absolute lg:inset-0 lg:h-full" fetchPriority="high" />
      <div className="absolute inset-0 hidden bg-black/25 lg:block" />
    </section>

    <section className="px-4 py-16 md:py-24" aria-labelledby="tools-heading">
      <div className="mx-auto max-w-7xl">
        <div className="text-center"><h2 id="tools-heading" className={`${headingStyles} text-[var(--primary-orange)]`}>Ignite Resources</h2><p className="mx-auto mt-4 max-w-2xl text-xl leading-relaxed text-[var(--text-light)]">Free tools for students, families and teachers.</p></div>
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
          <h2 id="matches-heading" className={`${headingStyles} text-white`}>Ignite Matches</h2>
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
        <h2 id="campfires-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>Find Your People at Campfire</h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">Campfire has two separate moderated forums: one for high school students, and one for college students and adults.</p>
        <CampfireCircle />
        <h3 className="mt-20 text-center text-3xl">Which Team Is Yours?</h3>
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
        <h2 id="organizations-heading" className={`${headingStyles} text-[var(--primary-orange)]`}>Ignite for Organizations</h2>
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
