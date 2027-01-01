import { RedirectArrow } from '../ui/redirect-arrow';
import { Link, useLocation } from 'react-router-dom';
import { ENROLL_PATH, LEARNING_HUB_SIGNUP_URL, LEARNING_HUB_URL, REFERRAL_PAGE_PATH, REFERRAL_PORTAL_URL, REFERRALS_OPEN } from '../../lib/links';
import { navSections, SPONSORS_PAGE } from '../../config/navigation';

// The same groups as the top menu. A page with its own place there goes under Get Involved here, and Sponsors is beside Donate. The privacy and terms pages have their own place at the bottom of the footer.
const groups = navSections.filter((section) => section.links).map((section) => ({
  ...section,
  links: [
    ...(section.links ?? []).filter((link) => link.path !== '/privacy' && link.path !== '/terms')
      .flatMap((link) => (link.path === '/donate' ? [link, SPONSORS_PAGE] : [link])),
    ...(section.id === 'involved' ? navSections.flatMap(({ name, path }) => (path ? [{ name, path }] : [])) : []),
    ...(section.id === 'involved' && REFERRALS_OPEN && REFERRAL_PORTAL_URL ? [{ name: 'Refer a Friend', path: REFERRAL_PAGE_PATH }] : []),
  ],
}));

const Footer = () => {
  const onEnrollPage = useLocation().pathname.replace(/\/+$/, '') === ENROLL_PATH;

  // The 1px orange shadow below covers a hairline that Safari shows when the page's height is not a whole number.
  return (
    <footer className="relative flex flex-col justify-center overflow-hidden bg-[var(--primary-orange)] text-white shadow-[0_1px_0_var(--primary-orange),0_-16px_40px_rgba(240,123,42,0.12)]">
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 py-14 md:py-20 lg:pt-14 lg:pb-8">
        <div className="grid gap-12 lg:gap-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="max-w-2xl lg:flex lg:flex-col lg:items-start lg:justify-center">
            <Link to="/" className="inline-flex items-center gap-3 text-3xl md:text-4xl lg:gap-4 lg:text-5xl font-rammetto text-white">
              <img src="/mascots/Logo.webp" alt="Ignite" className="w-12 h-12 lg:w-16 lg:h-16 object-contain drop-shadow-md" />
              Ignite
            </Link>
            <p className="mt-5 text-xl md:text-2xl lg:text-xl xl:text-[1.375rem] font-semibold leading-relaxed lg:leading-normal lg:text-balance text-white/90">
              A 501(c)(3) nonprofit building free live and independent courses that help students practice life skills, ask better questions, and find their fire.
            </p>

            <div className="mt-8 lg:mt-7 flex flex-col sm:flex-row sm:flex-wrap gap-4 lg:gap-3 xl:gap-4">
              <Link to={onEnrollPage ? LEARNING_HUB_SIGNUP_URL : ENROLL_PATH} className="inline-flex items-center justify-center gap-2 bg-white text-[var(--primary-orange)] px-8 py-4 lg:px-5 lg:py-3 xl:px-7 rounded-full hover:scale-105 active:scale-95 transition-all shadow-lg font-sans font-bold text-button">
                {onEnrollPage ? 'Create Account' : 'Enroll Now'}
                <RedirectArrow />
              </Link>
              <a
                href={LEARNING_HUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 border-2 border-white bg-transparent px-8 py-4 lg:px-5 lg:py-3 xl:px-7 rounded-full text-white hover:bg-white hover:text-[var(--primary-orange)] active:scale-95 transition-all font-sans font-bold text-button"
              >
                Learning Hub
                <RedirectArrow />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[repeat(4,auto)] lg:gap-x-5 xl:gap-x-16">
            {groups.map((group) => (
              <div key={group.id}>
                <h2 className="text-sm font-bold uppercase tracking-[0.18em] text-white/70">{group.name}</h2>
                <div className="mt-5 grid gap-3 lg:mt-3.5 lg:gap-2">
                  {group.links.map((link) => (
                    <Link
                      key={link.path}
                      to={link.path}
                      className="font-sans text-lg font-semibold text-white/90 hover:text-white transition-colors"
                    >
                      {link.name}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 lg:mt-10 border-t border-white/20 pt-6 lg:pt-5 flex flex-col gap-3 text-sm font-semibold text-white/70 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Ignite Education, a 501(c)(3) nonprofit. All rights reserved.</p>
          <p className="flex gap-6">
            <Link to="/privacy" className="underline underline-offset-4 hover:text-white">Privacy Policy</Link>
            <Link to="/terms" className="underline underline-offset-4 hover:text-white">Terms of Service</Link>
          </p>
          <p>Student-led. Free for every student, forever.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;