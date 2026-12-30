import BlurFade from '../ui/blur-fade';

const steps = [
  { art: '/mascots/Curious.webp', when: 'Now, while they are young', title: 'There Is Time to Practice', text: 'Running out of allowance is a small mistake. So is forgetting one assignment. Kids can try, get it wrong and try again.' },
  { art: '/mascots/Grades.webp', when: 'In high school', title: 'Everything Lands at Once', text: 'Hard classes, tests, clubs and applications all arrive together. Good grades can hide that a student is struggling.' },
  { art: '/mascots/Productivity.webp', when: 'If they wait until then', title: 'There Is No Time Left to Learn', text: 'Planning, resting and asking for help would fix a lot. But a worn out student has no energy left to learn how.' },
];

/** Why life skills are worth learning young, told in the order it happens. The reasons come from Austin's LinkedIn post. */
export default function StartEarly() {
  return (
    <section className="relative isolate flex flex-col justify-center px-4 py-12 text-center text-white [text-shadow:0_2px_8px_rgb(0_0_0/0.6)] lg:aspect-[2752/1536] lg:px-[4vw] lg:py-6" aria-labelledby="start-early-heading">
      {/* On wide screens the section has the picture's own shape, so the whole picture shows, and the timeline scales with it. */}
      <img src="/backgrounds/Learn%20Young.webp" alt="" width={1920} height={1072} loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-black/50" />
      <h2 id="start-early-heading" className="text-balance font-rammetto text-3xl/[1.3] text-white md:text-4xl/[1.3] lg:text-[3.4vw]/[1.3]">Why Build These Skills Younger?</h2>
      <p className="mt-3 text-balance text-xl/normal font-semibold lg:mt-[0.5vw] lg:text-[max(1.25rem,1.6vw)]/[1.4]">Because the best time to learn a life skill is before you need it.</p>
      <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-4 lg:mt-[2vw] lg:gap-[2vw]">
        {steps.map((step, i) => (
          <li key={step.title}><BlurFade delay={i * 0.12}>
            <img src={step.art} alt="" loading="lazy" className="mx-auto h-36 w-36 object-contain drop-shadow-[0_6px_10px_rgb(0_0_0/0.5)] -translate-y-2 lg:h-[15vw] lg:w-[15vw] lg:-translate-y-[1vw]" />
            <div className="relative mt-3 lg:mt-[0.8vw]">
              {i < steps.length - 1 && <span aria-hidden="true" className="absolute left-1/2 top-1/2 hidden h-1 w-[calc(100%+1rem)] -translate-y-1/2 bg-[#FFE6CC] md:block lg:w-[calc(100%+2vw)]" />}
              <p className="relative mx-auto w-fit whitespace-nowrap [html:not([lang=en])_&]:whitespace-normal rounded-full bg-[#FFE6CC] px-5 py-2 text-lg font-bold text-[var(--text-charcoal)] [text-shadow:none] md:px-3 md:text-base lg:px-[1.5vw] lg:py-[0.5vw] lg:text-[max(1.125rem,1.45vw)]/[1.4]">{step.when}</p>
            </div>
            <h3 className="mt-3 text-balance text-2xl text-white lg:mt-[0.9vw] lg:text-[max(1.375rem,1.8vw)]/[1.3]">{step.title}</h3>
            <p className="mx-auto mt-1 max-w-sm text-balance text-lg/normal font-semibold lg:max-w-none lg:text-[max(1.125rem,1.35vw)]/[1.45]">{step.text}</p>
          </BlurFade></li>
        ))}
      </ol>
      <p className="mt-8 text-balance text-xl/normal font-semibold lg:mt-[2vw] lg:text-[max(1.25rem,1.6vw)]/[1.4]">Already in high school or older? Start today. Every course is for any age.</p>
    </section>
  );
}
