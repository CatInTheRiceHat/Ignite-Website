import { Link } from 'react-router-dom';
import { MessagesSquare, ShoppingBag, Trophy, Zap, type LucideIcon } from 'lucide-react';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import SuggestCourse from '../components/courses/SuggestCourse';
import SummerResults from '../components/program/SummerResults';
import { wasSignedIn } from '../components/secondlife/api';
import EmberIcon from '../components/secondlife/EmberIcon';
import { sampleWeek } from '../config/courseDemo';
import { COURSE_LAUNCH_DAY, coursesAreOpen, LIVE_COURSES_SEASON, NEXT_COURSES_DAY, nextCoursesAreOpen } from '../config/launch';
import { coursePath } from '../data/courseDetails';
import { courseFormats, developmentCourses, launchCourses, liveCourses, nextCourses, SUGGESTIONS_OPEN, type DevelopmentCourse } from '../data/program';
import { LEARNING_HUB_SIGNUP_URL, LEARNING_HUB_URL, SECOND_LIFE_PATH } from '../lib/links';
import { RATINGS, type Level } from '../secondlife/shared/ratings';

const headingStyles = 'text-balance font-rammetto text-3xl/[1.35] md:text-5xl/[1.35]';

const CreateAccount = () => (
  <a href={LEARNING_HUB_SIGNUP_URL} className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 font-sans text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">
    Create Free Account
    <RedirectArrow />
  </a>
);

const laterCourses = developmentCourses.filter((course) => !course.launch && !course.opensNext && course.format !== 'live');

