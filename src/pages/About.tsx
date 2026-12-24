import BlurFade from '../components/ui/blur-fade';
import Founders from '../components/program/Founders';
import { whyFacts } from '../data/why';
import StartEarly from '../components/program/StartEarly';
import AboutVideo from '../components/program/AboutVideo';

const About = () => {
  return (
    <div className="bg-[var(--bg-cream)]">
      {/* Page Header */}
      <section className="bg-[var(--primary-orange)] py-20 text-white text-center shadow-lg relative overflow-hidden">
        <div className="absolute inset-y-0 right-0 w-full md:w-[46%] pointer-events-none opacity-20 sm:opacity-25 md:opacity-30">
          <img
            src="/mascots/Curious.webp"
            alt=""
            className="h-full w-full object-contain object-right-bottom"
            loading="lazy"
          />
        </div>
        <div className="container mx-auto px-4 relative z-10">
          <h1 className="text-5xl md:text-7xl font-rammetto text-white">About Ignite</h1>
          <p className="text-xl md:text-2xl opacity-90 mt-4">Why we started and what we do.</p>
        </div>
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
                We know what it is like to learn them late. We have seen how much stress comes from figuring out time,
                communication and everyday decisions by trial and error. We started Ignite so more
                students can learn them early, try them on real projects and help each other along the way.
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

      <AboutVideo />

      <Founders />

      <StartEarly />

      {/* Mission Section */}
      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-4xl md:text-5xl font-rammetto text-center text-[var(--primary-orange)] mb-16">Our Mission</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                title: 'Access',
                desc: "We keep Ignite free so more students can try these classes without worrying about cost."
              },
              {
                title: 'Connection',
                desc: "We build on student mentorship as we develop live and independent courses with practice and feedback."
              },
              {
                title: 'Practice',
                desc: "Our course plans focus on skills students can use in daily life, from managing time and money to communication and online safety."
              }
            ].map((item, i) => (
              <BlurFade key={i} delay={i * 0.1}>
                <div className="bg-white p-10 rounded-3xl border-2 border-orange-50 hover:border-[var(--primary-orange)] transition-colors shadow-sm group h-full">
                  <h3 className="text-2xl font-bold mb-4 text-[var(--text-charcoal)]">{item.title}</h3>
                  <p className="text-[var(--text-light)] text-lg leading-relaxed">{item.desc}</p>
                </div>
              </BlurFade>
            ))}
          </div>
        </div>
      </section>

      {/* Why It Matters */}
      <section className="relative grid overflow-hidden bg-[var(--bg-cream)]" aria-labelledby="why-matters-heading">
        <img
          src="/backgrounds/Matters.webp?v=426bc722"
          alt=""
          className="col-start-1 row-start-2 block h-auto w-full self-end xl:row-start-1"
          width={2752}
          height={1536}
          loading="lazy"
        />
        <div className="relative z-10 col-start-1 row-start-1 mx-auto w-full max-w-5xl self-center px-4 py-12 xl:py-8">
          <div className="bg-white/85 backdrop-blur-sm rounded-3xl p-10 md:p-14 shadow-xl">
            <div className="text-center mb-12">
              <h2 id="why-matters-heading" className="text-4xl md:text-5xl font-rammetto text-[var(--primary-orange)] mb-4">Why This Matters</h2>
              <p className="text-xl text-[var(--text-light)]">Students everywhere ask: "What am I good at? What could I become?"</p>
            </div>
            <div className="grid gap-6">
              {whyFacts.map((fact, i) => (
                <BlurFade key={fact.id} delay={i * 0.08}>
                  <div className="flex flex-col gap-2 rounded-2xl bg-white p-6 shadow-sm transition-transform hover:translate-x-2 sm:flex-row sm:items-center sm:gap-6">
                    <p className="font-rammetto text-3xl text-[var(--primary-orange)] sm:w-60 sm:flex-none">{fact.figure}</p>
                    <div>
                      <p className="text-lg font-semibold text-[var(--text-charcoal)]">{fact.text}</p>
                      <a href={fact.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-base text-[var(--text-light)] underline underline-offset-4">{fact.source}</a>
                    </div>
                  </div>
                </BlurFade>
              ))}
            </div>
          </div>
        </div>
      </section>

    </div>
  );
};

export default About;
