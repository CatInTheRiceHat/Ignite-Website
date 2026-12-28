// Which models the camp behind the home title needs. The page starts to download these before its own code has arrived (config/earlyScenes.ts), so keep the lists here.

/** Everything in the first picture on a phone. */
export const campFirst = ['pine', 'pine-far', 'campfire', 'bench'] as const;
/** A phone is too narrow to show these, so there they come after the first picture. */
export const campSides = ['tent', 'backpack', 'lantern', 'crates', 'cooler'] as const;

/**
 * What people see while the 3D camp loads: stills of its first moment, without the words. The first one whose `media` matches is used,
 * because a phone, an upright tablet and a computer each see the camp from their own spot. When the camp changes, take them again.
 */
export const campStills = [
  { media: '(max-width: 767px)', src: '/backgrounds/Camp%20Phone.webp?v=120f0c3f' },
  { media: '(max-aspect-ratio: 4/5)', src: '/backgrounds/Camp%20Tablet.webp?v=32b49643' },
  { media: 'all', src: '/backgrounds/Camp.webp?v=90a4f859' },
];
