import { RedirectArrow } from '../components/ui/redirect-arrow';
import { REFERRAL_EMBERS, REFERRAL_EMBERS_MOST, REFERRAL_MILESTONES, REFERRAL_MOST } from '../data/referrals';
import { FAMILY_PAGE_URL, INVITE_URL } from '../lib/links';

const steps = [
  { title: 'Get Your Link and Code', text: 'Enter your email above. We’ll send you a private link to your own page, where you’ll find both.' },
  { title: 'Share Them', text: 'Send your link to families and students you know. If someone doesn’t have the link, they can use your 6-digit code instead.' },
  { title: 'Earn Gift Cards', text: 'A new student counts once they confirm their email, finish their account and sign in. Our team checks each milestone before a gift card goes out, and you need to be 18 or older to redeem one.' },
];
const number = (amount: number) => amount.toLocaleString('en-US');
const dollars = (amount: number) => `$${number(amount)}`;
/** Every step that gives something. The first ones give Embers only, and the last ones only a gift card. */
const timeline = [...new Set([...Object.keys(REFERRAL_EMBERS).map(Number), ...REFERRAL_MILESTONES.map(({ students }) => students)])]
  .sort((a, b) => a - b)
  .map((students) => ({ students, embers: REFERRAL_EMBERS[students], gift: REFERRAL_MILESTONES.find((step) => step.students === students)?.gift }));
const input = 'min-h-14 w-full min-w-0 rounded-full border-2 border-[var(--primary-orange)] bg-white px-6 text-lg text-[var(--text-charcoal)] placeholder:text-[#626271] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200';
const button = 'inline-flex min-h-14 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--primary-orange)] px-8 font-sans text-button font-bold text-white transition-colors hover:bg-[var(--primary-orange-dark)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200';
const heading = 'text-balance font-rammetto text-3xl/[1.35] md:text-4xl/[1.35]';
const onPicture = 'text-white [text-shadow:0_2px_8px_rgb(0_0_0/0.6)]';

/** What each milestone gives, and what that makes in all. It is scrolled by hand, and always shows three, five or seven whole ones, so that
 * one stands in the middle, under the heading. On phones the room for a scroll bar does not count as
 * space below; on computers the bar shows, so there is as much space above the heading as below the bar. */
const Rewards = () => {
  let total = 0;
  return (
    <ol tabIndex={0} aria-labelledby="rewards-heading" className="-mb-6 mt-10 flex md:-mb-3 snap-x snap-mandatory overflow-x-auto pb-6 [scrollbar-color:rgb(255_255_255/0.6)_transparent] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200">
      {timeline.map(({ students, embers, gift }, index) => {
        total += gift ?? 0;
        return (
          <li key={students} className="relative flex-none basis-1/3 snap-start text-center md:basis-1/5 lg:basis-[calc(100%/7)]">
            <p className="whitespace-nowrap text-[min(1.125rem,4.4vw)]/7 font-bold">{students === 1 ? '1 student' : <>{number(students)} students</>}</p>
            <div aria-hidden="true" className="relative my-4 h-6">
              <span className={`absolute top-1/2 h-1.5 -translate-y-1/2 bg-[#FFD9BD] ${index === 0 ? 'left-1/2 right-0' : index === timeline.length - 1 ? 'left-0 right-1/2' : 'inset-x-0'}`} />
              <span className="absolute left-1/2 top-0 h-6 w-6 -translate-x-1/2 rounded-full bg-[var(--primary-orange)]" />
            </div>
            <p className="font-display text-3xl font-bold">{gift ? dollars(gift) : number(embers)}</p>
            <p className="mt-1 text-lg font-semibold">{gift ? <>{dollars(total)} total</> : 'Embers'}</p>
            {gift && embers ? <p className="text-lg font-semibold">{`${number(embers)} Embers`}</p> : null}
          </li>
        );
      })}
    </ol>
  );
};

/** The way in: the Learning Hub emails anyone who asks the private link to their own page, and a new student's code leads to the
 * sign-up page there. Both forms go straight to the Hub, so nothing typed here is kept by the website. */
