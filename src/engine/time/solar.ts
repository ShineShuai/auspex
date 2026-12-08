const RAD = Math.PI / 180;
const sin = (deg: number): number => Math.sin(deg * RAD);

/**
 * Equation of time in minutes (true solar minus mean solar time): EoT = L0 - 0.0057183° - RA +
 * Δψ·cos ε, with the low-precision apparent Sun of Meeus, Astronomical Algorithms ch. 25.
 * Max error 1.6 s against the ERFA oracle (test/golden/eot.json) over 1900-2100; the ch. 28
 * series used before was off by up to 3.1 s.
 */
export function equationOfTimeMinutes(utcMs: number): number {
  const T = (utcMs / 86_400_000 + 2440587.5 - 2451545) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 3.032e-4 * T * T;
  const M = 357.52911 + 35999.05029 * T - 1.537e-4 * T * T;
  const C =
    (1.914602 - 0.004817 * T - 1.4e-5 * T * T) * sin(M) +
    (0.019993 - 1.01e-4 * T) * sin(2 * M) +
    2.89e-4 * sin(3 * M);
  const omega = 125.04 - 1934.136 * T;
  const lambda = L0 + C - 0.00569 - 0.00478 * sin(omega);
  const epsilon = 23.439291111 - 0.013004167 * T + 0.00256 * Math.cos(omega * RAD);
  const alpha = Math.atan2(Math.cos(epsilon * RAD) * sin(lambda), Math.cos(lambda * RAD)) / RAD;
  const dpsi = -0.00478 * sin(omega); // nutation in longitude, degrees
  const deg = L0 - 0.0057183 - alpha + dpsi * Math.cos(23.4393 * RAD);
  return ((((deg % 360) + 540) % 360) - 180) * 4;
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
