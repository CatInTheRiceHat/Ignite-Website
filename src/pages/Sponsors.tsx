import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import type { MotionStyle, MotionValue } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { PARTNERSHIP_MEETING_URL } from '../lib/links';
import './sponsors.css';

const ART = '/sponsors/sponsorship/';
const ART_REVISION = '20261106-2046';
const art = (name: string) => `${ART}${encodeURIComponent(name)}?v=${ART_REVISION}`;
const tiers = [
  { name: 'Ember', temperature: 'Red hot', range: '$250–$999', color: '#F5A49B', description: 'Every bright future begins with a little spark. Help Ignite develop free, approachable learning resources that invite students to explore their interests, try something new, and take their first steps toward practical life skills.' },
  { name: 'Flare', temperature: 'Orange hot', range: '$1,000–$4,999', color: '#FFBC87', description: 'Give a growing spark the space to shine. Support Ignite’s work on hands-on lessons and activities that connect learning with everyday life, helping students practice new skills and discover what they can do.' },
  { name: 'Solaris', temperature: 'Golden hot', range: '$5,000–$9,999', color: '#F8DB8A', description: 'Help light the way for more students. Support the development of practical learning experiences that encourage curiosity, build confidence, and give young people room to ask questions, explore possibilities, and learn by doing.' },
  { name: 'Cobalt', temperature: 'Blue hot', range: '$10,000–$49,999', color: '#9DBFF2', description: 'Bring a brighter horizon within reach. Help strengthen the lessons, resources, and learning experiences behind Ignite’s free education mission, supporting a student-led effort to make practical skills more approachable for the next generation.' },
  { name: 'Nova', temperature: 'Purple hot', range: '$50,000+', color: '#CEB9F3', description: 'Founding Sponsor' },
] as const;
const stops = [0, 0.25, 0.44, 0.64, 0.96];
const NOVA_SCALE = 2;
const MASCOT_SCALES = [1, 1.25, 1.55, 1.9, 1];
const miniatureStops = [82, 67, 55, 37, 15];
// On phones the words, then each tier, take the screen in turn. They stay in place while the thermometer moves behind them.
const PHONE_WIDTH = 640;
const PHONE_INTRO_END = 0.045;
const PHONE_STOPS = [0.12, 0.25, 0.44, 0.64, 0.96];
const PHONE_HEADER = 72;
const tierAt = (progress: number, phone = false) => progress < (phone ? 0.19 : 0.155) ? 0 : progress < 0.345 ? 1 : progress < 0.54 ? 2 : progress < 0.79 ? 3 : 4;

function mascotLayout(width: number, height: number, index = 0) {
  const compact = width <= 900 || height <= 600;
  const originalSize = Math.min(width * (compact ? 0.30 : 0.32), height * (compact ? 0.36 : 0.41));
  const gap = Math.max(48, Math.min(width * 0.04, 80));
  const cardWidth = width <= 900 ? width * 0.26 : Math.min(width * 0.26, 340);
  const glassWidth = Math.min(width * 0.9, height * 0.46);
  // Ember sits beside the bulb; the higher tiers sit beside the narrower stem.
  const bodyHalf = glassWidth * (index === 0 ? 0.5 : 247 / (2 * 514));
  // Keep both columns inside the frame, reserving the same gap on each side.
  const innerOffset = Math.min(bodyHalf + gap, width * 0.47 - cardWidth);
  const available = width * 0.47 - innerOffset;
  const largestSize = Math.max(originalSize, Math.min(originalSize * MASCOT_SCALES[3], available));
  // Preserve Ember's original size and apply the available growth above it.
  const growth = (largestSize - originalSize) / (MASCOT_SCALES[3] - 1);
  const size = index === 4 ? originalSize : originalSize + growth * (MASCOT_SCALES[index] - 1);
  const left = width / 2 - innerOffset - size - 16;
  // Mirror the mascot's inner edge across the thermometer for equal spacing.
  const cardLeft = width - left - size;
  const miniRight = Math.max(44, Math.min(width * 0.04, 64));
  // Account for the transparent padding around the small thermometer's artwork.
  const miniLeft = width - miniRight - 27 - 240 * 256 / 2995;
  const mainGap = cardLeft - (width / 2 + bodyHalf);
  const expandedCardWidth = width > 900 && index > 0 && index < 4
    ? Math.max(cardWidth, miniLeft - mainGap - cardLeft)
    : cardWidth;
  return { size, left, cardLeft, cardWidth: expandedCardWidth };
}

