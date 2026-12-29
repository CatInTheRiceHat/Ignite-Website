const ART = '/sponsors/sponsorship/';
export const ART_REVISION = '20261106-2046';
export const art = (name: string) => `${ART}${encodeURIComponent(name)}?v=${ART_REVISION}`;

/** The five tiers, coolest first. The Sponsors and Donate pages share these and add their own amounts and words. */
export const tierLooks = [
  { name: 'Ember', temperature: 'Red hot', color: '#F5A49B' },
  { name: 'Flare', temperature: 'Orange hot', color: '#FFBC87' },
  { name: 'Solaris', temperature: 'Golden hot', color: '#F8DB8A' },
  { name: 'Cobalt', temperature: 'Blue hot', color: '#9DBFF2' },
  { name: 'Nova', temperature: 'Purple hot', color: '#CEB9F3' },
] as const;
