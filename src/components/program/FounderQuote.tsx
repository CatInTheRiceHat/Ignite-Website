import { mentors } from '../../data/mentors';
import StaffImage from '../ui/staff-image';

// Both quotes come from Austin's LinkedIn posts.
const quotes = {
  lasting: 'It’s difficult to predict what the world will look like in 10 or 20 years, but there are certain skills that will remain valuable regardless of how much technology advances.',
  athlete: 'We would never expect an injured athlete to recover by putting them through an increasingly demanding training schedule. Yet in education, we often expect exhausted students to do exactly that.',
};

const austin = mentors.find((mentor) => mentor.name === 'Austin Zhao');

/** One of Austin's quotes with their photo. `onDark` is the version inside the home page book story. */
export default function FounderQuote({ quote, onDark }: { quote: keyof typeof quotes; onDark?: boolean }) {
  return (
    <figure className={onDark ? 'text-white' : 'mx-auto max-w-3xl text-center'}>
      <blockquote className={onDark ? 'text-pretty font-display text-base/snug font-bold md:text-2xl/snug lg:text-3xl/snug' : 'text-balance font-display text-2xl/relaxed font-bold md:text-3xl/relaxed'}>“{quotes[quote]}”</blockquote>
      <figcaption className={`flex items-center gap-4 text-left ${onDark ? 'mt-3 md:mt-7' : 'mt-6 justify-center'}`}>
        <StaffImage src={austin?.image} alt="" loading="lazy" className={`flex-none rounded-full border-4 object-cover ${onDark ? 'h-14 w-14 border-white md:h-24 md:w-24' : 'h-20 w-20 border-[#FFE6CC]'}`} />
        <span className="text-lg leading-snug md:text-xl/snug"><span className="block font-bold">Austin Zhao</span>Cofounder and CEO</span>
      </figcaption>
    </figure>
  );
}
