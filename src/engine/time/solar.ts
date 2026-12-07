const RAD = Math.PI / 180;
const sin = (deg: number): number => Math.sin(deg * RAD);

/** Equation of time in minutes (true solar minus mean solar time), Meeus ch. 28 series. */
export function equationOfTimeMinutes(utcMs: number): number {
  const jd = utcMs / 86_400_000 + 2440587.5;
  const T = (jd - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 3.032e-4 * T * T;
  const M = 357.52911 + 35999.05029 * T - 1.537e-4 * T * T;
  const e = 0.016708634 - 4.2037e-5 * T;
  const y = Math.tan(((23.4393 - 0.013 * T) * RAD) / 2) ** 2;
  const E =
    y * sin(2 * L0) -
    2 * e * sin(M) +
    4 * e * y * sin(M) * Math.cos(2 * L0 * RAD) -
    0.5 * y * y * sin(4 * L0) -
    1.25 * e * e * sin(2 * M);
  return (E / RAD) * 4;
}

export type SolarMode = 'true' | 'mean' | 'civil';

/**
 * The wall-clock reading (as "UTC fields") used for day and hour pillars.
 * mean = UTC + lon/15 h; true = mean + equation of time; civil = the recorded clock.
 */
export function adjustedMs(
  utcMs: number,
  mode: SolarMode,
  lonDeg: number,
  civilOffsetMs: number,
): number {
  if (mode === 'civil') return utcMs + civilOffsetMs;
  const mean = utcMs + (lonDeg / 15) * 3_600_000;
  return mode === 'mean' ? mean : mean + equationOfTimeMinutes(utcMs) * 60_000;
}
