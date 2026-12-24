import { useState } from 'react';
import { Link } from 'react-router-dom';
import { sampleWeek } from '../config/courseDemo';
import { courseFields, courseFormats, developmentCourses, programCopy, type CourseField, type CourseFormat, type DevelopmentCourse } from '../data/program';
import { COURSE_LAUNCH_DAY, courseStatus, coursesAreOpen, NEXT_COURSES_DAY, nextCoursesAreOpen } from '../config/launch';
import ProgramNextSteps from '../components/program/ProgramNextSteps';
import StaffImage from '../components/ui/staff-image';
import { courseDetails, coursePath } from '../data/courseDetails';
import { teamMembers } from '../data/mentors';
import { courseTasters } from '../data/samples';
import { ENROLL_PATH } from '../lib/links';
import { RedirectArrow } from '../components/ui/redirect-arrow';

const CourseCard = ({ course }: { course: DevelopmentCourse }) => {
  const summary = course.description?.trim() || 'Course in progress.';
  const instructors = course.instructors ?? [];
  const detail = courseDetails[course.title];

  return (
    <article className="flex h-full min-w-0 flex-col bg-white rounded-[2rem] overflow-hidden relative hover:-translate-y-1 hover:shadow-lg transition border-2 border-orange-100">
      {course.headerImage ? (
        <div className="aspect-[43/24] w-full shrink-0 overflow-hidden bg-orange-50">
          <img src={course.headerImage} alt="" width={2752} height={1536} className="block h-full w-full object-contain" loading="lazy" />
        </div>
      ) : (
        <div className="aspect-[43/24] w-full shrink-0 flex items-center justify-center bg-orange-50">
          <img src={course.icon} alt="" className="h-24 w-24 object-contain" loading="lazy" />
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-6 sm:p-8">
        <div className="flex gap-2 whitespace-nowrap text-xs font-bold text-[var(--text-charcoal)]">
          <span className="rounded-full bg-orange-100 px-3 py-1">{courseFormats[course.format].label}</span>
          <span className="rounded-full bg-[var(--bg-cream)] px-3 py-1">{courseStatus(course)}</span>
        </div>
        {/* The title's link covers the whole card. */}
        <h4 className="text-xl font-bold text-[var(--text-charcoal)] leading-snug"><Link to={coursePath(course)} className="after:absolute after:inset-0 hover:underline">{course.title}</Link></h4>
        <p className="text-base leading-relaxed text-[var(--text-light)]">{summary}</p>
        <ul className="list-disc space-y-1 pl-5 text-base leading-relaxed text-[var(--text-charcoal)] marker:text-[var(--primary-orange)]">{detail.learn.slice(0, 3).map((item) => <li key={item}>{item}</li>)}</ul>
        {detail.make && <p className="text-base leading-relaxed"><strong>You make: </strong>{detail.make}</p>}
        <p className="mt-auto pt-1 text-lg font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">{courseTasters[course.title] ? 'See the course and try a lesson' : 'See the course'}</p>
        {instructors.length > 0 && <footer className="min-w-0 rounded-2xl bg-[var(--bg-cream)] p-4 text-[var(--text-charcoal)]">
          <p className="text-center text-sm font-bold text-[var(--text-light)]">{instructors.length > 1 ? 'Developers' : 'Developer'}</p>
          <ul className="mx-auto mt-2 w-fit max-w-full space-y-3">
              {instructors.map((instructor) => (
                <li key={instructor.name} className="flex items-center gap-3" title={`${instructor.displayName ?? instructor.name}${instructor.grades ? ` · Grades ${instructor.grades}` : ''}`}>
                  <StaffImage src={teamMembers.find((member) => member.name === instructor.name)?.image} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 shrink-0 rounded-full border-2 border-[var(--primary-orange)] object-cover" />
                  <span className="min-w-0 break-words text-lg font-bold leading-tight">{instructor.displayName ?? instructor.name}{instructor.grades ? ` · Grades ${instructor.grades}` : ''}</span>
                </li>
              ))}
          </ul>
        </footer>}
      </div>
    </article>
  );
};

const Program = () => {
  const [format, setFormat] = useState<CourseFormat | 'all'>('all');
  const [field, setField] = useState<CourseField | 'all'>('all');
  const coursesForFormat = developmentCourses.filter((course) => format === 'all' || course.format === format);
  const coursesForField = developmentCourses.filter((course) => field === 'all' || course.field === field);
  const visibleCourses = coursesForFormat.filter((course) => field === 'all' || course.field === field);
  const visibleGroups = courseFields.map((group) => ({
    ...group,
    courses: visibleCourses.filter((course) => course.field === group.id),
  })).filter((group) => group.courses.length > 0);
  const formatCounts = {
    all: coursesForField.length,
    live: coursesForField.filter((course) => course.format === 'live').length,
    independent: coursesForField.filter((course) => course.format === 'independent').length,
  };
  const filters = [
    { value: 'all', label: 'All Formats' },
    { value: 'live', label: courseFormats.live.label },
    { value: 'independent', label: courseFormats.independent.label },
  ] as const;

  return (
    <div className="bg-[var(--bg-cream)]">
      <section className="bg-[var(--primary-orange)] py-20 text-white text-center shadow-lg relative overflow-hidden">
        <div className="absolute inset-y-0 right-0 w-full md:w-[46%] pointer-events-none opacity-20 sm:opacity-25 md:opacity-30">
          <img src="/mascots/Graduation.webp" alt="" className="h-full w-full object-contain object-right-bottom" loading="lazy" />
        </div>
        <div className="container mx-auto px-4 relative z-10">
          <h1 className="text-5xl md:text-7xl font-rammetto text-white">The Program</h1>
          <p className="text-xl md:text-2xl opacity-90 mt-4">Practical life skills. Two ways to learn.</p>
          <p className="max-w-2xl mx-auto mt-6 text-lg leading-relaxed">{nextCoursesAreOpen() ? 'Twelve courses are open now.' : coursesAreOpen() ? 'Our first six courses are open now.' : `Our first six courses open ${COURSE_LAUNCH_DAY}, and six more open ${NEXT_COURSES_DAY}.`} Every course is free and for any age. Learn at your own pace, with Sol, our AI mentor, there when you get stuck.</p>
          <p className="mt-6 text-lg font-bold">Create your free account now.</p>
          <Link to={ENROLL_PATH} className="mt-4 inline-flex items-center justify-center gap-2 rounded-full bg-white px-8 py-4 text-[var(--primary-orange)] shadow-lg transition-transform hover:scale-105 active:scale-95 font-sans font-bold text-button">
            Enroll Now
            <RedirectArrow />
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12" aria-labelledby="sample-week-heading">
        <div className="flex flex-col gap-6 rounded-[2rem] border-2 border-orange-100 bg-white p-7 md:flex-row md:items-center md:justify-between md:p-10">
          <div className="max-w-2xl"><p className="text-sm font-bold text-[var(--text-light)]">A complete sample week · No account needed</p><h2 id="sample-week-heading" className="mt-2 text-2xl md:text-3xl">Experience Learning on Ignite.</h2><p className="mt-3 text-[var(--text-light)]">Explore Week {sampleWeek.weekNumber} of {sampleWeek.course.title}. {sampleWeek.summary} {sampleWeek.workload}, at your pace.</p></div>
          <Link to={sampleWeek.path} className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] shadow-button-depth px-7 py-4 text-white transition-colors hover:bg-[var(--primary-orange-dark)] font-sans font-bold text-button">Explore a Sample Week<RedirectArrow /></Link>
        </div>
      </section>

      <div className="relative isolate overflow-hidden">
        <img src="/backgrounds/Program.webp" alt="" className="absolute inset-0 h-full w-full object-cover object-center" loading="lazy" />
        <div className="absolute inset-0 bg-black/35" />
        <section className="px-4 pt-20 pb-8 md:pt-24 md:pb-12 relative z-10" aria-labelledby="formats-heading">
          <div className="max-w-7xl mx-auto">
            <div className="mx-auto mb-12 max-w-4xl rounded-3xl bg-white/90 p-6 text-center shadow-xl backdrop-blur-sm md:p-8">
              <h2 id="formats-heading" className="text-balance text-3xl/[1.4] md:text-5xl/[1.4] font-rammetto text-[var(--primary-orange)]">Two Ways to Learn</h2>
              <p className="text-[var(--text-light)] text-lg mt-6 max-w-3xl mx-auto leading-relaxed">{programCopy.direction}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {Object.entries(courseFormats).map(([key, item]) => (
                <article key={key} className="bg-white rounded-[2rem] overflow-hidden shadow-md">
                  <div className="bg-[var(--primary-orange)] px-8 py-5">
                    <p className="text-sm font-bold text-white">{key === 'live' && 'Planned · '}{item.technicalLabel}</p>
                    <h3 className="text-2xl font-bold text-white mt-1">{item.label} · {item.duration}</h3>
                  </div>
                  <div className="p-8">
                    <img src={item.icon} alt="" className="h-16 w-16 object-contain mb-5" loading="lazy" />
                    <p className="text-lg text-[var(--text-charcoal)] font-bold leading-relaxed mb-4">{item.commitment}</p>
                    <p className="text-[var(--text-light)] leading-relaxed">{item.description}</p>
                  </div>
                </article>
              ))}
            </div>
            <p className="mt-8 text-center text-white/90 leading-relaxed max-w-3xl mx-auto">{programCopy.availability}</p>
          </div>
        </section>

        <section className="pt-8 pb-24 md:pt-12 md:pb-32 relative z-10" aria-labelledby="learning-heading">
          <div className="max-w-7xl mx-auto px-4 relative z-10">
            <h2 id="learning-heading" className="text-3xl md:text-5xl font-rammetto text-center text-white mb-12 drop-shadow-[0_3px_10px_rgba(0,0,0,0.35)]">Learn by Doing</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { icon: '/mascots/Research.webp', title: 'Learn & Practice', desc: 'The independent plans pair weekly lessons with practice and quizzes. Live plans include guided activities and discussion.' },
                { icon: '/mascots/Mentors.webp', title: 'Feedback & Revision', desc: 'Both formats include feedback so students can improve their applied work. Support details will vary by course.' },
                { icon: '/mascots/Project.webp', title: 'A Final Project', desc: 'Both formats build toward a final project that shows how students can use what they learn.' },
              ].map((item) => (
                <div key={item.title} className="bg-[rgba(26,26,46,0.82)] backdrop-blur-md rounded-[2rem] p-8 text-center shadow-lg border border-white/30">
                  <img src={item.icon} alt="" className="h-14 w-14 mx-auto object-contain mb-5" loading="lazy" />
                  <h3 className="text-2xl font-bold text-white mb-3">{item.title}</h3>
                  <p className="text-white/90 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <section id="course-catalog" className="px-4 py-20 md:py-24 scroll-mt-48" aria-labelledby="catalog-heading">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-10">
            <h2 id="catalog-heading" className="text-3xl md:text-5xl font-rammetto text-[var(--primary-orange)]">Our Courses</h2>
            <p className="text-[var(--text-light)] text-lg mt-6 max-w-2xl mx-auto">{nextCoursesAreOpen() ? 'Twelve courses are open now, and the rest are in development.' : `Six courses ${coursesAreOpen() ? 'are open now' : `open ${COURSE_LAUNCH_DAY}`}. Six more open ${NEXT_COURSES_DAY}, and the rest are in development.`}</p>
          </div>
          <div role="group" aria-label="Filter courses by track" className="flex flex-wrap justify-center gap-3 mb-4">
            {[{ id: 'all', label: 'All Tracks' }, ...courseFields].map((group) => (
              <button key={group.id} type="button" aria-pressed={field === group.id} aria-controls="development-courses" onClick={() => setField(group.id as CourseField | 'all')} className={`min-h-12 px-5 py-3 rounded-full font-bold border-2 transition-colors ${field === group.id ? 'bg-orange-100 border-[var(--primary-orange)] text-[var(--text-charcoal)]' : 'bg-white border-orange-200 text-[var(--text-charcoal)] hover:bg-orange-50'}`}>
                {group.label} ({group.id === 'all' ? coursesForFormat.length : coursesForFormat.filter((course) => course.field === group.id).length})
              </button>
            ))}
          </div>
          <div role="group" aria-label="Filter courses by format" className="flex flex-wrap justify-center gap-3 mb-6">
            {filters.map((filter) => (
              <button key={filter.value} type="button" aria-pressed={format === filter.value} aria-controls="development-courses" onClick={() => setFormat(filter.value)} className={`min-h-12 px-6 py-3 rounded-full font-bold border-2 transition-colors ${format === filter.value ? 'bg-[var(--text-charcoal)] border-[var(--text-charcoal)] text-white' : 'bg-white border-orange-200 text-[var(--text-charcoal)] hover:bg-orange-50'}`}>
                {filter.label} ({formatCounts[filter.value]})
              </button>
            ))}
          </div>
          <p role="status" aria-live="polite" aria-atomic="true" className="text-center text-[var(--text-light)] mb-8">
            Showing {visibleCourses.length} {format === 'all' ? '' : `${courseFormats[format].label.toLowerCase()} `}{visibleCourses.length === 1 ? 'course' : 'courses'}.
          </p>
          <div id="development-courses" className="space-y-12">
            {visibleGroups.map((group) => (
                <section key={group.id} aria-labelledby={`field-${group.id}`}>
                  <div className="flex items-center gap-3 sm:gap-4 mb-6 text-[var(--primary-orange)]">
                    <h3 id={`field-${group.id}`} className="text-xl sm:text-2xl font-bold">{group.label}</h3>
                    <span className="ml-auto shrink-0 text-sm font-bold text-[var(--text-light)]">{group.courses.length} {group.courses.length === 1 ? 'course' : 'courses'}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
                    {group.courses.map((course) => <CourseCard key={course.title} course={course} />)}
                  </div>
                </section>
            ))}
            {visibleCourses.length === 0 && (
              <div className="rounded-3xl border-2 border-orange-100 bg-white p-8 text-center">
                <p className="text-[var(--text-light)]">No courses match these filters.</p>
                <button type="button" onClick={() => { setField('all'); setFormat('all'); }} className="mt-4 min-h-12 rounded-full bg-[var(--primary-orange)] shadow-button-depth px-6 py-3 font-bold text-white">Show all courses</button>
              </div>
            )}
          </div>
        </div>
      </section>

      <ProgramNextSteps />
    </div>
  );
};

export default Program;
