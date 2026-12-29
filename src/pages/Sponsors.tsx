import ThermometerJourney from '../components/thermometer/ThermometerJourney';
import { RedirectArrow } from '../components/ui/redirect-arrow';
import { PARTNERSHIP_MEETING_URL } from '../lib/links';

const tiers = [
  { range: '$250–$999', description: 'Every bright future begins with a little spark. Help Ignite develop free, approachable learning resources that invite students to explore their interests, try something new, and take their first steps toward practical life skills.' },
  { range: '$1,000–$4,999', description: 'Give a growing spark the space to shine. Support Ignite’s work on hands-on lessons and activities that connect learning with everyday life, helping students practice new skills and discover what they can do.' },
  { range: '$5,000–$9,999', description: 'Help light the way for more students. Support the development of practical learning experiences that encourage curiosity, build confidence, and give young people room to ask questions, explore possibilities, and learn by doing.' },
  { range: '$10,000–$49,999', description: 'Bring a brighter horizon within reach. Help strengthen the lessons, resources, and learning experiences behind Ignite’s free education mission, supporting a student-led effort to make practical skills more approachable for the next generation.' },
  { range: '$50,000+', description: 'Founding Sponsor' },
];

export default function Sponsors() {
  return <ThermometerJourney
    purpose="sponsorship"
    ranges={tiers.map((tier) => tier.range)}
    headerLink={{ to: '/partnerships', text: 'Not interested in sponsoring? Check out our partnership options' }}
    intro={<>
      <h1>Help Us Build<br />Free Courses.</h1>
      <p>We’re a student-led team creating lessons <br />in practical life skills. Your support helps us do it.</p>
      <p className="sponsors-legal">We’re a 501(c)(3) public charity. EIN 43-2286233. <br />Gifts are tax deductible as the law allows.</p>
      <a className="sponsors-meeting-button" href={PARTNERSHIP_MEETING_URL} target="_blank" rel="noopener noreferrer">
        Schedule a meeting <RedirectArrow size={18} />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </>}
    novaPanel={<>
      <h3>Help Build Ignite’s Foundation.</h3>
      <p>As a Founding Sponsor, you support our free learning mission from the beginning.</p>
      <ul>
        <li>Help fund practical lessons and hands-on learning resources.</li>
        <li>Discuss priorities with our team and identify where support is most useful.</li>
        <li>Explore ways to contribute expertise, resources, or community connections.</li>
      </ul>
    </>}
    card={(index) => <p className={index === 4 ? 'sponsor-founding' : 'sponsor-tier-description'}>{tiers[index].description}</p>}
  />;
}
