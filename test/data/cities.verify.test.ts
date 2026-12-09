import { describe, expect, it } from 'vitest';
import cities from '../../data/cities.json';
import { standardOffsetMs } from '../../src/engine/time/tz';
import snapshot from '../fixtures/cities-snapshot.json';

// Verification of data/cities.json (tools/gen_cities.py). Oracles: Intl's time-zone database,
// hand-written coordinates (test/fixtures/cities-snapshot.json) and geometry. Owner: Dev A.
type Row = [number, string, string, string, number, number, number];
const rows = cities.rows as Row[];
const zones = cities.tz;

async function gzipSize(text: string): Promise<number> {
  const body = new Response(new TextEncoder().encode(text)).body;
  if (!body) throw new Error('no body');
  const out = await new Response(body.pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  return out.byteLength;
}

describe('data/cities.json', () => {
  it('has the documented shape and unique ids', () => {
    expect(cities.meta.generator).toBe('tools/gen_cities.py');
    expect(rows.length).toBeGreaterThan(5000);
    expect(new Set(rows.map((r) => r[0])).size).toBe(rows.length);
    for (const [id, name, zh, cc, lat, lon, tz] of rows) {
      expect(Number.isInteger(id) && id > 0).toBe(true);
      expect(name.length).toBeGreaterThan(0);
      expect(zh === '' || /^[\u4e00-\u9fff]{2,8}(\|[\u4e00-\u9fff]{2,8})?$/.test(zh)).toBe(true);
      expect(cc).toMatch(/^[A-Z]{2}$/);
      expect(lat >= -90 && lat <= 90).toBe(true);
      expect(lon >= -180 && lon <= 180).toBe(true);
      expect(Number.isInteger(tz) && tz >= 0 && tz < zones.length).toBe(true);
    }
  });

  it('every time zone is known to Intl, and none is unused', () => {
    for (const z of zones) {
      expect(() => new Intl.DateTimeFormat('en-US', { timeZone: z }), z).not.toThrow();
    }
    expect(new Set(rows.map((r) => r[6])).size).toBe(zones.length);
  });

  it('China rule: every CN row uses Asia/Shanghai (birth records use Beijing time)', () => {
    const cn = rows.filter((r) => r[3] === 'CN');
    expect(cn.length).toBeGreaterThan(1500);
    for (const r of cn) expect(zones[r[6]]).toBe('Asia/Shanghai');
  });

  it('time zones agree with longitude (standard offset within 35 degrees of the sun)', () => {
    const bad: string[] = [];
    for (const [, name, , cc, , lon, tz] of rows) {
      if (cc === 'CN') continue; // one national zone across 60 degrees by design
      const hours = standardOffsetMs(zones[tz] ?? '', Date.UTC(2024, 0, 1)) / 3_600_000;
      if (Math.abs(hours * 15 - lon) > 35) bad.push(`${name} ${cc} lon ${lon} tz ${zones[tz]}`);
    }
    expect(bad).toEqual([]);
  });

  it('snapshot: 20 well-known cities match hand-written coordinates and zones', () => {
    for (const s of snapshot.cities) {
      const hits = rows.filter(
        (r) => r[3] === s.country && (r[1] === s.find || r[2].split('|').includes(s.find)),
      );
      expect(hits.length, s.find).toBeGreaterThan(0);
      // the most populous match comes first in the file
      const [, , , , lat, lon, tz] = hits[0] as Row;
      expect(Math.abs(lat - s.lat), `${s.find} lat`).toBeLessThanOrEqual(snapshot.tolerance);
      expect(Math.abs(lon - s.lon), `${s.find} lon`).toBeLessThanOrEqual(snapshot.tolerance);
      expect(zones[tz], `${s.find} tz`).toBe(s.tz);
    }
  });

  it('is rank-ordered: the largest cities come first', () => {
    const first = rows.slice(0, 40).map((r) => r[1]);
    expect(first.some((n) => n === 'Shanghai')).toBe(true);
    expect(first.some((n) => n === 'Beijing')).toBe(true);
  });

  it('stays within the size budget (gzip < 400 kB)', async () => {
    expect(await gzipSize(JSON.stringify(cities))).toBeLessThan(400 * 1024);
  });
});
