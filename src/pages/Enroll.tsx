import { Link } from 'react-router-dom';
import { MessagesSquare, ShoppingBag, Trophy, Zap, type LucideIcon } from 'lucide-react';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import SummerResults from '../components/program/SummerResults';
import StartEarly from '../components/program/StartEarly';
import { COURSE_LAUNCH_DAY, coursesAreOpen, NEXT_COURSES_DAY, nextCoursesAreOpen } from '../config/launch';
import { coursePath } from '../data/courseDetails';
import { developmentCourses, launchCourses, type DevelopmentCourse } from '../data/program';
import { LEARNING_HUB_SIGNUP_URL, LEARNING_HUB_URL } from '../lib/links';

const headingStyles = 'text-balance font-rammetto text-3xl/[1.35] md:text-5xl/[1.35]';

const CreateAccount = () => (
  <a href={LEARNING_HUB_SIGNUP_URL} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 font-sans text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">
    Create free account
    <RedirectArrow />
  </a>
);

const nextCourses = developmentCourses.filter((course) => course.opensNext);
const laterCourses = developmentCourses.filter((course) => !course.launch && !course.opensNext);

/** The courses after the first six, as smaller cards under the day they open. */
const MoreCourses = ({ id, title, courses, columns }: { id: string; title: string; courses: DevelopmentCourse[]; columns: string }) => (
  <section className="mt-16" aria-labelledby={id}>
    <h3 id={id} className="text-balance text-center font-display text-2xl font-bold md:text-3xl">{title}</h3>
    <ul className={`mt-8 grid grid-cols-2 gap-4 md:gap-6 ${columns}`}>
      {courses.map((course) => (
        <li key={course.title} className="relative flex flex-col overflow-hidden rounded-3xl border-2 border-orange-100 bg-white transition hover:-translate-y-1 hover:shadow-lg">
          <img src={course.headerImage} alt="" width={2752} height={1536} loading="lazy" className="aspect-[43/24] h-auto w-full object-cover" />
          <h4 className="flex flex-1 items-center justify-center p-3 text-center font-display text-base font-bold leading-snug sm:p-5 sm:text-lg"><Link to={coursePath(course)} className="after:absolute after:inset-0 hover:underline">{course.title}</Link></h4>
        </li>
      ))}
    </ul>
  </section>
);

const solPoints = [
  'Explains in English and 12 other languages',
  'Guides you to the answer and won’t hand over quiz answers',
  'Points you to a real person on our team when you need one',
];

const parentNotes = [
  { title: 'What does it cost?', text: 'Nothing. There is no trial, no card and nothing to cancel.' },
  { title: 'How do you keep students safe?', text: 'Every student agrees to our safety rules before joining. Sol checks course forum posts before other students see them, and students are told never to share private details like a phone number or address.' },
  { title: 'What do you ask for, and why?', text: 'Name, email, location, school and grade, plus a parent or guardian’s name and email for students under 18. We use it to run the courses, keep students safe and reach you when needed. Our annual impact report uses totals only.' },
  { title: 'Who runs Ignite?', text: 'Ignite was started by three high school students and is built by a student team. Ignite Education is a California nonprofit public benefit corporation.' },
];

const extras: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Zap, title: 'Compete by learning', text: 'What you finish earns Embers and helps your team win the monthly Campfire Cup.' },
  { icon: ShoppingBag, title: 'Save up for merch', text: 'Pins, stickers and a tiny plush Sol are coming soon. Save your Embers to trade for them.' },
  { icon: Trophy, title: 'Take on a Match', text: 'Make something for a challenge and send it in. The top three join the Hall of Flames.' },
  { icon: MessagesSquare, title: 'Sit by the Campfire', text: 'Talk, ask questions and find teammates in our moderated forums, one for high school students and one for college students and adults.' },
];

const questions = [
  { question: 'Who are the courses for?', answer: 'Anyone. Every course is for any age, and you do not need any experience.' },
  { question: 'Can I take more than one course?', answer: 'Yes. Take as many as you like, one after another or at the same time.' },
  { question: 'How much time does a course take?', answer: 'Each of the first six courses is six weeks, at about 4 to 5 hours a week. You can go faster or slower.' },
  { question: 'What opens after the first six?', answer: `Six more courses ${nextCoursesAreOpen() ? 'are open now' : `open ${NEXT_COURSES_DAY}`}: Resilience, AI Literacy, Python, Social Impact, Scientific Research and Scratch game development. The same free account works for all of them.` },
  { question: 'I filled out the pre-enrollment form. Do I need to do anything?', answer: 'Yes. Please create your free account to start. The form saved your interest but did not make an account.' },
  { question: 'What if I have another question?', answer: 'Write to contact@ignitefindyourfire.org and our team will answer.' },
];

