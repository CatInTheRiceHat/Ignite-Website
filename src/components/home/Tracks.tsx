import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Flame } from 'lucide-react';
import { COURSE_LAUNCH_DAY, coursesAreOpen } from '../../config/launch';
import { coursePath } from '../../data/courseDetails';
import { courseFields, developmentCourses } from '../../data/program';

/** The course catalog as four paths, with the courses that open first at the start of each one. */
export default function Tracks() {
  const [active, setActive] = useState(2);
  const still = useReducedMotion();
  const track = courseFields[active];
  const courses = developmentCourses.filter((course) => course.field === track.id).sort((a, b) => Number(!!b.launch) - Number(!!a.launch));
  return (
    <section id="tracks" className="scroll-mt-32 overflow-hidden px-4 py-20 md:py-24" aria-labelledby="tracks-heading">
      <div className="mx-auto max-w-7xl">
        <h2 id="tracks-heading" className="text-center font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">Four tracks. Pick your path.</h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">Take one course or follow a whole track. You can switch any time.</p>
        <div role="tablist" aria-label="Tracks" className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5" onKeyDown={(event) => {
          const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
          if (!by) return;
          const next = (active + by + 4) % 4;
          setActive(next);
          document.getElementById(`track-tab-${next}`)?.focus();
        }}>
          {courseFields.map((item, i) => (
            <button key={item.id} id={`track-tab-${i}`} type="button" role="tab" aria-selected={active === i} aria-controls="track-panel" tabIndex={active === i ? 0 : -1} onClick={() => setActive(i)} className={`group relative flex flex-col items-center rounded-[2rem] border-2 px-3 pb-4 pt-3 transition-all ${active === i ? 'border-[var(--primary-orange)] bg-[#FFE6CC]' : 'border-orange-100 bg-white hover:-translate-y-1 hover:border-orange-200'}`}>
              <img src={item.art} alt="" loading="lazy" className={`h-20 w-20 object-contain transition-transform duration-300 md:h-28 md:w-28 ${active === i ? '-translate-y-1 scale-110' : 'group-hover:rotate-6'}`} />
              <span className="mt-2 font-display text-xl font-bold md:text-2xl">{item.track}</span>
            </button>
          ))}
        </div>
        <div id="track-panel" role="tabpanel" aria-labelledby={`track-tab-${active}`} className="mt-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={track.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              <p className="mx-auto max-w-2xl text-center text-xl font-semibold leading-relaxed">{track.pitch}</p>
              <div className="relative mt-10">
                <svg aria-hidden="true" viewBox="0 0 1200 120" preserveAspectRatio="none" className="absolute inset-x-0 top-10 hidden h-28 w-full lg:block">
                  <motion.path d="M0 60C100 0 200 0 300 60S500 120 600 60 800 0 900 60 1100 120 1200 60" fill="none" stroke="#F07B2A" strokeWidth="6" strokeDasharray="2 16" strokeLinecap="round" vectorEffect="non-scaling-stroke" initial={still ? false : { opacity: 0, x: -80 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.8 }} />
                </svg>
                <ul className="relative grid gap-4 lg:flex lg:justify-between lg:gap-3">
                  {courses.map((course, i) => (
                    <motion.li key={course.title} className={`min-w-0 lg:flex-1 ${i % 2 ? 'lg:pt-10' : ''}`} initial={still ? false : { opacity: 0, y: 40, scale: 0.7 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 180, damping: 14, delay: i * 0.09 }}>
                      <Link to={coursePath(course)} className="group flex items-center gap-4 rounded-3xl bg-white p-3 lg:flex-col lg:bg-transparent lg:p-0 lg:text-center">
                        <span className="relative flex-none">
                          <img src={course.headerImage} alt="" width={2752} height={1536} loading="lazy" className={`h-20 w-20 rounded-full border-4 object-cover shadow-md transition-transform duration-300 group-hover:scale-110 lg:h-32 lg:w-32 ${course.launch ? 'border-[var(--primary-orange)]' : 'border-white'}`} />
                          {course.launch && <span aria-hidden="true" className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[var(--primary-orange)] text-white"><Flame className="h-5 w-5" /></span>}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-display text-lg font-bold leading-snug group-hover:underline">{course.title.split(':')[0]}</span>
                          <span className={`mt-1 block text-base ${course.launch ? 'font-bold' : 'text-[var(--text-light)]'}`}>{!course.launch ? 'In development' : coursesAreOpen() ? 'Open now' : `Opens ${COURSE_LAUNCH_DAY}`}</span>
                        </span>
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