const Referrals = () => (
  <div className="bg-[var(--bg-cream)] text-[var(--text-charcoal)]">
    <section className={`relative isolate flex items-center bg-[var(--text-charcoal)] px-4 py-10 lg:aspect-[2064/512] ${onPicture}`} aria-labelledby="referrals-heading">
      <img src="/backgrounds/Referrals.webp" alt="" width={2064} height={512} fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover object-left lg:object-[30%_50%] xl:object-[75%_50%]" />
      <div className="absolute inset-0 -z-10 bg-black/40 lg:bg-black/25" />
      <div className="mx-auto w-full max-w-[74rem]">
        <div className="lg:max-w-[36rem]">
          <h1 id="referrals-heading" className="font-rammetto text-4xl/[1.35] sm:text-5xl/[1.35] md:text-6xl/[1.35]">Referrals</h1>
          <p className="mt-2 text-pretty text-xl font-semibold leading-relaxed">{`Invite new students to Ignite and earn up to ${dollars(REFERRAL_MOST)} in gift cards. Students on Ignite also earn up to ${number(REFERRAL_EMBERS_MOST)} Embers. Ignite is free for every student who joins.`}</p>
          <form method="post" action={FAMILY_PAGE_URL} className="mt-5">
            <input type="hidden" name="do" value="request" />
            <label htmlFor="referrals-email" className="block text-lg font-bold">Your Email</label>
            <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <input id="referrals-email" type="email" name="email" maxLength={100} autoComplete="email" placeholder="you@example.com" required aria-describedby="referrals-email-help" className={input} />
              <button type="submit" className={button}>Email Me My Link<RedirectArrow /></button>
            </div>
            <p id="referrals-email-help" className="mt-3 text-lg font-semibold leading-relaxed">Anyone can join. If your student is on Ignite, use the parent or guardian email on their account. College students on Ignite, use the email you sign in with.</p>
          </form>
        </div>
      </div>
    </section>

    <section className="bg-white px-4 py-14 md:py-20" aria-labelledby="steps-heading">
      <div className="mx-auto max-w-6xl">
        <h2 id="steps-heading" className={`${heading} text-center text-[var(--primary-orange)]`}>How It Works</h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3">
          {steps.map(({ title, text }, index) => (
            <li key={title}>
              <span aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-full bg-[var(--primary-orange)] font-display text-xl font-bold text-white">{index + 1}</span>
              <h3 className="mt-4 text-xl/snug md:text-2xl/snug">{title}</h3>
              <p className="mt-2 text-lg leading-relaxed">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>

    <section className={`relative isolate overflow-hidden bg-[var(--text-charcoal)] px-4 py-14 md:pb-20 md:pt-[4.25rem] ${onPicture}`} aria-labelledby="rewards-heading">
      <img src="/backgrounds/Milestone.webp" alt="" width={1376} height={768} loading="lazy" className="absolute inset-x-0 top-0 -z-20 h-[135%] w-full object-cover object-top md:h-full" />
      <div className="absolute inset-0 -z-10 bg-black/35" />
      <div className="mx-auto max-w-6xl">
        <h2 id="rewards-heading" className={`${heading} text-center`}>What You Can Earn</h2>
        <p className="mx-auto mt-4 max-w-2xl text-balance text-center text-xl font-semibold leading-relaxed">{`Gift cards start at ${REFERRAL_MILESTONES[0].students} students and go up to ${dollars(REFERRAL_MOST)} in total. Students on Ignite also earn Embers to save up for prizes. Scroll sideways to see them all.`}</p>
        <Rewards />
      </div>
    </section>

    <section className="bg-white px-4 py-14 md:py-20" aria-labelledby="code-heading">
      <form method="get" action={INVITE_URL} className="mx-auto max-w-xl text-center">
        <h2 id="code-heading" className={`${heading} text-[var(--primary-orange)]`}>Did Someone Give You a Code?</h2>
        <p className="mt-4 text-xl leading-relaxed">New to Ignite? Enter their 6-digit code, then make your free account.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <input type="text" name="ref" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} title="6 digits" autoComplete="off" placeholder="123456" required aria-label="6-Digit Code" className={`${input} text-center tracking-[0.2em]`} />
          <button type="submit" className={button}>Create Account<RedirectArrow /></button>
        </div>
      </form>
    </section>
  </div>
);

export default Referrals;
