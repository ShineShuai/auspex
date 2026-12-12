import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { type City, type CityIndex, cityIdOf, loadCities, searchCities } from '../../data/cities';
import { fmt, t } from '../../i18n';
import { birth, updateBirth } from '../chartState';
import { lang } from '../state';
import './input-city.css';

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
  const [results, setResults] = useState<City[] | null>(null);
  const failed = cityLoad.value === 'failed';

  const run = async (q: string) => {
    setQuery(q);
    if (q.trim() === '') {
      setResults(null);
      return;
    }
    const idx = await ensureIndex();
    setResults(idx ? searchCities(idx, q) : null);
  };
  const choose = (c: City) => {
    if (onChoose) onChoose(c);
    else updateBirth({ placeId: `city:${c.id}`, lon: c.lon, tz: c.tz });
    setQuery('');
    setResults(null);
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
          onInput={(e) => void run(e.currentTarget.value)}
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
              void run(query);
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
