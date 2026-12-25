import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import StaffImage from '../components/ui/staff-image';
import { DEFAULT_STAFF_IMAGE, internCount, teamMembers } from '../data/mentors';
import AboutVideo from '../components/program/AboutVideo';
import SummerResults from '../components/program/SummerResults';
import HomeHero from '../components/home/HomeHero';
import LifeStory from '../components/home/LifeStory';
import MeetSol from '../components/home/MeetSol';
import SeasonIntro from '../components/home/SeasonIntro';
import SkillQuiz from '../components/home/SkillQuiz';
import Tracks from '../components/home/Tracks';
import { seasonIntroDue } from '../config/season';

const faces = teamMembers.filter((member) => member.role !== 'Former Staff' && member.image && member.image !== DEFAULT_STAFF_IMAGE).slice(0, 14);

const Home = () => {
  const [introOpen, setIntroOpen] = useState(seasonIntroDue);

  return (
    <div className="bg-[var(--bg-cream)]">

      <HomeHero play={!introOpen} />

      <SkillQuiz />

      <LifeStory play={!introOpen} />

      <Tracks />

      <MeetSol />

      <SummerResults />

      <AboutVideo />

      <section className="relative isolate overflow-hidden px-4 pb-[max(20rem,19vw)] pt-20 text-center md:pt-24" aria-labelledby="home-team-heading">
        <img src="/backgrounds/Hero%204.webp?v=f0898cf4" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-bottom" loading="lazy" />
        <h2 id="home-team-heading" className="mx-auto max-w-4xl text-balance font-rammetto text-3xl/[1.35] text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.4)] md:text-5xl/[1.35]">Built by {internCount} Interns, for Anyone Who Is Curious</h2>
        <p className="mx-auto mt-4 max-w-2xl text-xl font-bold leading-relaxed text-white drop-shadow-[0_2px_6px_rgb(26_26_46/0.9)]">Any age, anywhere. You do not need experience, and you do not need to know what you want to be.</p>
        <ul aria-hidden="true" className="mx-auto mt-10 flex max-w-7xl flex-wrap justify-center gap-y-3 pl-4">
          {faces.map((member) => <li key={member.name} className="-ml-4"><StaffImage src={member.image} alt="" loading="lazy" className="h-16 w-16 rounded-full border-4 border-[var(--bg-cream)] object-cover md:h-24 md:w-24" /></li>)}
        </ul>
        <Link to="/team" className="mt-10 inline-flex min-h-14 items-center rounded-full bg-[var(--primary-orange)] px-10 py-4 font-sans text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Meet the Team</Link>
      </section>

      <AnimatePresence>{introOpen && <SeasonIntro onClose={() => setIntroOpen(false)} />}</AnimatePresence>

    </div>
  );
};

export default Home;
