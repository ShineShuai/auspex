import { signal } from '@preact/signals';
import { useState } from 'preact/hooks';
import { type City, type CityIndex, cityIdOf, loadCities, searchCities } from '../../data/cities';
import { fmt, t } from '../../i18n';
import { birth, updateBirth } from '../chartState';
import { lang } from '../state';
import './input-city.css';

/** The loaded index (null until the first search or until a link names a city). */
export const cityIndex = signal<CityIndex | null>(null);

function ensureIndex(): Promise<CityIndex> {
  return loadCities().then((idx) => {
    cityIndex.value = idx;
    return idx;
  });
}

/** Display name of a `city:<id>` place id: the dataset's name once it is loaded, else a fallback. */
export function cityLabel(placeId: string, zh: boolean): string | null {
  const id = cityIdOf(placeId);
  if (id === null) return null;
  const c = cityIndex.value?.byId.get(id);
  if (!c) {
    void ensureIndex(); // a shared link named a city: load the list to show its name
    return fmt(t(lang.value, 'cityFallback'), { id });
  }
  return zh ? (c.zh[0] ?? c.name) : c.name;
}

const nameOf = (c: City, zh: boolean): string => (zh ? (c.zh[0] ?? c.name) : c.name);

export function PlaceSearch() {
  const L = lang.value;
  const zh = L === 'zh';
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<City[] | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async (q: string) => {
    setQuery(q);
    if (q.trim() === '') {
      setResults(null);
      return;
    }
    if (!cityIndex.value) setLoading(true);
    const idx = await ensureIndex();
    setLoading(false);
    setResults(searchCities(idx, q));
  };
  const choose = (c: City) => {
    updateBirth({ placeId: `city:${c.id}`, lon: c.lon, tz: c.tz });
    setQuery('');
    setResults(null);
  };
  const chosen = cityLabel(birth.value.placeId, zh);

  return (
    <div class="city-search">
      <label>
        {t(L, 'citySearch')}
        <input
          type="search"
          value={query}
          placeholder={t(L, 'citySearchHint')}
          autocomplete="off"
          onInput={(e) => void run(e.currentTarget.value)}
        />
      </label>
      {loading && <p class="muted small">{t(L, 'cityLoading')}</p>}
      {results && results.length === 0 && <p class="muted small">{t(L, 'cityNone')}</p>}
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
