import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Flame } from 'lucide-react';
import { canEnroll, courseStatus } from '../../config/launch';
import { coursePath } from '../../data/courseDetails';
import { courseFields, developmentCourses } from '../../data/program';

// Where to center the round crop, from left (0%) to right (100%), so Sol is never cut off. The rest stay in the middle.
const crop: [string, string][] = [['Resilience', '100%'], ['Cybersecurity', '100%'], ['Intro to Economics', '2%'], ['Marketing', '88%'], ['Career', '85%'], ['Entrepreneurship', '78%'], ['Introduction to the Stock Market', '0%'], ['Communication', '90%'], ['Game Development', '83%'], ['AI Literacy', '100%'], ['Intro to Computer Science', '65%'], ['Social Impact', '95%'], ['Civic', '45%'], ['Scientific Research', '95%']];
const cropOf = (title: string) => crop.find(([start]) => title.startsWith(start))?.[1] ?? '50%';

/** A dotted trail through the middle of every course picture, waving down and up in between. Each course is 100 wide and the pictures are 128 pixels tall. */
const trail = (count: number) => `M50 64${Array.from({ length: count - 1 }, (_, i) => `C${i * 100 + 86} ${i % 2 ? 24 : 104} ${i * 100 + 114} ${i % 2 ? 24 : 104} ${i * 100 + 150} 64`).join('')}`;

/** The course catalog as four paths, with the courses that open first at the start of each one. */
export default function Tracks() {
  const [active, setActive] = useState(0);
  const still = useReducedMotion();
  const track = courseFields[active];
  const courses = developmentCourses.filter((course) => course.field === track.id);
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
              <img src={item.art} alt="" loading="lazy" className={`h-20 w-20 object-contain transition-transform duration-300 md:h-28 md:w-28 ${active === i ? '' : 'group-hover:rotate-6'}`} />
              <span className="mt-2 text-balance text-center font-display text-lg/snug font-bold md:text-xl/snug">{item.label}</span>
            </button>
          ))}
        </div>
        <div id="track-panel" role="tabpanel" aria-labelledby={`track-tab-${active}`} className="mt-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={track.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              <p className="mx-auto max-w-2xl text-center text-xl font-semibold leading-relaxed">{track.pitch}</p>
              <div className="relative mt-10">
                <svg aria-hidden="true" viewBox={`0 0 ${courses.length * 100} 128`} preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-32 w-full lg:block">
                  <motion.path d={trail(courses.length)} fill="none" stroke="#F07B2A" strokeWidth="6" strokeDasharray="2 16" strokeLinecap="round" vectorEffect="non-scaling-stroke" initial={still ? false : { opacity: 0, x: -80 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.8 }} />
                </svg>
                <ul className="relative grid gap-4 lg:auto-cols-[minmax(0,1fr)] lg:grid-flow-col lg:grid-rows-[repeat(3,auto)] lg:gap-0">
                  {courses.map((course, i) => (
                    <motion.li key={course.title} className="min-w-0 lg:row-span-3 lg:grid lg:grid-rows-subgrid" initial={still ? false : { opacity: 0, y: 40, scale: 0.7 }} whileInView={{ opacity: 1, y: 0, scale: 1 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 180, damping: 14, delay: i * 0.09 }}>
                      <Link to={coursePath(course)} className="group flex items-center gap-4 rounded-3xl bg-white p-3 lg:row-span-3 lg:grid lg:grid-cols-[minmax(0,1fr)] lg:grid-rows-subgrid lg:items-start lg:justify-items-center lg:gap-0 lg:bg-transparent lg:px-1.5 lg:py-0 lg:text-center">
                        <span className="relative flex-none">
                          <span className={`block h-20 w-20 overflow-hidden rounded-full border-4 shadow-md transition-transform duration-300 group-hover:scale-110 lg:h-32 lg:w-32 ${canEnroll(course) ? 'border-[var(--primary-orange)]' : 'border-white'}`}>
                            {/* The CAD picture has a toolbar along the top, so it is zoomed in just past it. */}
                            <img src={course.headerImage} alt="" width={2752} height={1536} loading="lazy" style={{ objectPosition: cropOf(course.title) }} className={`h-full w-full object-cover ${course.title.startsWith('3D Design') ? 'origin-bottom scale-[1.12]' : ''}`} />
                          </span>
                          {canEnroll(course) && <span aria-hidden="true" className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[var(--primary-orange)] text-white"><Flame className="h-5 w-5" /></span>}
                        </span>
                        <span className="min-w-0 lg:contents">
                          <span className="block font-display text-lg font-bold leading-snug group-hover:underline lg:mt-4 lg:text-balance">{course.title.split(':')[0]}</span>
                          <span className={`mt-1 block text-base ${course.launch || course.opensNext ? 'font-bold' : 'text-[var(--text-light)]'}`}>{courseStatus(course)}</span>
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
