import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import {
  BookOpenCheck,
  CalendarDays,
  Globe2,
  GraduationCap,
  Presentation,
  School,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import BlurFade from '../ui/blur-fade';

function CountStat({
  value,
  label,
  icon: Icon,
  mascot,
  suffix = '',
  featured = false,
}: {
  value: number;
  label: string;
  icon: LucideIcon;
  mascot?: string;
  suffix?: string;
  featured?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true });
  const shouldReduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!isInView) return;

    if (shouldReduceMotion) {
      setDisplay(value);
      return;
    }

    const duration = 1400;
    const start = performance.now();
    let animationFrame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * value));
      if (progress < 1) animationFrame = requestAnimationFrame(tick);
    };
    animationFrame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(animationFrame);
  }, [isInView, shouldReduceMotion, value]);

  return (
    <div
      ref={ref}
      className={`group relative flex h-full flex-col overflow-hidden rounded-[2rem] border-2 p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl md:p-8 ${
        featured
          ? 'min-h-60 justify-between border-[var(--primary-orange)] bg-[var(--primary-orange)] text-white shadow-orange-100 md:min-h-72'
          : 'min-h-44 items-center justify-center border-orange-100 bg-[var(--bg-cream)] text-center text-[var(--text-charcoal)] hover:border-orange-200 md:min-h-52'
      }`}
    >
      {mascot && (
        <img
          src={mascot}
          alt=""
          className="pointer-events-none absolute right-[-4.5rem] top-1/2 h-72 w-72 -translate-y-1/2 object-contain object-center opacity-20 transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-3 md:h-80 md:w-80"
          loading="lazy"
        />
      )}
      <div
        className={`relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl ${
          featured ? 'bg-white/20 text-white' : 'bg-orange-100 text-[var(--primary-orange)]'
        }`}
      >
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <div className="relative z-10 mt-8">
        <span className="sr-only">{value}{suffix} </span>
        <p
          aria-hidden="true"
          className={`whitespace-nowrap font-rammetto text-5xl leading-none md:text-6xl ${
            featured ? 'text-white' : 'text-[var(--primary-orange)]'
          }`}
        >
          {display}{suffix}
        </p>
        <p className={`mt-3 text-base font-extrabold leading-snug md:text-lg ${featured ? 'text-white/95' : 'text-[var(--text-charcoal)]'}`}>
          {label}
        </p>
      </div>
    </div>
  );
}

const featuredStatistics = [
  { value: 110, label: 'Students', icon: UsersRound, mascot: '/mascots/Curious.webp' },
  { value: 295, label: 'Course enrollments', icon: BookOpenCheck, mascot: '/mascots/Laptop.webp' },
  { value: 77, label: 'Schools', icon: School, mascot: '/mascots/Graduation.webp' },
];

const programStatistics = [
  { value: 5, label: 'Countries / regions', icon: Globe2 },
  { value: 10, label: 'Live cohorts', icon: Presentation },
  { value: 3, label: 'Weeks', icon: CalendarDays },
  { value: 10, label: 'Mentors', icon: GraduationCap },
];

/** What happened in the first program, on the beach. Shown on the home page and the enrollment page. */
export default function SummerResults() {
  return (
    <section className="relative grid overflow-hidden bg-[var(--text-charcoal)] shadow-sm" aria-labelledby="summer-results-heading">
      <img
        src="/backgrounds/Summer.webp?v=4f114139"
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-bottom xl:static xl:col-start-1 xl:row-start-1 xl:-mt-12 xl:h-auto xl:self-end"
        width={2752}
        height={1536}
        loading="lazy"
      />
      <div className="relative z-10 col-start-1 row-start-1 mx-auto w-full max-w-7xl px-4 pt-12 pb-16 xl:self-center xl:py-6">
        <BlurFade>
          <div className="mx-auto mb-10 max-w-3xl text-center md:mb-12">
            <h2
              id="summer-results-heading"
              className="font-rammetto text-4xl text-white md:text-5xl drop-shadow-[0_3px_10px_rgba(0,0,0,0.4)]"
            >
              Summer 2026 Results
            </h2>
          </div>
        </BlurFade>

        <div className="grid gap-5 sm:grid-cols-3 md:gap-6">
          {featuredStatistics.map((stat) => (
            <CountStat key={stat.label} {...stat} featured />
          ))}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 md:mt-6 md:gap-6 lg:grid-cols-4">
          {programStatistics.map((stat) => (
            <CountStat key={stat.label} {...stat} />
          ))}
        </div>
      </div>
    </section>
  );
}
