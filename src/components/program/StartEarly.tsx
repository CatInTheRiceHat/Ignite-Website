import BlurFade from '../ui/blur-fade';

const steps = [
  { art: '/mascots/Curious.webp', when: 'Now, while they are young', title: 'There is time to practice', text: 'Running out of allowance is a small mistake. So is forgetting one assignment. Kids can try, get it wrong and try again.' },
  { art: '/mascots/Grades.webp', when: 'In high school', title: 'Everything lands at once', text: 'Hard classes, tests, clubs and applications all arrive together. Good grades can hide that a student is struggling.' },
  { art: '/mascots/Productivity.webp', when: 'If they wait until then', title: 'There is no time left to learn', text: 'Planning, resting and asking for help would fix a lot. But a worn out student has no energy left to learn how.' },
];

/** Why life skills are worth learning young, told in the order it happens. The quote and the reasons come from Austin's LinkedIn post. */
export default function StartEarly() {
  return (
    <section className="bg-white px-4 py-20 md:py-24" aria-labelledby="start-early-heading">
      <div className="mx-auto max-w-6xl">
        <h2 id="start-early-heading" className="text-balance text-center font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">Why build these skills younger?</h2>
        <p className="mx-auto mt-5 max-w-3xl text-balance text-center text-xl font-semibold leading-relaxed md:text-2xl/relaxed">Because the best time to learn a life skill is before you need it.</p>
        <ol className="relative mt-14 grid gap-12 md:grid-cols-3 md:gap-10">
          <li aria-hidden="true" role="presentation" className="absolute inset-x-[16.6%] top-[11.35rem] hidden h-1 rounded-full bg-[#FFE6CC] md:block" />
          {steps.map((step, i) => (
            <li key={step.title} className="relative"><BlurFade delay={i * 0.12} className="text-center">
              <img src={step.art} alt="" loading="lazy" className="mx-auto h-36 w-36 object-contain" />
              <p className="mx-auto mt-4 w-fit rounded-full bg-[#FFE6CC] px-5 py-2 text-lg font-bold">{step.when}</p>
              <h3 className="mt-5 text-balance text-2xl">{step.title}</h3>
              <p className="mx-auto mt-2 max-w-sm text-lg leading-relaxed text-[var(--text-light)]">{step.text}</p>
            </BlurFade></li>
          ))}
        </ol>
        <p className="mx-auto mt-14 max-w-3xl text-balance text-center text-xl font-semibold leading-relaxed md:text-2xl/relaxed">Start young, and the habits are already there when life gets busy. Already in high school or older? Start today. Every course is for any age.</p>
        <figure className="mx-auto mt-10 max-w-3xl text-center text-lg leading-relaxed text-[var(--text-light)]">
          <blockquote>“We would never expect an injured athlete to recover by putting them through an increasingly demanding training schedule. Yet in education, we often expect exhausted students to do exactly that.”</blockquote>
          <figcaption className="mt-2 font-bold">Austin Zhao, Cofounder and CEO</figcaption>
        </figure>
      </div>
    </section>
  );
}