interface PhoneFit { cardTops: number[]; introBottom: number; hintTop: number }

/** Phones: each mascot stands on its own card, in the open sky to the left of the thermometer. */
function phoneMascotLayout(width: number, height: number, index: number, fit: PhoneFit) {
  const { glassWidth, glassCenter } = geometry(width, height);
  const cardTop = fit.cardTops[index] ?? height * 0.6;
  if (index === 4) {
    const size = Math.min(width * 0.84, cardTop - PHONE_HEADER + 16) / NOVA_SCALE;
    return { size, left: width / 2 - size / 2, center: cardTop + 16 - size, introScale: 1, introShift: 0 };
  }
  const stemLeft = glassCenter - glassWidth * 247 / (2 * 514);
  const largest = Math.min(stemLeft - 12, Math.min(...fit.cardTops.slice(0, 4), height) - PHONE_HEADER);
  const size = largest * (0.79 + 0.07 * index);
  // Solaris's picture has empty space under the feet; the others end at the feet.
  const center = cardTop + (index === 2 ? size * 0.062 : 0) - size / 2;
  // Before the first scroll, Ember waits between the introduction and the scroll hint.
  const introSize = Math.max(60, Math.min(size, fit.hintTop - fit.introBottom - 12));
  return { size, left: Math.max(8, (stemLeft - size) / 2), center, introScale: introSize / size, introShift: fit.hintTop - 4 - introSize / 2 - center };
}

function geometry(width: number, height: number) {
  const phone = width < PHONE_WIDTH;
  const glassWidth = Math.min(width * (phone ? 0.52 : 0.9), height * 0.46);
  const glassCenter = width * (phone ? 0.74 : 0.5);
  const top = height * (phone ? 1.02 : 0.77);
  const imageScale = glassWidth / 514;
  const glassHeight = 2339 * imageScale;
  const world = top + glassHeight + height * 0.06;
  const novaY = Math.max(height * 0.49, mascotLayout(width, height, 4).size + 64) - 20;
  const anchors = [world - height * 0.4, top + 1682 * imageScale, top + 1322 * imageScale, top + 772 * imageScale, novaY];
  return { world, glassWidth, glassCenter, glassHeight, imageScale, top, anchors };
}

function cameraAt(progress: number, width: number, height: number) {
  progress = Math.max(0, Math.min(1, progress));
  const { world, anchors } = geometry(width, height);
  const times = [0, 0.06, 0.25, 0.44, 0.64, 0.80, 0.92, 1];
  const start = height - world;
  // On phones the thermometer is smaller, so the climb is set by its length to keep the ground at the bottom of the screen.
  const climb = width < PHONE_WIDTH ? [start * 0.95, start * 0.87, start * 0.66] : [1, 2, 3].map((tier) => height * 0.5 - anchors[tier]);
  const positions = [start, start, ...climb, -height * 0.23, 0, 0];
  const index = Math.min(times.length - 2, Math.max(0, times.findIndex((_, i) => i < times.length - 1 && progress <= times[i + 1])));
  const t = Math.min(1, Math.max(0, (progress - times[index]) / (times[index + 1] - times[index])));
  const eased = index === 5 ? 1 - Math.pow(1 - t, 3) : t;
  return positions[index] + (positions[index + 1] - positions[index]) * eased;
}

