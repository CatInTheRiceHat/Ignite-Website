import { Link } from 'react-router-dom';

const choices = [
  { to: '/donate', purpose: 'donation', name: 'Individual', amount: 'Any amount' },
  { to: '/sponsors', purpose: 'sponsorship', name: 'Organization', amount: '$250 and up' },
];

/** The switch at the top of Donate and Sponsors, which are one scene for two kinds of givers. */
export default function GivingSwitch({ purpose }: { purpose: 'sponsorship' | 'donation' }) {
  return <nav className="giving-switch" aria-label="Who is giving?">
    {choices.map((choice) => <Link key={choice.to} to={choice.to} aria-current={choice.purpose === purpose ? 'page' : undefined}>
      <span className="giving-switch-name">{choice.name}</span>
      <span className="giving-switch-amount">{choice.amount}</span>
    </Link>)}
  </nav>;
}
