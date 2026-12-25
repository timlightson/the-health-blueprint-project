// ─── The sleep model ─────────────────────────────────────────────────────────
// Shared by the homepage and the Sleep lab, so the two can never disagree.

/**
 * Hours a night the model counts from. Teens need 8 to 10
 * (Paruthi et al., J Clin Sleep Med 2016); 9 is the middle of that range.
 */
export const OPTIMAL_HOURS = 9;
export const SCHOOL_NIGHTS = 5;

export function parseClock(clock: string): number {
  const [h, m] = clock.split(":").map(Number);
  return h + m / 60;
}

/** Hours between lights out and the alarm, to the nearest half hour. */
export function hoursInBed(bedtime: string, wake: string): number {
  let hours = parseClock(wake) - parseClock(bedtime);
  if (hours <= 0) hours += 24;
  return Math.round(hours * 2) / 2;
}

/** Sleep debt after a school week of nights this long. */
export function debtByFriday(hoursPerNight: number): number {
  return Math.max(0, OPTIMAL_HOURS - hoursPerNight) * SCHOOL_NIGHTS;
}
