const ART = '/sponsors/sponsorship/';
export const ART_REVISION = '20270101-1715';
export const art = (name: string) => `${ART}${encodeURIComponent(name)}?v=${ART_REVISION}`;

/**
 * The five tiers, coolest first, in the colors of a flame as it gets hotter: red, orange, yellow, white, blue. The Sponsors and
 * Donate pages share these and add their own amounts and words. White words cannot be read on a `light` color, so the words on
 * it are dark.
 */
export const tierLooks = [
  { name: 'Ember', temperature: 'Red hot', color: '#F5A49B', light: false },
  { name: 'Flare', temperature: 'Orange hot', color: '#FFBC87', light: false },
  { name: 'Solaris', temperature: 'Golden hot', color: '#F8DB8A', light: false },
  { name: 'Cobalt', temperature: 'White hot', color: '#EEF3FA', light: true },
  { name: 'Nova', temperature: 'Blue hot', color: '#9DBFF2', light: false },
] as const;
