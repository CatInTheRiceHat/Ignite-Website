import BlurFade from '../components/ui/blur-fade';
import Founders from '../components/program/Founders';
import { whyFacts } from '../data/why';
import StartEarly from '../components/program/StartEarly';
import AboutVideo from '../components/program/AboutVideo';

const About = () => {
  return (
    <div className="bg-[var(--bg-cream)]">
      {/* Page Header */}
      <section className="relative text-center lg:aspect-[2064/512] lg:text-white">
        <div className="px-4 py-12 lg:absolute lg:left-[57%] lg:top-1/2 lg:z-10 lg:-translate-x-1/2 lg:-translate-y-1/2 lg:p-0 lg:[text-shadow:0_2px_8px_rgb(0_0_0/0.6)]">
          <h1 className="font-rammetto text-5xl text-[var(--primary-orange)] lg:text-[3.2vw] lg:text-white">About Ignite</h1>
          <p className="mt-4 text-xl font-semibold md:text-2xl lg:mt-[0.8vw] lg:text-[1.6vw]">Why we started and what we do.</p>
        </div>
        <img
          src="/backgrounds/AboutH.webp?v=135384b7"
          alt=""
          className="h-60 w-full object-cover object-[40%_50%] sm:h-72 lg:absolute lg:inset-0 lg:h-full"
          width={2064}
          height={512}
          fetchPriority="high"
        />
        <div className="absolute inset-0 hidden bg-black/25 lg:block" />
      </section>

      {/* Our Story */}
      <section className="py-24 relative overflow-hidden">
        <img
          src="/backgrounds/Story.webp"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
          loading="lazy"
        />
        <div className="max-w-7xl mx-auto px-4 relative z-10">
          <BlurFade className="max-w-4xl mx-auto">
            <div className="bg-white/85 backdrop-blur-sm rounded-3xl p-10 md:p-14 space-y-6 shadow-xl">
            <h2 className="text-4xl font-rammetto text-[var(--primary-orange)]">Our Story</h2>
            <p className="text-2xl font-semibold text-[var(--text-charcoal)]">
              "What do you want to be when you grow up?"
            </p>
            <div className="space-y-5 text-[var(--text-charcoal)] text-xl leading-relaxed">
              <p>
                Most of us hear that question from the age of five. But AI is changing work so quickly that some
                of the jobs we were told to aim for may look completely different by the time we get there.
              </p>
              <p>
                So we think there is a better question. Whatever the world looks like, can you think for yourself,
                talk to people, look after your time and money, make a good decision and learn something new?
                Those skills will still matter, and most schools do not have time to teach them.
              </p>
              <p>
                We know how stressful it is to learn them late, by trial and error. So we started Ignite, where
                students try them on real projects and help each other along the way.
              </p>
              <p>And it is free, because where you live or what your family earns should not decide whether you get the chance.</p>
              <p className="text-xl font-bold text-[var(--text-charcoal)]">
                You do not have to know what you want to be. Start by finding out what you can do.
              </p>
            </div>
            </div>
          </BlurFade>
        </div>
      </section>

      {/* Why It Matters */}
      <section className="px-4 py-20 md:py-24" aria-labelledby="why-matters-heading">
        <div className="mx-auto max-w-5xl">
          <h2 id="why-matters-heading" className="mb-12 text-center text-4xl md:text-5xl font-rammetto text-[var(--primary-orange)]">Why This Matters</h2>
          <div className="grid gap-6">
            {whyFacts.map((fact, i) => (
              <BlurFade key={fact.id} delay={i * 0.08}>
                <div className="flex flex-col gap-2 rounded-2xl bg-white p-6 shadow-sm transition-transform hover:translate-x-2 sm:flex-row sm:items-center sm:gap-6">
                  <p className="font-rammetto text-3xl text-[var(--primary-orange)] sm:w-60 sm:flex-none sm:text-center">{fact.figure}</p>
                  <div>
                    <p className="text-lg font-semibold text-[var(--text-charcoal)]">{fact.text}</p>
                    <a href={fact.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-base text-[var(--text-light)] underline underline-offset-4">{fact.source}</a>
                  </div>
                </div>
              </BlurFade>
            ))}
          </div>
        </div>
      </section>

      <StartEarly />

      <Founders />

      <AboutVideo />

    </div>
  );
};

export default About;