import BlurFade from '../ui/blur-fade';

const reasons = [
  { art: '/mascots/Curious.webp', title: 'There is room to try', text: 'Younger students still have time to experiment, make mistakes and build habits that last.' },
  { art: '/mascots/Grades.webp', title: 'Good grades can hide it', text: 'A student who is great at cramming can look fine for years, right up until it stops working.' },
  { art: '/mascots/Productivity.webp', title: 'Waiting makes it harder', text: 'The more worn out you are, the less time and energy you have to build the habits that would have helped.' },
];

/** The case for learning life skills early, for parents. The quote and the reasons come from Austin's LinkedIn post. */
export default function StartEarly() {
  return (
    <section className="bg-white px-4 py-20 md:py-24" aria-labelledby="start-early-heading">
      <div className="mx-auto max-w-6xl">
        <h2 id="start-early-heading" className="text-balance text-center font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">Why start now?</h2>
        <figure className="mx-auto mt-10 max-w-4xl text-center">
          <blockquote className="text-balance font-display text-2xl font-bold leading-relaxed md:text-3xl/relaxed">“We would never expect an injured athlete to recover by putting them through an increasingly demanding training schedule. Yet in education, we often expect exhausted students to do exactly that.”</blockquote>
          <figcaption className="mt-4 text-lg text-[var(--text-light)]">Austin Zhao, Cofounder and CEO</figcaption>
        </figure>
        <ul className="mt-14 grid gap-10 md:grid-cols-3">
          {reasons.map((reason, i) => (
            <li key={reason.title}><BlurFade delay={i * 0.1} className="text-center">
              <img src={reason.art} alt="" loading="lazy" className="mx-auto h-36 w-36 object-contain" />
              <h3 className="mt-4 text-2xl">{reason.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-lg leading-relaxed text-[var(--text-light)]">{reason.text}</p>
            </BlurFade></li>
          ))}
        </ul>
        <p className="mx-auto mt-12 max-w-3xl text-center text-xl font-semibold leading-relaxed">It is never too late, and our courses are for any age. But a student who learns this early gets to use it for longer.</p>
      </div>
    </section>
  );
}
