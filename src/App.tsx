import { lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';
import { BrowserRouter as Router, Navigate, Routes, Route, useLocation } from 'react-router-dom';
import LoadingScreen from './components/LoadingScreen';
import PageLoader from './components/PageLoader';
import SceneLoader from './components/SceneLoader';
import IntroDebug from './components/IntroDebug';
import { introBypassed, introDebugEnabled, recordIntroEvent } from './lib/introDebug';
import Layout from './components/layout/Layout';
import Home from './pages/Home';
import About from './pages/About';
import Mentors from './pages/Mentors';
import Enroll from './pages/Enroll';
import Course from './pages/Course';
import Sol from './pages/Sol';
import Resources from './pages/Resources';
import FAQ from './pages/FAQ';
import Hiring from './pages/Hiring';
import Partnerships from './pages/Partnerships';
import Records from './pages/Records';
import Referrals from './pages/Referrals';
import Supporters from './pages/Supporters';
import NotFound from './pages/NotFound';
import ThankYou from './pages/ThankYou';
import DonationThankYou from './pages/DonationThankYou';
import Unsubscribe from './pages/Unsubscribe';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import { DEMO_PATH, LEGACY_DEMO_PATH } from './config/courseDemo';
import { ENROLL_PATH, REFERRALS_PAGE_OPEN } from './lib/links';
import { RECORDS_PAGE } from './config/records';
import { PAGE_LOADER_ENABLED } from './config/intro';
import { EMAIL_STUDIO_ENABLED, isAdminPath } from './config/emailStudio';

const INTRO_SESSION_KEY = 'ignite:intro-seen';
const CourseDemo = lazy(() => import('./pages/CourseDemo'));
const loadSponsors = () => import('./pages/Sponsors');
const loadDonate = () => import('./pages/Donate');
const EmailStudio = lazy(() => import('./pages/admin/EmailStudio'));
const SecondLife = lazy(() => import('./pages/SecondLife'));
/** Where the throws, the fire and the results of Second Life are tried out. It only exists while developing. */
const SECOND_LIFE_PREVIEW = '/second-life/preview';
const SecondLifePreview = import.meta.env.DEV ? lazy(() => import('./pages/SecondLifePreview')) : null;

function PageRedirect({ to }: { to: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
}

/** Email Studio is a staff tool with its own screen: no site navigation, footer or page loader. */
function AdminArea({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  if (!EMAIL_STUDIO_ENABLED || !isAdminPath(pathname)) return children;
  return <Suspense fallback={<p role="status" className="p-12 text-center">Opening Email Studio…</p>}><EmailStudio /></Suspense>;
}

function App() {
  const [loading, setLoading] = useState(() => {
    if (EMAIL_STUDIO_ENABLED && isAdminPath(window.location.pathname)) return false;
    if ([DEMO_PATH, LEGACY_DEMO_PATH, '/sponsors', '/donate', '/donate/thank-you', '/second-life', SECOND_LIFE_PREVIEW, ENROLL_PATH, '/confirmation', '/thank-you', '/unsubscribe', '/privacy', '/terms'].includes(window.location.pathname.replace(/\/+$/, ''))) return false;
    if (introBypassed) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (introDebugEnabled) return true;
    try {
      return sessionStorage.getItem(INTRO_SESSION_KEY) !== 'true';
    } catch {
      return true;
    }
  });

  const dismissIntro = useCallback(() => {
    recordIntroEvent('intro:dismissed');
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, 'true');
    } catch {
      // The intro still works when browser storage is unavailable.
    }
    setLoading(false);
  }, []);

  return (
    <>
      <AnimatePresence>
        {loading && <LoadingScreen key="intro" onComplete={dismissIntro} />}
      </AnimatePresence>
      <div {...(loading ? { inert: '' } : {})} aria-hidden={loading || undefined}>
        <Router>
          <AdminArea>
          <PageLoader enabled={PAGE_LOADER_ENABLED && !loading}>
          <Layout>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/team" element={<Mentors />} />
              <Route path="/mentors" element={<Navigate to="/team" replace />} />
              <Route path="/program" element={<PageRedirect to={ENROLL_PATH} />} />
              <Route path="/enroll" element={<PageRedirect to={ENROLL_PATH} />} />
              <Route path={DEMO_PATH} element={<Suspense fallback={<p data-page-loading role="status" className="p-12 text-center">Opening your sample week…</p>}><CourseDemo /></Suspense>} />
              <Route path={LEGACY_DEMO_PATH} element={<PageRedirect to={DEMO_PATH} />} />
              <Route path="/courses" element={<Navigate to="/overview#course-catalog" replace />} />
              <Route path="/courses/:slug" element={<Course />} />
              <Route path="/sol" element={<Sol />} />
              <Route path="/resources" element={<Resources />} />
              <Route path="/faq" element={<FAQ />} />
              <Route path="/overview" element={<Enroll />} />
              <Route path="/apply" element={<Navigate to={ENROLL_PATH} replace />} />
              <Route path="/statistics" element={<Navigate to={RECORDS_PAGE.path} replace />} />
              <Route path="/hiring" element={<Hiring />} />
              <Route path="/partnerships" element={<Partnerships />} />
              <Route path="/sponsors" element={<SceneLoader key="sponsors" load={loadSponsors} />} />
              <Route path="/donate" element={<SceneLoader key="donate" load={loadDonate} />} />
              {REFERRALS_PAGE_OPEN && <Route path="/referrals" element={<Referrals />} />}
              <Route path="/supporters" element={<Supporters />} />
              <Route path="/second-life" element={<Suspense fallback={<p data-page-loading role="status" className="p-12 text-center">Opening Second Life…</p>}><SecondLife /></Suspense>} />
              {SecondLifePreview && <Route path={SECOND_LIFE_PREVIEW} element={<Suspense fallback={null}><SecondLifePreview /></Suspense>} />}
              <Route path="/donate/thank-you" element={<DonationThankYou />} />
              <Route path="/confirmation" element={<ThankYou />} />
              <Route path="/thank-you" element={<PageRedirect to="/confirmation" />} />
              <Route path="/unsubscribe" element={<Unsubscribe />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path={RECORDS_PAGE.path} element={<Records />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Layout>
          </PageLoader>
          </AdminArea>
        </Router>
      </div>
      {introDebugEnabled && <IntroDebug />}
    </>
  );
}

export default App;