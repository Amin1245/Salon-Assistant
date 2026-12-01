/** Defaults for new salons. Pilot salons get a free trial; the owner can change the date per salon. */
export const shopDefaults = {
  trialDays: 30,
} as const;

/** Custom domains one salon may connect (each costs a slot on the hosting project). */
export const maxCustomDomainsPerShop = 3;
