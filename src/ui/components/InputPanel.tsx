import { cityIdOf } from '../../data/cities';
import { PLACES, placeById } from '../../data/places';
import { t } from '../../i18n';
import { birth, updateBirth } from '../chartState';
import { lang } from '../state';
import { cityLabel, PlaceSearch } from './PlaceSearch';
import { RulesEditor } from './RulesEditor';

export function InputPanel() {
  const L = lang.value;
  const b = birth.value;
  const onPlace = (id: string) => {
    const p = placeById(id);
    if (p) updateBirth({ placeId: id, lon: p.lon, tz: p.tz });
    else updateBirth({ placeId: 'custom' });
  };
  return (
    <section class="card">
      <h2>{t(L, 'inputTitle')}</h2>
      <div class="fields">
        <label>
          {t(L, 'fieldDate')}
          <input
            type="date"
            value={b.date}
            onInput={(e) => updateBirth({ date: e.currentTarget.value })}
          />
        </label>
        <label>
          {t(L, 'fieldTime')}
          <input
            type="time"
            value={b.time}
            disabled={!b.hourKnown}
            onInput={(e) => updateBirth({ time: e.currentTarget.value })}
          />
        </label>
        <label class="inline">
          <input
            type="checkbox"
            checked={!b.hourKnown}
            onChange={(e) => updateBirth({ hourKnown: !e.currentTarget.checked })}
          />
          {t(L, 'fieldHourUnknown')}
        </label>
        <label>
          {t(L, 'fieldPlace')}
          <select value={b.placeId} onChange={(e) => onPlace(e.currentTarget.value)}>
            {PLACES.map((p) => (
              <option key={p.id} value={p.id}>
                {L === 'zh' ? p.zh : p.en}
              </option>
            ))}
            {cityIdOf(b.placeId) !== null && (
              <option value={b.placeId}>{cityLabel(b.placeId, L === 'zh')}</option>
            )}
            <option value="custom">{t(L, 'placeCustom')}</option>
          </select>
        </label>
        <PlaceSearch />
        <label>
          {t(L, 'fieldLon')}
          <input
            type="number"
            step="0.01"
            value={Number.isFinite(b.lon) ? b.lon : ''}
            onInput={(e) => updateBirth({ placeId: 'custom', lon: Number(e.currentTarget.value) })}
          />
        </label>
        <label>
          {t(L, 'fieldGender')}
          <select
            value={b.gender}
            onChange={(e) =>
              updateBirth({
                gender:
                  e.currentTarget.value === 'm' ? 'm' : e.currentTarget.value === 'f' ? 'f' : '',
              })
            }
          >
            <option value="">{t(L, 'genderUnset')}</option>
            <option value="m">{t(L, 'genderM')}</option>
            <option value="f">{t(L, 'genderF')}</option>
          </select>
        </label>
        <label>
          {t(L, 'fieldTz')}
          <input
            type="text"
            value={b.tz}
            onInput={(e) => updateBirth({ placeId: 'custom', tz: e.currentTarget.value.trim() })}
          />
        </label>
      </div>
      <p class="muted small">{t(L, 'placeNote')}</p>
      <h2>{t(L, 'rulesTitle')}</h2>
      <RulesEditor />
    </section>
  );
}
