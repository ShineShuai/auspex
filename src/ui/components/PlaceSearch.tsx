import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { type City, type CityIndex, cityIdOf, loadCities, searchCities } from '../../data/cities';
import { fmt, t } from '../../i18n';
import { birth, updateBirth } from '../chartState';
import { lang } from '../state';

/** The loaded index (null until the first search or until a link names a city). */
export const cityIndex = signal<CityIndex | null>(null);

export type CityLoad = 'idle' | 'loading' | 'ready' | 'failed';
export const cityLoad = signal<CityLoad>('idle');

/** Load the city list once; never rejects (a failure is shown by `cityLoad`, and a retry is allowed). */
export async function ensureIndex(): Promise<CityIndex | null> {
  if (cityIndex.value) return cityIndex.value;
  cityLoad.value = 'loading';
  try {
    const idx = await loadCities();
    cityIndex.value = idx;
    cityLoad.value = 'ready';
    return idx;
  } catch {
    cityLoad.value = 'failed';
    return null;
  }
}

/** Display name of a `city:<id>` place id: the dataset's name once it is loaded, else a fallback. */
export function cityLabel(placeId: string, zh: boolean): string | null {
  const id = cityIdOf(placeId);
  if (id === null) return null;
  const c = cityIndex.value?.byId.get(id);
  if (!c) {
    // a shared link named a city: load the list for its name, unless that is under way or has failed
    if (cityLoad.value !== 'loading' && cityLoad.value !== 'failed') void ensureIndex();
    return fmt(t(lang.value, 'cityFallback'), { id });
  }
  return zh ? (c.zh[0] ?? c.name) : c.name;
}

const nameOf = (c: City, zh: boolean): string => (zh ? (c.zh[0] ?? c.name) : c.name);

interface PlaceSearchProps {
  /** The place id shown as chosen. Default: the chart's birth place. */
  placeId?: string;
  /** Called with the chosen city. Default: set the chart's birth place. */
  onChoose?: (c: City) => void;
}

export function PlaceSearch({ placeId, onChoose }: PlaceSearchProps = {}) {
  const L = lang.value;
  const zh = L === 'zh';
  const [query, setQuery] = useState('');
  const failed = cityLoad.value === 'failed';
  // Derived, not stored: a load that finishes late shows the hits of the query as it is now.
  const index = cityIndex.value;
  const results = index && query.trim() !== '' ? searchCities(index, query) : null;

  const run = (q: string) => {
    setQuery(q);
    if (q.trim() !== '') void ensureIndex();
  };
  const choose = (c: City) => {
    if (onChoose) onChoose(c);
    else updateBirth({ placeId: `city:${c.id}`, lon: c.lon, tz: c.tz });
    setQuery('');
  };
  const chosen = cityLabel(placeId ?? birth.value.placeId, zh);

  return (
    <div class="city-search">
      <label>
        {t(L, 'citySearch')}
        <input
          type="search"
          value={query}
          placeholder={t(L, 'citySearchHint')}
          autocomplete="off"
          onFocus={() => void ensureIndex()}
          onInput={(e) => run(e.currentTarget.value)}
        />
      </label>
      {cityLoad.value === 'loading' && <p class="muted small">{t(L, 'cityLoading')}</p>}
      {failed && (
        <p class="small error" role="alert">
          {t(L, 'cityLoadFailed')}{' '}
          <button
            type="button"
            onClick={() => {
              cityLoad.value = 'idle';
              run(query);
            }}
          >
            {t(L, 'cityRetry')}
          </button>
        </p>
      )}
      {!failed && results && results.length === 0 && <p class="muted small">{t(L, 'cityNone')}</p>}
      {results && results.length > 0 && (
        <ul class="city-results">
          {results.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => choose(c)}>
                <span>{nameOf(c, zh)}</span>
                <span class="muted small">
                  {zh && c.zh[0] ? c.name : (c.zh[0] ?? '')} · {c.country}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {chosen && <p class="small">{fmt(t(L, 'cityChosen'), { name: chosen })}</p>}
      <p class="muted small">{t(L, 'cityAttribution')}</p>
    </div>
  );
}