function Glass({ width, height }: { width: number; height: number }) {
  const { imageScale, top, glassCenter } = geometry(width, height);
  return <div className="sponsor-glass" style={{ left: glassCenter, top: top - 328 * imageScale, width: 1536 * imageScale, height: 2995 * imageScale }} aria-hidden="true">
    <img src={art('Thermometer.png')} width="1536" height="2995" alt="" draggable="false" />
  </div>;
}

function Tier({ index, active, atIntro, fit, layer, anchor, width, height, progress, reduced }: {
  index: number; active: number; atIntro: boolean; fit: PhoneFit; layer: 'mascot' | 'copy'; anchor: number; width: number; height: number; progress: MotionValue<number>; reduced: boolean;
}) {
  const tier = tiers[index];
  const nova = index === 4;
  const phone = width < PHONE_WIDTH;
  const visible = index === active;
  const waiting = phone && atIntro && index === 0;
  const cardVisible = visible && !waiting;
  const [emerged, setEmerged] = useState(false);
  const phoneLayout = phone ? phoneMascotLayout(width, height, index, fit) : null;
  const layout = phoneLayout ? { ...phoneLayout, cardLeft: 0, cardWidth: 0 } : mascotLayout(width, height, index);
  const top = phoneLayout ? (layer === 'mascot' ? phoneLayout.center : 0)
    : layer === 'mascot' && index === 0
      ? geometry(width, height).world - height * 0.1 - layout.size / 2
      : anchor;
  // Cancels the camera on phones, so a tier is never cut off partway through a scroll.
  const pin = useTransform(progress, (p) => phone ? -cameraAt(p, width, height) : 0);
  const fromX = nova || reduced ? 0 : geometry(width, height).glassCenter - layout.left - layout.size / 2;
  const fromY = nova && !reduced ? height * 0.16 : 0;
  const scale = useTransform(progress, [0, 0.79, 0.94, 1], reduced ? [NOVA_SCALE, NOVA_SCALE, NOVA_SCALE, NOVA_SCALE] : [1, 1, NOVA_SCALE, NOVA_SCALE]);
  useEffect(() => { if (!visible) setEmerged(false); }, [visible]);

  return <motion.section className={`${layer === 'mascot' ? 'sponsor-character' : 'sponsor-tier'} ${nova ? 'sponsor-tier--nova' : ''}`} style={{ top, y: pin, '--tier-color': tier.color, '--mascot-size': `${layout.size}px`, '--card-left': !nova && !phone ? `${layout.cardLeft}px` : undefined, '--card-width': !nova && width > 900 ? `${layout.cardWidth}px` : undefined, zIndex: layer === 'mascot' ? !nova && emerged ? 4 : 2 : undefined } as MotionStyle} aria-hidden={layer === 'mascot' || undefined} aria-labelledby={layer === 'copy' ? `tier-${tier.name.toLowerCase()}` : undefined}>
    {layer === 'mascot' ? <div className="sponsor-mascot-position" style={nova ? undefined : { left: layout.left }} aria-hidden="true">
      <motion.div style={nova ? { scale } : undefined} initial={{ x: fromX, y: fromY }} animate={{ x: visible ? 0 : fromX, y: !visible ? fromY : waiting ? phoneLayout!.introShift : 0, ...(nova ? {} : { scale: waiting ? phoneLayout!.introScale : 1 }) }} onAnimationComplete={() => { if (visible) setEmerged(true); }} transition={{ duration: reduced ? 0 : nova ? 1.25 : 0.95, ease: [0.22, 1, 0.36, 1] }}>
        <motion.div className="sponsor-mascot" initial={{ opacity: 0, scale: reduced ? 1 : 0.28 }} animate={{ opacity: visible ? 1 : 0, scale: visible || reduced ? 1 : 0.28 }} transition={{ duration: reduced ? 0 : 0.85, ease: [0.22, 1, 0.36, 1] }}>
          <img src={art(`${tier.name}.png`)} alt="" width="2048" height="2048" draggable="false" />
          {nova && <span className="sponsor-nova-eyes" />}
        </motion.div>
      </motion.div>
    </div> : <>
    {nova && <motion.div className="sponsor-nova-impact" role="region" aria-label="Nova sponsorship impact" tabIndex={visible ? 0 : -1} style={phone && !visible ? { pointerEvents: 'none' } : undefined} animate={{ opacity: visible ? 1 : 0, y: visible || reduced ? 0 : 24 }} transition={{ duration: reduced ? 0 : 0.65, delay: reduced ? 0 : 0.18 }}>
      <h3>Help Build Ignite’s Foundation.</h3>
      <p>As a Founding Sponsor, you support our free learning mission from the beginning.</p>
      <ul>
        <li>Help fund practical lessons and hands-on learning resources.</li>
        <li>Discuss priorities with our team and identify where support is most useful.</li>
        <li>Explore ways to contribute expertise, resources, or community connections.</li>
      </ul>
    </motion.div>}
    <motion.div className="sponsor-tier-card" role="region" aria-labelledby={`tier-${tier.name.toLowerCase()}`} tabIndex={cardVisible ? 0 : -1} style={phone && !cardVisible ? { pointerEvents: 'none' } : undefined} animate={{ opacity: cardVisible ? 1 : 0, y: cardVisible || reduced ? 0 : 24 }} transition={{ duration: reduced ? 0 : phone ? 0.35 : 0.65, delay: reduced ? 0 : cardVisible ? (phone ? 0.15 : 0.4) : 0, ease: [0.16, 1, 0.3, 1] }}>
      <h2 id={`tier-${tier.name.toLowerCase()}`}>{tier.name} <span className="sponsor-tier-word">Tier</span></h2>
      <p className="sponsor-tier-range">{tier.range}</p>
      <p className={nova ? 'sponsor-founding' : 'sponsor-tier-description'}>{tier.description}</p>
    </motion.div></>}
  </motion.section>;
}

