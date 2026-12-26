const DAY_MS = 24 * 60 * 60 * 1000;
/** Bangladesh is UTC+6 all year, with no daylight saving time. */
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/** The most recent midnight in Dhaka, when daily limits reset. */
export const startOfDhakaDay = (now = new Date()) => {
  const local = now.getTime() + DHAKA_OFFSET_MS;
  return new Date(local - (local % DAY_MS) - DHAKA_OFFSET_MS);
};

/** How many uses are left today. */
export const remainingToday = (limit: number, used: number) => Math.max(0, limit - used);
