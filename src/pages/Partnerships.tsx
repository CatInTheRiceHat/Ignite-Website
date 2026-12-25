import { RedirectArrow } from '../components/ui/redirect-arrow';
import { Link } from 'react-router-dom';
import { BookOpen, HandHeart, Megaphone, Presentation, Sparkles } from 'lucide-react';
import Partners from '../components/partnerships/Partners';
import PartnershipApplication from '../components/partnerships/PartnershipApplication';
import { programCopy } from '../data/program';
import { PARTNERSHIP_FORM_URL } from '../lib/links';

const collaborationIdeas = [
  { icon: BookOpen, title: 'Bring Learning to Your Community', description: 'Explore Ignite courses or sample lessons for a school, club, or community program.' },
  { icon: Megaphone, title: 'Help Students Discover Ignite', description: 'Share learning opportunities through newsletters, community channels, or events.' },
  { icon: Sparkles, title: 'Create Something Useful Together', description: 'Develop or review learning resources for practical skills with us.' },
  { icon: Presentation, title: 'Make Space for Hands-On Learning', description: 'Explore hosting a workshop or live learning experience around your community’s interests.' },
  { icon: HandHeart, title: 'Help Keep Learning Accessible', description: 'Support access through sponsorship, resources, or professional expertise.' },
];

const Partnerships = () => (
  <div className="bg-[var(--bg-cream)]">
    <section className="relative text-center lg:aspect-[2064/512] lg:text-white" aria-labelledby="partnerships-heading">
      <div className="px-4 py-12 lg:absolute lg:left-0 lg:top-1/2 lg:z-10 lg:w-[66%] lg:-translate-y-1/2 lg:p-0 lg:[text-shadow:0_2px_8px_rgb(0_0_0/0.6)]">
        <h1 id="partnerships-heading" className="font-rammetto text-4xl/[1.4] text-[var(--primary-orange)] sm:text-5xl/[1.4] lg:text-[4.5vw]/[1.3] lg:text-white">Partnerships</h1>
        <p className="mt-4 text-xl font-semibold md:text-2xl lg:mt-[0.8vw] lg:text-[1.6vw]">Practical learning. Shared possibilities.</p>
      </div>
      <img src="/backgrounds/PartnershipsH.webp?v=735ddaf6" alt="" width={2064} height={512} className="h-60 w-full object-cover object-right sm:h-72 lg:absolute lg:inset-0 lg:h-full" fetchPriority="high" />
      <div className="absolute inset-0 hidden bg-black/25 lg:block" />
    </section>

    <Partners />

    <section className="relative overflow-hidden px-4 py-32" aria-labelledby="partnership-intro-heading">
      <img src="/backgrounds/Practical%20Learning.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-center" loading="lazy" />
      <div className="relative mx-auto max-w-4xl rounded-3xl bg-white/90 p-8 shadow-xl backdrop-blur-sm sm:p-10 md:p-14">
          <h2 id="partnership-intro-heading" className="text-balance font-rammetto text-3xl/[1.4] text-[var(--primary-orange)] sm:text-4xl/[1.4]">Bring Practical Learning to Your Community.</h2>
          <p className="mt-8 text-lg leading-relaxed text-[var(--text-light)] md:text-xl">
            Ignite is a student-led education initiative building free courses in practical life skills. We work with schools, community organizations, nonprofits, educators, and other collaborators to help more students discover learning they can use beyond the classroom.
          </p>
          <p className="mt-6 text-lg leading-relaxed text-[var(--text-light)] md:text-xl">
            Whether you want to introduce Ignite to your community, try a lesson with your students, develop educational resources together, or support our work, we’d love to explore what we can build together.
          </p>
          <a href={PARTNERSHIP_FORM_URL} target="_blank" rel="noopener noreferrer" className="mt-10 inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-[var(--primary-orange)] px-7 py-4 text-white shadow-button-depth transition-all hover:bg-[var(--primary-orange-dark)] motion-safe:hover:scale-105 motion-safe:active:scale-95 sm:px-10 font-sans font-bold text-button">
            Partner with Ignite
            <RedirectArrow />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
      </div>
    </section>

    <section className="relative overflow-hidden pt-24 pb-52 md:pb-64" aria-labelledby="collaboration-heading">
      <img src="/backgrounds/Together.webp" alt="" className="absolute bottom-0 left-0 h-[28rem] w-full object-cover object-right-bottom sm:inset-0 sm:h-full" loading="lazy" />
      <div className="relative mx-auto grid max-w-5xl grid-cols-1 gap-12 px-4 md:gap-16">
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="collaboration-heading" className="text-balance font-rammetto text-3xl/[1.4] text-[var(--primary-orange)] sm:text-4xl/[1.4] md:text-5xl/[1.4]">What Could We Build Together?</h2>
          <p className="mt-8 text-pretty text-lg leading-relaxed text-[var(--text-light)] md:text-xl">A few ways to start a conversation. We’ll discuss what’s possible and agree on the format, timing, and responsibilities together.</p>
        </div>
        <ul className="divide-y divide-orange-100 rounded-[2rem] border-2 border-orange-100 bg-white/90 px-6 py-2 shadow-xl backdrop-blur-sm sm:px-8">
          {collaborationIdeas.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex gap-4 py-8 sm:gap-5">
              <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-orange-50 text-[var(--primary-orange)]"><Icon className="h-6 w-6" aria-hidden="true" /></span>
              <div>
                <h3 className="text-lg/snug text-[var(--text-charcoal)] md:text-xl/snug">{title}</h3>
                <p className="mt-3 text-lg leading-relaxed text-[var(--text-light)]">{description}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="rounded-2xl border-l-8 border-[var(--primary-orange)] bg-white p-6 leading-relaxed text-[var(--text-light)] shadow-sm">
          These are possibilities to discuss, rather than confirmed services or schedules. {programCopy.availability}{' '}
          <Link to="/overview" className="rounded font-bold text-[var(--text-charcoal)] underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">See the current program.</Link>
        </p>
      </div>
    </section>

    <PartnershipApplication />
  </div>
);

export default Partnerships;