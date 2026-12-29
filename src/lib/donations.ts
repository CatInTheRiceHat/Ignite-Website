/** Every $1 gives 10 Embers. A donation gives exactly this many, and nothing for the tiers below it. */
export const EMBERS_PER_DOLLAR = 10;
/** The amounts of the five tiers, in the order of the thermometer. The Givebutter campaign needs the same amounts, or it cannot preselect them. */
export const DONATION_AMOUNTS = [5, 10, 25, 50, 100] as const;

/** The widget from Givebutter's dashboard. It must be a Form widget: a Button widget would show a second button to press. */
export const GIVEBUTTER_WIDGET_ID = 'LqbGPG';
/** The campaign's public page, offered when the checkout does not open. Empty until there is one. */
export const GIVEBUTTER_CAMPAIGN_URL: string = '';

export const embersFor = (dollars: number) => dollars * EMBERS_PER_DOLLAR;
export const formatDollars = (dollars: number) => `$${dollars.toLocaleString('en-US')}`;
export const formatEmbers = (dollars: number) => `${embersFor(dollars).toLocaleString('en-US')} Embers`;
