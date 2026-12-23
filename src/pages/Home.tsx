import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import BlurFade from '../components/ui/blur-fade';
import StaffImage from '../components/ui/staff-image';
import { DEFAULT_STAFF_IMAGE, internCount, teamMembers } from '../data/mentors';
import { ENROLL_PATH } from '../lib/links';
import AboutVideo from '../components/program/AboutVideo';
import LaunchPopup from '../components/program/LaunchPopup';
import SummerResults from '../components/program/SummerResults';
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

      {/* Words stay in the dark sky and buttons on the open ground, so nothing covers Sol at the campfire. */}
      <section className="relative isolate flex min-h-[max(38rem,calc(100svh-8rem))] flex-col items-center justify-between gap-60 overflow-hidden px-4 pb-28 pt-10 text-center md:gap-48 md:pb-14 md:pt-12">
        <img src="/backgrounds/Hero.webp?v=cada5551" alt="" loading="eager" className="absolute inset-0 -z-20 h-full w-full object-cover object-[36%_50%] md:object-center" />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-3/5 bg-gradient-to-b from-[rgb(26_26_46/0.8)] via-[rgb(26_26_46/0.55)] to-transparent" />
        <BlurFade delay={0} className="w-full max-w-6xl">
          <h1 className="text-balance break-words font-rammetto text-[2.1rem]/[1.35] text-white sm:text-5xl/[1.35] lg:text-6xl/[1.35]">
            Find Your Fire. <span className="block">Build Skills for Life.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-xl font-bold leading-relaxed text-white md:text-2xl/relaxed">Free life skills courses, built by {internCount} interns.</p>
        </BlurFade>
        <BlurFade delay={0.2} className="grid w-full grid-cols-2 gap-3 sm:flex sm:justify-center sm:gap-4">
          <Link to={ENROLL_PATH} className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-3 py-4 font-sans text-lg sm:py-5 sm:text-button font-bold text-white shadow-button-depth transition-transform hover:scale-105 hover:bg-[var(--primary-orange-dark)] active:scale-95 sm:px-10">
            Enroll Now
            <RedirectArrow />
          </Link>
          <Link to="/program" className="inline-flex items-center justify-center rounded-full bg-white px-3 py-4 font-sans text-lg sm:py-5 sm:text-button font-bold text-[var(--primary-orange-dark)] transition-transform hover:scale-105 active:scale-95 sm:px-10">
            Explore Courses
          </Link>
        </BlurFade>
      </section>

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
