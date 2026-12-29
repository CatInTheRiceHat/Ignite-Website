import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import SampleLesson from '../components/course/SampleLesson';
import CourseCreators from '../components/program/CourseCreators';
import BlurFade from '../components/ui/blur-fade';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { DEMO_PATH, sampleWeek } from '../config/courseDemo';
import { canEnroll, courseStatus } from '../config/launch';
import { courseBySlug, courseDetails, coursePath } from '../data/courseDetails';
import { courseFields, courseFormats, developmentCourses } from '../data/program';
import { courseTasters } from '../data/samples';
import { ENROLL_PATH } from '../lib/links';
import NotFound from './NotFound';

const primary = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]';
const secondary = 'inline-flex min-h-12 items-center justify-center rounded-full border-2 border-[var(--primary-orange)] bg-white px-8 py-4 text-button font-bold text-[var(--primary-orange)] transition-colors hover:bg-orange-50';

const Course = () => {
  const { pathname } = useLocation();
  const course = courseBySlug(pathname.replace(/\/+$/, '').split('/').pop());
  if (!course) return <NotFound />;
  const enrolling = canEnroll(course);
  const detail = courseDetails[course.title];
  const sample = courseTasters[course.title];
  const field = courseFields.find((item) => item.id === course.field)!;
  const neighbors = developmentCourses.filter((item) => item.field === course.field && item !== course)
    .sort((a, b) => Number(canEnroll(b)) - Number(canEnroll(a))).slice(0, 3);
  const facts = [
    { label: 'Who it is for', value: 'Any age' },
    { label: 'How long', value: course.launch ? 'Six weeks, 4 to 5 hours a week' : course.duration ?? (enrolling ? 'At your own pace' : 'To be announced') },
    { label: 'Status', value: courseStatus(course) },
  ];

  return (
    <div className="bg-[var(--bg-cream)]">
      <section className="relative isolate overflow-hidden bg-[var(--text-charcoal)] px-4 pb-14 pt-8 text-white md:pb-20 md:pt-12">
        {/* Drawn a little larger than the section, so the blur has no pale edge. */}
        <img src={course.headerImage ?? course.icon} alt="" className="absolute inset-0 -z-20 h-full w-full scale-110 object-cover blur-lg" />
        <div className="absolute inset-0 -z-10 bg-black/60" />
        <div className="mx-auto max-w-7xl">
          <Link to="/overview#course-catalog" className="inline-flex min-h-11 items-center text-lg font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">All courses</Link>
          <div className="mt-4 grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
            <motion.div initial={{ opacity: 0, rotate: -3, y: 24 }} animate={{ opacity: 1, rotate: 0, y: 0 }} transition={{ type: 'spring', stiffness: 110, damping: 13 }} className="overflow-hidden rounded-[2rem] shadow-xl lg:order-2">
              <img src={course.headerImage ?? course.icon} alt="" width={2752} height={1536} className="aspect-[43/24] h-auto w-full object-cover" />
            </motion.div>
            <div>
              <p className="text-lg font-bold">{field.label}</p>
              <h1 className="mt-2 text-balance font-rammetto text-3xl/[1.35] text-white md:text-5xl/[1.3]">{course.title}</h1>
              <p className="mt-5 text-xl leading-relaxed">{course.description}</p>
              <div className="mt-7 flex flex-wrap gap-4">
                {enrolling ? <Link to={ENROLL_PATH} className={primary}>Enroll Free<RedirectArrow /></Link> : <Link to="/#skill-quiz" className={primary}>Find a Course Opening Now<RedirectArrow /></Link>}
                {sample && <a href="#sample" onClick={(event) => { event.preventDefault(); document.getElementById('sample')?.scrollIntoView({ behavior: 'smooth' }); }} className={secondary}>Try a Lesson</a>}
              </div>
            </div>
          </div>
          <dl className="mt-10 grid gap-4 sm:grid-cols-3">
            {facts.map((fact) => <div key={fact.label} className="rounded-3xl border-2 border-orange-100 bg-white p-5 text-[var(--text-charcoal)]"><dt className="text-base font-bold text-[var(--text-light)]">{fact.label}</dt><dd className="mt-1 font-display text-lg font-bold leading-snug sm:text-xl">{fact.value}</dd></div>)}
          </dl>
        </div>
      </section>

      <section className="bg-white px-4 py-16 md:py-20" aria-labelledby="learn-heading">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <h2 id="learn-heading" className="font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-4xl/[1.35]">{enrolling ? 'What You Will Learn' : 'What It Will Cover'}</h2>
            <ul className="mt-7 grid gap-4">
              {detail.learn.map((item, index) => <li key={item}><BlurFade delay={index * 0.06} className="flex items-start gap-4 text-xl leading-relaxed"><CheckCircle2 aria-hidden="true" className="mt-1 h-6 w-6 flex-none text-[var(--primary-orange)]" />{item}</BlurFade></li>)}
            </ul>
            <CourseCreators course={course} className="mt-8" />
          </div>
          <div className="self-center rounded-[2rem] bg-[var(--text-charcoal)] p-8 text-white">
            <img src={course.icon} alt="" className="h-28 w-28 object-contain" loading="lazy" />
            {detail.make && <><h3 className="mt-5 text-2xl text-white">What You Will Make</h3><p className="mt-2 text-xl leading-relaxed">{detail.make}</p></>}
            <h3 className="mt-5 text-2xl text-white">How You Learn</h3>
            <p className="mt-2 text-xl leading-relaxed">{detail.inside ?? courseFormats[course.format].description}</p>
            {course.prerequisites && <p className="mt-4 text-lg leading-relaxed text-white/90">{course.prerequisites}</p>}
          </div>
        </div>
      </section>

      <section id="sample" className="scroll-mt-[var(--header)] px-4 py-16 md:py-20" aria-labelledby="sample-heading">
        <div className="mx-auto max-w-7xl">
          <h2 id="sample-heading" className="text-center font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">{sample ? 'Try a Lesson' : enrolling ? 'Ready to Start?' : 'Sample Lesson on the Way'}</h2>
          {sample ? (
            <>
              <p className="mx-auto mb-10 mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">No account needed. Read a little, play a little and ask Sol when you get stuck.</p>
              <SampleLesson sample={sample} course={course.title} />
              {course === sampleWeek.course && <p className="mt-8 text-center text-lg">Want more? <Link to={DEMO_PATH} className="font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">Try the whole first week</Link>.</p>}
            </>
          ) : <p className="mx-auto mt-4 max-w-2xl text-center text-xl leading-relaxed text-[var(--text-light)]">{enrolling ? 'Create a free account to start the first lesson on the Learning Hub.' : 'We are still building this course. You will be able to try a lesson here before it opens.'}</p>}
        </div>
      </section>

      <section className="bg-white px-4 py-16 md:py-20" aria-labelledby="track-heading">
        <div className="mx-auto max-w-7xl">
          <h2 id="track-heading" className="font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-4xl/[1.35]">More in {field.label}</h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {neighbors.map((item) => (
              <li key={item.title}>
                <Link to={coursePath(item)} className="group block h-full overflow-hidden rounded-[2rem] border-2 border-orange-100 bg-white transition hover:-translate-y-1 hover:shadow-lg">
                  <img src={item.headerImage ?? item.icon} alt="" width={2752} height={1536} loading="lazy" className="aspect-[43/24] h-auto w-full object-cover" />
                  <span className="block p-6 font-display text-xl font-bold leading-snug group-hover:underline">{item.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};

export default Course;