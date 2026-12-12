/**
 * City search over data/cities.json (tools/gen_cities.py). The dataset is a lazy chunk: it is
 * fetched on first use only, so the main bundle does not grow. Owner: Dev A.
 */

export interface City {
  /** GeoNames id. */
  id: number;
  name: string;
  /** Chinese names (simplified first when present), possibly empty. */
  zh: string[];
  country: string;
  lat: number;
  lon: number;
  /** IANA zone of the recorded clock (all of mainland China is Asia/Shanghai). */
  tz: string;
}

export interface CityIndex {
  cities: City[];
  /** Normalized English name per city (parallel to `cities`). */
  keys: string[];
  byId: Map<number, City>;
}

type Row = [number, string, string, string, number, number, number];

/** Lower case, accents and apostrophes removed: 'Ürümqi' -> 'urumqi', 'Xi’an' -> 'xian'. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’‘`-]/g, '')
    .toLowerCase()
    .trim();
}

interface CityFile {
  tz: string[];
  rows: unknown[];
}

const defaultImporter = (): Promise<CityFile> => import('../../data/cities.json');

let importer: () => Promise<CityFile> = defaultImporter;
let loading: Promise<CityIndex> | null = null;

/** Test hook: replace the dataset import (null restores it) and forget what was loaded. */
export function setCityImporter(fn: (() => Promise<CityFile>) | null): void {
  importer = fn ?? defaultImporter;
  loading = null;
}

/**
 * Fetch and index the dataset once; later calls share the same promise. A failed import is
 * forgotten, so the next call tries again (a chunk can fail after a new deployment or on a bad
 * connection).
 */
export function loadCities(): Promise<CityIndex> {
  loading ??= importer()
    .then((data) => {
      const zones = data.tz;
      const cities = (data.rows as Row[]).map(
        ([id, name, zh, country, lat, lon, tz]): City => ({
          id,
          name,
          zh: zh === '' ? [] : zh.split('|'),
          country,
          lat,
          lon,
          tz: zones[tz] ?? 'UTC',
        }),
      );
      return {
        cities,
        keys: cities.map((c) => normalize(c.name)),
        byId: new Map(cities.map((c) => [c.id, c])),
      };
    })
    .catch((error: unknown) => {
      loading = null;
      throw error;
    });
  return loading;
}

const HAN = /[\u4e00-\u9fff]/;

/**
 * Up to `limit` cities for a query. Prefix matches come before substring matches; inside each
 * group the dataset order (largest city first) is kept. Chinese queries match the Chinese
 * names, anything else the English name; a trailing 市 in the query is ignored.
 */
export function searchCities(index: CityIndex, query: string, limit = 8): City[] {
  const raw = query.trim();
  if (raw === '') return [];
  const prefix: City[] = [];
  const inside: City[] = [];
  if (HAN.test(raw)) {
    const q = raw.replace(/市$/, '');
    for (const c of index.cities) {
      if (c.zh.some((n) => n.startsWith(q))) prefix.push(c);
      else if (c.zh.some((n) => n.includes(q))) inside.push(c);
      if (prefix.length >= limit) break;
    }
  } else {
    const q = normalize(raw);
    index.cities.forEach((c, i) => {
      const key = index.keys[i] ?? '';
      if (key.startsWith(q)) prefix.push(c);
      else if (key.includes(q)) inside.push(c);
    });
  }
  return [...prefix, ...inside].slice(0, limit);
}

/** The id inside a `city:<id>` place id, or null. */
export function cityIdOf(placeId: string): number | null {
  const m = /^city:(\d{1,9})$/.exec(placeId);
  return m ? Number(m[1]) : null;
}
