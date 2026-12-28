// Which models the camp behind the home title needs. The page starts to download these before its own code has arrived (config/earlyScenes.ts), so keep the lists here.

/** Everything in the first picture on a phone. */
export const campFirst = ['pine', 'pine-far', 'campfire', 'bench'] as const;
/** A phone is too narrow to show these, so there they come after the first picture. */
export const campSides = ['tent', 'backpack', 'lantern', 'crates', 'cooler'] as const;

// What people see while a 3D scene loads: stills of its first moment, without the words. The first one whose `media` matches is used,
// because a phone, a tablet and a computer each see the scene from their own spot. When a scene changes, take its stills again.
/** The camp behind the home title. */
export const campStills = [
  { media: '(max-width: 767px)', src: '/backgrounds/Camp%20Phone.webp?v=120f0c3f' },
  { media: '(max-aspect-ratio: 4/5)', src: '/backgrounds/Camp%20Tablet.webp?v=32b49643' },
  { media: 'all', src: '/backgrounds/Camp.webp?v=90a4f859' },
];
/** Sol's desk in "Meet Sol" on the home page. */
export const deskStills = [
  { media: '(max-width: 437px)', src: '/backgrounds/Desk%20Phone.webp?v=1e17d3a7' },
  { media: '(max-width: 1279px)', src: '/backgrounds/Desk%20Tablet.webp?v=0e98ecb8' },
  { media: '(max-width: 1709px)', src: '/backgrounds/Desk%20Laptop.webp?v=43f7ebc3' },
  { media: 'all', src: '/backgrounds/Desk.webp?v=9104618f' },
];
/** The Campfire on /resources. They show more than the section does on every side, because its height changes with the width. */
export const campfireStills = [
  { media: '(max-width: 767px)', src: '/backgrounds/Campfire%20Phone.webp?v=b564c270' },
  { media: '(max-width: 1099px)', src: '/backgrounds/Campfire%20Tablet.webp?v=2eb9024e' },
  { media: 'all', src: '/backgrounds/Campfire.webp?v=ea82f7f0' },
];
/** The place where Sol walks at the top of /sol, one set for each season, in the order of SolSeasons.tsx. Sol is not in them, because Sol walks in later. */
export const seasonStills = ['Fall', 'Winter', 'Spring', 'Summer'].map((season) => [
  { media: '(max-width: 719px)', src: `/backgrounds/Sol%20${season}%20Phone.webp?v=3707b2e3` },
  { media: '(max-aspect-ratio: 1/1)', src: `/backgrounds/Sol%20${season}%20Tablet.webp?v=3707b2e3` },
  { media: 'all', src: `/backgrounds/Sol%20${season}.webp?v=3707b2e3` },
]);

