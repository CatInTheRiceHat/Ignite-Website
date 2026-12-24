// Which models the camp behind the home title needs. The page starts to download these before its own code has arrived (config/earlyScenes.ts), so keep the lists here.

/** Everything in the first picture on a phone. */
export const campFirst = ['pine', 'pine-far', 'campfire', 'bench'] as const;
/** A phone is too narrow to show these, so there they come after the first picture. */
export const campSides = ['tent', 'backpack', 'lantern', 'crates', 'cooler'] as const;