export default function Sponsors() {
  const journeyRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const navigationTarget = useRef<number | null>(null);
  const [size, setSize] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [fit, setFit] = useState<PhoneFit>({ cardTops: [], introBottom: 0, hintTop: window.innerHeight });
  const [active, setActive] = useState(0);
  const [atIntro, setAtIntro] = useState(true);
  const [promptDismissed, setPromptDismissed] = useState(false);
  const reduced = !!useReducedMotion();
  const phone = size.width < PHONE_WIDTH;
  const { scrollYProgress } = useScroll({ target: journeyRef, offset: ['start start', 'end end'] });
  const progress = scrollYProgress;
  const camera = useTransform(progress, (p) => cameraAt(p, size.width, size.height));
  const introOpacity = useTransform(progress, phone ? [0, 0.015, PHONE_INTRO_END] : [0, 0.07, 0.15], [1, 1, 0]);
  const introVisibility = useTransform(progress, (p): 'visible' | 'hidden' => p < (phone ? PHONE_INTRO_END : 0.15) ? 'visible' : 'hidden');
  const atmosphereOpacity = useTransform(progress, [0, 0.79, 0.94, 1], [0, 0, 1, 1]);
  const indicatorTop = useTransform(progress, [0, 0.06, 0.25, 0.44, 0.64, 0.92, 1], ['82%', '82%', '67%', '55%', '37%', '15%', '15%']);
  const indicatorLeft = useTransform(progress, [0, 0.06, 0.25, 0.44, 0.64, 0.92, 1], ['18%', '18%', '33%', '45%', '63%', '85%', '85%']);
  const { world, anchors, glassWidth } = geometry(size.width, size.height);
  const novaLayout = phone ? phoneMascotLayout(size.width, size.height, 4, fit) : mascotLayout(size.width, size.height, 4);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const cards = [...stage.querySelectorAll<HTMLElement>('.sponsor-tier-card')];
    const intro = stage.querySelector<HTMLElement>('.sponsors-intro')!;
    const hint = stage.querySelector<HTMLElement>('.sponsors-scroll-overlay')!;
    const measure = () => {
      setSize({ width: stage.clientWidth, height: stage.clientHeight });
      setFit({ cardTops: cards.map((card) => card.offsetTop), introBottom: intro.offsetTop + intro.offsetHeight, hintTop: hint.offsetTop });
    };
    measure();
    const observer = new ResizeObserver(measure);
    [stage, intro, ...stage.querySelectorAll('.sponsor-tier-card, .sponsor-nova-impact')].forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  useMotionValueEvent(progress, 'change', (p) => {
    if (p > 0.001) setPromptDismissed(true);
    setActive(tierAt(p, phone));
    setAtIntro(p < PHONE_INTRO_END);
    if (navigationTarget.current !== null && Math.abs(p - (phone ? PHONE_STOPS : stops)[navigationTarget.current]) < 0.001) navigationTarget.current = null;
  });
  useEffect(() => {
    const p = progress.get();
    if (p > 0.001) setPromptDismissed(true);
    setActive(tierAt(p, phone));
    setAtIntro(p < PHONE_INTRO_END);
  }, [progress, phone]);

  const goTo = useCallback((index: number, behavior: ScrollBehavior = 'instant') => {
    const journey = journeyRef.current;
    if (!journey) return;
    navigationTarget.current = index;
    window.scrollTo({ top: journey.offsetTop + (phone ? PHONE_STOPS : stops)[index] * (journey.offsetHeight - size.height), behavior });
  }, [size.height, phone]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        if (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"]')) return;
        const textBox = target.closest<HTMLElement>('.sponsor-tier-card, .sponsor-nova-impact');
        if (textBox && textBox.scrollHeight > textBox.clientHeight + 1) return;
      }
      event.preventDefault();
      if (event.repeat) return;
      const p = progress.get();
      const current = navigationTarget.current ?? (phone && p < PHONE_INTRO_END ? -1 : tierAt(p, phone));
      const next = Math.min(tiers.length - 1, current + (event.key === 'ArrowUp' ? 1 : -1));
      if (next >= 0 && next !== current) goTo(next, reduced ? 'instant' : 'smooth');
    };
    const cancelTarget = () => { navigationTarget.current = null; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('wheel', cancelTarget, { passive: true });
    window.addEventListener('touchstart', cancelTarget, { passive: true });
    window.addEventListener('pointerdown', cancelTarget, { passive: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('wheel', cancelTarget);
      window.removeEventListener('touchstart', cancelTarget);
      window.removeEventListener('pointerdown', cancelTarget);
    };
  }, [goTo, phone, progress, reduced]);

  return <div className="sponsors-journey" ref={journeyRef}>
    <div className="sponsors-stage" ref={stageRef} data-tier={tiers[active].name} style={{ '--nova-scale': NOVA_SCALE, '--mascot-size': `${novaLayout.size}px`, '--glass-half': `${glassWidth / 2}px`, '--nova-anchor': `${anchors[4]}px` } as CSSProperties}>
      <motion.div className="sponsors-world" style={{ height: world, y: camera }} aria-hidden="true">
        <img className="sponsors-scenery" src={art('Thermo Background.jpg')} alt="" width="1536" height="2752" fetchPriority="high" draggable="false" />
      </motion.div>
      <motion.div className="sponsors-nova-atmosphere" style={{ opacity: atmosphereOpacity }} aria-hidden="true" />
      <motion.div className="sponsors-world sponsors-cast sponsors-mascot-layer" style={{ height: world, y: camera }}>
        {tiers.map((tier, index) => <Tier key={tier.name} index={index} active={active} atIntro={atIntro} fit={fit} layer="mascot" anchor={anchors[index]} width={size.width} height={size.height} progress={progress} reduced={reduced} />)}
        <div className="sponsors-glass-layer" aria-hidden="true"><Glass width={size.width} height={size.height} /></div>
      </motion.div>
      <motion.div className="sponsors-world sponsors-cast sponsors-copy-layer" style={{ height: world, y: camera }}>
        {tiers.map((tier, index) => <Tier key={tier.name} index={index} active={active} atIntro={atIntro} fit={fit} layer="copy" anchor={anchors[index]} width={size.width} height={size.height} progress={progress} reduced={reduced} />)}
      </motion.div>

      <header className="sponsors-header">
        <Link to="/" aria-label="Ignite home" className="sponsors-brand"><img src={`/mascots/Logo.png?v=${ART_REVISION}`} width="32" height="32" alt="" />Ignite</Link>
        <Link to="/partnerships" className="sponsors-back">Not interested in sponsoring? Check out our partnership options <RedirectArrow size={16} /></Link>
      </header>

      <motion.div className="sponsors-intro" style={{ opacity: introOpacity, visibility: introVisibility }}>
        <h1>Help Us Build<br />Free Courses.</h1>
        <p>We’re a student-led team creating lessons <br />in practical life skills. Your support helps us do it.</p>
        <p className="sponsors-legal">We’re a 501(c)(3) public charity. <br />EIN 43-2286233. Gifts are tax deductible <br />as the law allows.</p>
        <a className="sponsors-meeting-button" href={PARTNERSHIP_MEETING_URL} target="_blank" rel="noopener noreferrer">
          Schedule a meeting <RedirectArrow size={18} />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </motion.div>

      <nav className="sponsors-tier-nav" aria-label="Sponsorship thermometer" aria-keyshortcuts="ArrowUp ArrowDown">
        <img className="sponsors-mini-thermometer" src={art('Thermometer.png')} width="1536" height="2995" alt="" draggable="false" />
        {tiers.map((tier, i) => <button key={tier.name} type="button" onClick={() => goTo(i)} aria-label={`${tier.name} Tier, ${tier.range}`} aria-current={active === i ? 'step' : undefined} style={{ '--stop': `${miniatureStops[i]}%`, '--horizontal-stop': `${100 - miniatureStops[i]}%` } as CSSProperties}><span className="sponsors-nav-label">{tier.name} Tier · {tier.temperature}</span></button>)}
        <motion.span className="sponsors-position-arrow sponsors-position-arrow--vertical" style={{ top: indicatorTop }} aria-hidden="true" />
        <motion.span className="sponsors-position-arrow sponsors-position-arrow--horizontal" style={{ left: indicatorLeft }} aria-hidden="true" />
        <span className="sponsors-current-temperature" aria-live="polite">{tiers[active].temperature}</span>
      </nav>

      <motion.div className="sponsors-scroll-overlay" initial={{ opacity: 1 }} animate={{ opacity: promptDismissed ? 0 : 1 }} transition={{ duration: reduced ? 0 : 0.5 }} aria-hidden={promptDismissed || undefined}>
        <button className="sponsors-scroll-dismiss" type="button" aria-label="Dismiss sponsorship navigation instructions" tabIndex={promptDismissed ? -1 : 0} style={{ pointerEvents: promptDismissed ? 'none' : 'auto' }} onClick={(event) => { event.currentTarget.blur(); setPromptDismissed(true); if (phone) goTo(0, reduced ? 'instant' : 'smooth'); }}>
          <ArrowUp size={36} aria-hidden="true" /><span>Scroll <span className="sponsors-scroll-keys">or use ↑ / ↓</span><br />to explore sponsorship tiers.</span>
        </button>
      </motion.div>
      <div className="sponsors-progress" aria-hidden="true"><motion.div style={{ scaleX: progress }} /></div>
    </div>
  </div>;
}
