import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import StaffImage from '../components/ui/staff-image';
import { DEFAULT_STAFF_IMAGE, internCount, teamMembers } from '../data/mentors';
import AboutVideo from '../components/program/AboutVideo';
import LaunchPopup from '../components/program/LaunchPopup';
import SummerResults from '../components/program/SummerResults';
import HomeHero from '../components/home/HomeHero';
import MeetSol from '../components/home/MeetSol';
import SeasonIntro from '../components/home/SeasonIntro';
import SkillQuiz from '../components/home/SkillQuiz';
import StillYou from '../components/home/StillYou';
import Tracks from '../components/home/Tracks';
import WhyIgnite from '../components/home/WhyIgnite';
import { seasonIntroDue } from '../config/season';

const faces = teamMembers.filter((member) => member.role !== 'Former Staff' && member.image && member.image !== DEFAULT_STAFF_IMAGE).slice(0, 14);

const Home = () => {
  // The season intro already says what the launch popup says, so a visit shows one or the other.
  const [introPlays] = useState(seasonIntroDue);
  const [introOpen, setIntroOpen] = useState(introPlays);

  return (
    <div className="bg-[var(--bg-cream)]">

      <HomeHero play={!introOpen} />

      <SkillQuiz />

      <WhyIgnite />

      <StillYou />

      <Tracks />

      <MeetSol />

      <SummerResults />

      <AboutVideo />

      <section className="px-4 pb-20 text-center md:pb-24" aria-labelledby="home-team-heading">
        <h2 id="home-team-heading" className="mx-auto max-w-4xl text-balance font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">Built by {internCount} interns, for anyone who is curious</h2>
        <p className="mx-auto mt-4 max-w-2xl text-xl leading-relaxed text-[var(--text-light)]">Any age, anywhere. You do not need experience, and you do not need to know what you want to be.</p>
        <ul aria-hidden="true" className="mx-auto mt-10 flex max-w-7xl flex-wrap justify-center gap-y-3 pl-4">
          {faces.map((member) => <li key={member.name} className="-ml-4 transition-transform duration-300 hover:-translate-y-2"><StaffImage src={member.image} alt="" loading="lazy" className="h-16 w-16 rounded-full border-4 border-[var(--bg-cream)] object-cover md:h-24 md:w-24" /></li>)}
        </ul>
        <Link to="/team" className="mt-10 inline-flex min-h-14 items-center rounded-full bg-[var(--primary-orange)] px-10 py-4 font-sans text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Meet the Team</Link>
      </section>

      <AnimatePresence>{introOpen && <SeasonIntro onClose={() => setIntroOpen(false)} />}</AnimatePresence>
      {!introPlays && <LaunchPopup />}

    </div>
  );
};

export default Home;