const Enroll = () => {
  const open = coursesAreOpen();
  const nextOpen = nextCoursesAreOpen();
  const steps = [
    { title: 'Create a free account', text: 'Read the safety agreements and fill in one short form.' },
    { title: 'Choose your courses', text: 'Pick one, or take a few at the same time. You can add more whenever you like.' },
    { title: 'Start with Week 1', text: 'Lessons, games and quizzes lead up to a final project that is yours to keep.' },
  ];

  return (
    <div className="bg-[var(--bg-cream)]">
      <section className="relative isolate overflow-hidden px-4 py-20 text-center md:py-28" aria-labelledby="enroll-heading">
        <img src="/backgrounds/Hero.webp?v=4ec25f88" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" fetchPriority="high" />
        <div className="absolute inset-0 -z-10 bg-[rgb(26_26_46/0.45)]" />
        <div className="mx-auto max-w-4xl text-white">
          <h1 id="enroll-heading" className="text-balance font-rammetto text-4xl/[1.3] text-white md:text-6xl/[1.3]">Free online courses in the skills you use every day</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg font-semibold leading-relaxed md:text-2xl/relaxed">Manage your money. Set boundaries. Beat procrastination. Handle stress. Settle an argument. Spot a scam. All at your own pace.</p>
          <div className="mt-9 flex flex-col items-center gap-5">
            <CreateAccount />
            <p className="text-lg font-semibold">
              Already have an account? <a href={LEARNING_HUB_URL} className="rounded font-bold underline underline-offset-4">Log in</a>
            </p>
          </div>
          <p className="mt-8 text-lg font-bold">{nextOpen ? 'Twelve courses are open now.' : open ? `Six courses are open now. Six more open ${NEXT_COURSES_DAY}.` : `Six courses open ${COURSE_LAUNCH_DAY}, and six more open ${NEXT_COURSES_DAY}. Create your account now so you are ready.`}</p>
        </div>
      </section>

      <section className="px-4 py-20 md:py-24" aria-labelledby="enroll-courses-heading">
        <div className="mx-auto max-w-7xl">
          <h2 id="enroll-courses-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>{nextOpen ? 'Start with one of these' : open ? 'Six courses, open now' : `Six courses, opening ${COURSE_LAUNCH_DAY}`}</h2>
          <p className="mt-4 text-center text-xl font-bold">{nextOpen ? 'Each of these is' : 'Every course is'} six weeks long, free and for any age.</p>
          <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {launchCourses.map((course) => {
              const { title, headerImage, launch } = course;
              return <li key={title} className="relative transition hover:-translate-y-1 hover:shadow-lg flex flex-col overflow-hidden rounded-[2rem] border-2 border-orange-100 bg-white">
                <img src={headerImage} alt="" width={2752} height={1536} loading="lazy" className="aspect-[43/24] h-auto w-full object-cover" />
                <div className="flex flex-1 flex-col gap-3 p-6 sm:p-7">
                  <h3 className="text-xl leading-snug">{title}</h3>
                  <p className="leading-relaxed text-[var(--text-light)]">{launch!.summary}</p>
                  <Link to={coursePath(course)} aria-label={`Try a lesson from ${title}`} className="mt-auto pt-2 text-lg font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4 after:absolute after:inset-0">Try a lesson</Link>
                </div>
              </li>;
            })}
          </ul>
          <MoreCourses id="enroll-next-heading" title={nextOpen ? 'Six more, also open now' : `Six more open ${NEXT_COURSES_DAY}`} courses={nextCourses} columns="lg:grid-cols-3" />
          <MoreCourses id="enroll-later-heading" title={nextOpen ? 'More courses coming soon' : 'And more coming soon after that'} courses={laterCourses} columns="md:grid-cols-3" />
        </div>
      </section>

      <section className="bg-white px-4 py-20 md:py-24" aria-labelledby="enroll-steps-heading">
        <div className="mx-auto max-w-6xl">
          <h2 id="enroll-steps-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>How it works</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="text-center">
                <span aria-hidden="true" className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-orange-100 font-rammetto text-2xl text-[var(--text-charcoal)]">{index + 1}</span>
                <h3 className="mt-5 text-2xl">{step.title}</h3>
                <p className="mx-auto mt-3 max-w-xs text-lg leading-relaxed text-[var(--text-light)]">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-14 rounded-[2.5rem] bg-[#FFE6CC] p-6 sm:p-10">
            <h3 className="text-center text-2xl sm:text-3xl"><span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white font-rammetto text-2xl mx-auto" aria-hidden="true">4</span>Then keep your fire going</h3>
            <ul className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2">
              {extras.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-4">
                  <span aria-hidden="true" className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-[var(--primary-orange)] text-white"><Icon className="h-7 w-7" /></span>
                  <div><h4 className="font-display text-xl font-bold">{title}</h4><p className="mt-1 text-lg leading-relaxed">{text}</p></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-[var(--text-charcoal)] px-4 py-20 text-white md:py-24" aria-labelledby="enroll-sol-heading">
        <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-[2fr_3fr]">
          <img src="/mascots/Laptop.webp" alt="Sol, a small orange flame, using a laptop" loading="lazy" className="mx-auto h-56 w-56 object-contain md:h-80 md:w-80" />
          <div>
            <h2 id="enroll-sol-heading" className={`${headingStyles} text-white`}>Stuck? Ask Sol.</h2>
            <p className="mt-6 text-xl leading-relaxed">Sol is the AI mentor inside every Ignite course. Sol gives hints and examples, checks your drafts and explains any sentence more simply.</p>
            <ul className="mt-6 list-disc space-y-3 pl-6 text-lg leading-relaxed">
              {solPoints.map((point) => <li key={point}>{point}</li>)}
            </ul>
            <p className="mt-6 text-lg leading-relaxed text-white/80">Sol is in beta and can make mistakes. Tell us when something looks wrong and we will fix it.</p>
            <Link to="/sol" className="mt-6 inline-flex min-h-12 items-center rounded text-lg font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">Meet Sol and see our AI safety rules</Link>
          </div>
        </div>
      </section>

      <StartEarly />

      <section className="px-4 py-20 md:py-24" aria-labelledby="enroll-parents-heading">
        <div className="mx-auto max-w-6xl">
          <h2 id="enroll-parents-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>For parents</h2>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {parentNotes.map((note) => (
              <div key={note.title} className="rounded-[2rem] border-2 border-orange-100 bg-white p-7 md:p-9">
                <h3 className="text-2xl">{note.title}</h3>
                <p className="mt-3 text-lg leading-relaxed text-[var(--text-light)]">{note.text}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 flex flex-wrap justify-center gap-x-8 gap-y-3 text-lg">
            {[{ to: '/team', label: 'Meet the team' }, { to: '/privacy', label: 'Read our Privacy Policy' }].map((link) => (
              <Link key={link.to} to={link.to} className="rounded font-bold text-[var(--text-charcoal)] underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">{link.label}</Link>
            ))}
          </p>
        </div>
      </section>

      <SummerResults />

      <section className="px-4 py-20 md:py-24" aria-labelledby="enroll-questions-heading">
        <div className="mx-auto max-w-4xl">
          <h2 id="enroll-questions-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>Quick questions</h2>
          <dl className="mt-10 divide-y-2 divide-orange-100">
            {questions.map((item) => (
              <div key={item.question} className="py-7">
                <dt className="font-display text-xl font-bold">{item.question}</dt>
                <dd className="mt-3 text-lg leading-relaxed text-[var(--text-light)]">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-[var(--text-charcoal)] px-4 py-20 text-center text-white" aria-labelledby="enroll-start-heading">
        <h2 id="enroll-start-heading" className={`${headingStyles} text-white`}>Your first lesson is waiting</h2>
        <div className="mt-9 flex flex-col items-center gap-5">
          <CreateAccount />
          <p className="text-lg font-semibold">
            Already have an account? <a href={LEARNING_HUB_URL} className="rounded font-bold underline underline-offset-4">Log in</a>
          </p>
        </div>
      </section>
    </div>
  );
};

export default Enroll;
