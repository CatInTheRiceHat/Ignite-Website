import { RedirectArrow } from '../components/ui/redirect-arrow';
import { Link } from 'react-router-dom';
import { INTERN_FORM_URL, LINKEDIN_URL } from '../lib/links';
import FadingCarousel from '../components/ui/fading-carousel';
import { internRoles } from '../data/internRoles';

const Hiring = () => {
  return (
    <div className="bg-[var(--bg-cream)]">
      {/* Page Header */}
      <section className="relative text-center lg:aspect-[2064/512] lg:text-white">
        <div className="px-4 py-12 lg:absolute lg:left-[39%] lg:top-1/2 lg:z-10 lg:w-[22%] lg:-translate-y-1/2 lg:p-0 lg:[text-shadow:0_2px_8px_rgb(0_0_0/0.6)]">
          <h1 className="font-rammetto text-5xl text-[var(--primary-orange)] lg:text-[4.5vw]/[1.2] lg:text-white">Hiring</h1>
          <p className="mt-4 text-balance text-xl font-semibold md:text-2xl lg:mt-[0.4vw] lg:text-wrap lg:text-[1.6vw]/[1.4]">
            We are getting ready to look for subject specialists.
          </p>
        </div>
        <img
          src="/backgrounds/HiringH.webp"
          alt=""
          className="h-60 w-full object-cover object-right sm:h-72 lg:absolute lg:inset-0 lg:h-full"
          width={2064}
          height={512}
          fetchPriority="high"
        />
        <div className="absolute inset-0 hidden bg-black/50 lg:block" />
      </section>

      <section className="px-4 py-16 text-center md:py-20" aria-labelledby="specialists-heading">
        <h2 id="specialists-heading" className="text-balance font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-5xl/[1.35]">Do You Know One Subject Really Well?</h2>
        <p className="mx-auto mt-5 max-w-2xl text-xl leading-relaxed text-[var(--text-light)]">Next, we want to work with subject specialists who can check our courses closely and make them even better. The details are not ready yet. We will share them here and on LinkedIn.</p>
        <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-8 py-4 font-sans text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Follow Us on LinkedIn<RedirectArrow /></a>
      </section>

      {/* The internship has ended. The roles stay below, blurred, so they are ready if it comes back. */}
      <section
        className="relative isolate flex min-h-[74.667vw] flex-col overflow-hidden bg-[var(--bg-cream)] py-20 md:py-24"
        aria-labelledby="intern-application-heading"
      >
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[rgb(26_26_46/0.45)] px-4">
          <div className="max-w-xl rounded-[2rem] bg-[var(--bg-cream)] p-8 text-center shadow-2xl sm:p-10">
            <h2 id="intern-application-heading" className="text-balance font-rammetto text-3xl/[1.35] text-[var(--primary-orange)] md:text-4xl/[1.35]">Intern Applications Are Closed</h2>
            <p className="mt-4 text-xl leading-relaxed">Thank you to everyone who applied. We are not taking new interns right now.</p>
            <Link to="/team" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-[var(--primary-orange)] px-8 py-4 text-button font-bold text-white shadow-button-depth transition-colors hover:bg-[var(--primary-orange-dark)]">Meet Our Interns</Link>
          </div>
        </div>
        <img
          src="/backgrounds/Hiring.webp"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-bottom"
          loading="lazy"
        />
        <div aria-hidden="true" {...{ inert: '' }} className="pointer-events-none select-none opacity-70 blur-[6px] grayscale">
        <div className="relative z-10 mx-auto mb-12 max-w-4xl px-4 text-center md:mb-16">
          <p
            className="text-balance font-rammetto text-3xl/[1.4] text-[var(--primary-orange)] sm:text-4xl/[1.4] md:text-5xl/[1.4]"
          >
            Interested in interning?
          </p>
          <p className="mx-auto mt-8 max-w-2xl text-lg leading-relaxed text-[var(--text-charcoal)] md:text-xl">
            Explore the different ways you can help build Ignite. Select a role to see the work and payout details.
          </p>
        </div>
        <div className="relative z-10">
          <FadingCarousel items={internRoles} variant="dark" imageStyle="open" autoPlay={false} expandActiveOnly />
        </div>
        <div className="relative z-10 mx-auto mt-12 w-full max-w-4xl px-4 text-center md:mt-16">
          <a
            href={INTERN_FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[var(--primary-orange)] px-6 py-4 text-white shadow-button-depth transition-all hover:bg-[var(--primary-orange-dark)] motion-safe:hover:scale-105 motion-safe:active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200 sm:w-auto sm:px-10 font-sans font-bold text-button"
          >
            Open Intern Application
            <RedirectArrow />
          </a>
        </div>
        </div>
      </section>
    </div>
  );
};

export default Hiring;