/** The courses after the first six, under the day they open. Courses with no date yet are short rows, so the page stays quick to read. */
const MoreCourses = ({ id, title, courses, compact }: { id: string; title: string; courses: DevelopmentCourse[]; compact?: boolean }) => (
  <section className="mt-16" aria-labelledby={id}>
    <h3 id={id} className="text-balance text-center font-display text-2xl font-bold md:text-3xl">{title}</h3>
    <ul className={`mt-8 grid gap-4 ${compact ? 'sm:grid-cols-2 lg:grid-cols-3' : 'grid-cols-2 md:gap-6 lg:grid-cols-3'}`}>
      {courses.map((course) => (
        <li key={course.title} className={`relative flex overflow-hidden rounded-3xl border-2 border-orange-100 bg-white transition hover:-translate-y-1 hover:shadow-lg ${compact ? 'items-center' : 'flex-col'}`}>
          <img src={course.headerImage} alt="" width={2752} height={1536} loading="lazy" className={compact ? 'h-full min-h-20 w-28 flex-none object-cover' : 'aspect-[43/24] h-auto w-full object-cover'} />
          <div className={compact ? 'px-4 py-3' : 'flex flex-1 flex-col items-center justify-center p-3 text-center sm:p-5'}>
            <h4 className="font-display text-base font-bold leading-snug sm:text-lg"><Link to={coursePath(course)} className="after:absolute after:inset-0 hover:underline">{course.title}</Link></h4>
          </div>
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
  { title: 'What Does It Cost?', text: 'Nothing. There is no trial, no card and nothing to cancel.' },
  { title: 'How Do You Keep Students Safe?', text: 'Every student agrees to our safety rules before joining. Sol checks course forum posts before other students see them, and students are told never to share private details like a phone number or address.' },
  { title: 'What Do You Ask For, and Why?', text: 'Name, email, location, school and grade, plus a parent or guardian’s name and email for students under 18. We use it to run the courses, keep students safe and reach you when needed. Our annual impact report uses totals only.' },
  { title: 'Who Runs Ignite?', text: 'Ignite was started by three high school students and is built by a student team. Ignite Education is a 501(c)(3) public charity and a California nonprofit public benefit corporation.' },
];

const extras: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Zap, title: 'Compete by Learning', text: 'What you finish earns Embers and helps your team win the monthly Campfire Cup.' },
  { icon: ShoppingBag, title: 'Save Up for Merch', text: 'Pins, stickers and a tiny plush Sol are coming soon. Save your Embers to trade for them.' },
  { icon: Trophy, title: 'Take on a Match', text: 'Make something for a challenge and send it in. The top three join the Hall of Flame.' },
  { icon: MessagesSquare, title: 'Sit by the Campfire', text: 'Talk, ask questions and find teammates in our moderated forums, one for high school students and one for college students and adults.' },
];

const questions = [
  { question: 'Who Are the Courses For?', answer: 'Anyone. Every course is for any age, and you do not need any experience.' },
  { question: 'Can I Take More Than One Course?', answer: 'Yes. Take as many as you like, one after another or at the same time. The same free account works for all of them, including the ones that open later.' },
  { question: 'I Filled Out the Pre-Enrollment Form. Do I Need to Do Anything?', answer: 'Yes. Please create your free account to start. The form saved your interest but did not make an account.' },
  { question: 'What If I Have Another Question?', answer: 'Write to contact@ignitefindyourfire.org and our team will answer.' },
];

const Enroll = () => {
  const open = coursesAreOpen();
  const signedIn = wasSignedIn();
  const nextOpen = nextCoursesAreOpen();
  const ways = [
    { ...courseFormats.independent, status: open ? 'Open Now' : `Opens ${COURSE_LAUNCH_DAY}` },
    { ...courseFormats.live, status: LIVE_COURSES_SEASON },
  ];
  const steps = [
    { title: 'Create a Free Account', text: 'Read the safety agreements and fill in one short form.' },
    { title: 'Choose Your Courses', text: 'Pick one, or take a few at the same time. You can add more whenever you like.' },
    { title: 'Start with Week 1', text: 'Lessons, games and quizzes lead up to a final project that is yours to keep.' },
  ];

  return (
    <div className="bg-[var(--bg-cream)]">
      {/* The picture reaches the bottom of the screen: the screen's height less the menu bar (Layout.tsx's top padding). */}
      <section className="relative isolate flex min-h-[calc(100svh-var(--header))] flex-col justify-center overflow-hidden px-4 py-20 text-center md:py-28" aria-labelledby="enroll-heading">
        <img src="/backgrounds/Hero.webp?v=4ec25f88" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" fetchPriority="high" />
        <div className="absolute inset-0 -z-10 bg-[rgb(26_26_46/0.45)]" />
        <div className="mx-auto w-full max-w-4xl text-white">
          <h1 id="enroll-heading" className="text-balance font-rammetto text-4xl/[1.3] text-white md:text-6xl/[1.3]">Free Online Courses in the Skills You Use Every Day</h1>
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

      <section className="px-4 py-20 md:py-24" aria-labelledby="enroll-ways-heading">
        <div className="mx-auto max-w-6xl">
          <h2 id="enroll-ways-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>Two Ways to Learn</h2>
          <ul className="mt-10 grid gap-6 md:grid-cols-2 md:gap-8">
            {ways.map((way) => (
              <li key={way.label} className="overflow-hidden rounded-[2rem] bg-white">
                <div className="bg-[var(--primary-orange)] px-6 py-5 sm:px-8">
                  <p className="text-lg font-bold text-white">{way.status} · {way.technicalLabel}</p>
                  <h3 className="mt-1 text-2xl text-white">{way.label} · {way.duration}</h3>
                </div>
                <div className="flex items-start gap-5 p-6 sm:p-8">
                  <img src={way.icon} alt="" loading="lazy" className="hidden h-20 w-20 flex-none object-contain sm:block" />
                  <div>
                    <p className="text-lg font-bold leading-relaxed">{way.commitment}</p>
                    <p className="mt-3 text-lg leading-relaxed text-[var(--text-light)]">{way.description}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-10 max-w-3xl text-balance text-center text-xl font-bold leading-relaxed">Both ways, you practice, get feedback and finish with a project that is yours to keep.</p>
        </div>
      </section>

      {/* On a wide screen the words sit between the window and the armchair, so they never cover a Sol in the picture. */}
      <section className="relative isolate overflow-hidden bg-[var(--text-charcoal)] px-4 py-16 text-center text-white sm:pb-64 xl:py-20" aria-labelledby="enroll-sample-heading">
        <img src="/backgrounds/Quiz.webp?v=2c32e489" alt="" width={1920} height={1072} loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover object-[60%_100%] xl:object-[50%_75%]" />
        <div className="absolute inset-0 -z-10 bg-[rgb(26_26_46/0.55)]" />
        <div className="mx-auto max-w-2xl xl:ml-[27vw] xl:mr-0 xl:w-[35vw] xl:max-w-none">
          <h2 id="enroll-sample-heading" className="font-rammetto text-3xl/[1.35] text-white md:text-4xl/[1.35]">Try a Sample Week</h2>
          <p className="mt-3 text-balance text-lg font-semibold leading-relaxed">Open Week {sampleWeek.weekNumber} of {sampleWeek.course.title}. {sampleWeek.summary}</p>
          <p className="mt-3 text-balance text-lg font-bold">No account needed. {sampleWeek.workload}, at your own pace.</p>
          <Link to={sampleWeek.path} className="mt-7 inline-flex min-h-14 items-center justify-center rounded-full bg-[var(--primary-orange)] px-8 py-4 font-sans text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Start the Sample Week</Link>
        </div>
      </section>

      {/* Old links to the course list, such as /program#course-catalog and /courses, land here. */}
      <section id="course-catalog" className="scroll-mt-[calc(var(--header)-1rem)] px-4 py-16 md:py-20" aria-labelledby="enroll-courses-heading">
        <div className="mx-auto max-w-7xl">
          <h2 id="enroll-courses-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>{nextOpen ? 'Start with One of These' : open ? 'Six Courses, Open Now' : `Six Courses, Opening ${COURSE_LAUNCH_DAY}`}</h2>
          <p className="mt-4 text-center text-xl font-bold">Each of these is six weeks long, free and for any age.</p>
          <ul className="mt-10 grid gap-4 sm:mt-12 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {launchCourses.map((course) => {
              const { title, headerImage, launch } = course;
              return <li key={title} className="relative transition hover:-translate-y-1 hover:shadow-lg flex overflow-hidden rounded-[2rem] border-2 sm:flex-col border-orange-100 bg-white">
                <img src={headerImage} alt="" width={2752} height={1536} loading="lazy" className="w-28 flex-none object-cover sm:aspect-[43/24] sm:h-auto sm:w-full" />
                <div className="flex flex-1 flex-col gap-2 p-4 sm:gap-3 sm:p-7">
                  <h3 className="text-xl leading-snug">{title}</h3>
                  <p className="leading-relaxed text-[var(--text-light)]">{launch!.summary}</p>
                  <Link to={coursePath(course)} aria-label={`Try a lesson from ${title}`} className="mt-auto pt-2 text-lg font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4 after:absolute after:inset-0">Try a Lesson</Link>
                </div>
              </li>;
            })}
          </ul>
          <MoreCourses id="enroll-next-heading" title={nextOpen ? 'Six More, Also Open Now' : `Six More Open ${NEXT_COURSES_DAY}`} courses={nextCourses} />
          <MoreCourses id="enroll-later-heading" title={nextOpen ? 'More Courses Coming Soon' : 'And More Coming Soon After That'} courses={laterCourses} compact />
          <MoreCourses id="enroll-live-heading" title={`Live Classes in ${LIVE_COURSES_SEASON}`} courses={liveCourses} />
          {SUGGESTIONS_OPEN && <p className="mt-12 text-center text-xl leading-relaxed">Don’t see what you want to learn? <Link to="#suggest" className="rounded font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">Suggest a course</Link></p>}
        </div>
      </section>

      <section className="relative isolate px-4 py-20 md:py-24" aria-labelledby="enroll-steps-heading">
        <img src="/backgrounds/How%20It%20Works.webp" alt="" width={1920} height={1434} loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover" />
        <div className="mx-auto max-w-6xl">
          <h2 id="enroll-steps-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>How It Works</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-[2rem] bg-white px-6 py-8 text-center">
                <span aria-hidden="true" className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--primary-orange)] font-rammetto text-2xl text-white">{index + 1}</span>
                <h3 className="mt-5 text-2xl">{step.title}</h3>
                <p className="mx-auto mt-3 max-w-xs text-lg leading-relaxed text-[var(--text-light)]">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-14 rounded-[2.5rem] bg-white p-6 sm:p-10">
            <h3 className="text-center text-2xl sm:text-3xl"><span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--primary-orange)] font-rammetto text-2xl font-normal text-white mx-auto" aria-hidden="true">4</span>Then Keep Your Fire Going</h3>
            <ul className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2">
              {extras.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-4">
                  <span aria-hidden="true" className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl bg-[var(--primary-orange)] text-white"><Icon className="h-7 w-7" /></span>
                  <div><h4 className="font-display text-xl font-bold">{title}</h4><p className="mt-1 text-lg leading-relaxed">{text}</p></div>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-12 text-center"><CreateAccount /></div>
        </div>
      </section>

      <section className="bg-[var(--text-charcoal)] px-4 py-20 text-white md:py-24" aria-labelledby="enroll-sol-heading">
        <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-[2fr_3fr]">
          <img src="/mascots/Laptop.webp" alt="Sol, a small orange flame, using a laptop" loading="lazy" width={740} height={843} className="mx-auto h-auto w-72 md:w-full" />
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

      {/* The picture is the game's own camp at night. The words keep to its sky, over Sol and the fire. */}
      <section className="relative isolate overflow-hidden bg-[var(--text-charcoal)] px-4 pb-72 pt-16 text-center text-white sm:pb-80 lg:min-h-[52vw]" aria-labelledby="enroll-second-life-heading">
        <picture>
          <source media="(max-width: 639px)" srcSet="/backgrounds/Second%20Life%20Phone.webp" />
          <source media="(max-width: 1023px)" srcSet="/backgrounds/Second%20Life%20Tablet.webp" />
          <img src="/backgrounds/Second%20Life.webp" alt="" width={2000} height={1200} loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover object-bottom" />
        </picture>
        <div className="absolute inset-0 -z-10 bg-[rgb(26_26_46/0.35)]" />
        <div className="mx-auto max-w-3xl">
          <h2 id="enroll-second-life-heading" translate="no" className={`${headingStyles} text-white`}>Second Life</h2>
          <p className="mt-3 text-balance font-display text-xl font-bold md:text-2xl">Give everyday objects a second life.</p>
          <p className="mx-auto mt-4 max-w-2xl text-balance text-lg font-semibold leading-relaxed">A new game every day: five everyday objects, 30 seconds each. Think of the most creative new use that would really work, and the campfire shows what it is worth.</p>
          <ul translate="no" className="mt-7 flex justify-center sm:gap-x-6">
            {RATINGS.map(({ id, name, points }, index) => (
              <li key={id} className="flex w-16 flex-col items-center font-bold sm:w-20">
                <EmberIcon level={index + 1 as Level} />
                <span className="mt-2">{name}</span>
                <span>+{points}</span>
              </li>
            ))}
          </ul>
          <Link to={SECOND_LIFE_PATH} className="mt-8 inline-flex min-h-14 items-center justify-center rounded-full bg-[var(--primary-orange)] px-8 py-4 font-sans text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">{signedIn ? 'Play Today’s Game' : 'Play One Round'}</Link>
          {!signedIn && <p className="mt-4 text-balance text-lg font-bold">Sign in to play all five.</p>}
        </div>
      </section>

      <section className="px-4 py-20 md:py-24" aria-labelledby="enroll-parents-heading">
        <div className="mx-auto max-w-6xl">
          <h2 id="enroll-parents-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>For Parents</h2>
          <p className="mx-auto mt-4 max-w-3xl text-balance text-center text-xl font-bold leading-relaxed">The best time to learn a life skill is before you need it.</p>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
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
          <h2 id="enroll-questions-heading" className={`${headingStyles} text-center text-[var(--primary-orange)]`}>Quick Questions</h2>
          <dl className="mt-10 divide-y-2 divide-orange-100">
            {questions.map((item) => (
              <div key={item.question} className="py-7">
                <dt className="font-display text-xl font-bold">{item.question}</dt>
                <dd className="mt-3 text-lg leading-relaxed text-[var(--text-light)]">{item.answer}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-center text-lg"><Link to="/faq" className="rounded font-bold underline decoration-[var(--primary-orange)] decoration-2 underline-offset-4">Read all our answers</Link></p>
        </div>
      </section>

      {SUGGESTIONS_OPEN && <SuggestCourse />}

      <section className="bg-[var(--text-charcoal)] px-4 py-20 text-center text-white" aria-labelledby="enroll-start-heading">
        <h2 id="enroll-start-heading" className={`${headingStyles} text-white`}>Your First Lesson Is Waiting</h2>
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