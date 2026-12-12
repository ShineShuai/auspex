import { cityIdOf } from '../../data/cities';
import { PLACES, placeById } from '../../data/places';
import { t } from '../../i18n';
import type { BirthInput } from '../chartState';
import { lang } from '../state';
import { DateFieldFor } from './LunarDateField';
import { cityLabel, PlaceSearch } from './PlaceSearch';

interface Props {
  value: BirthInput;
  onChange: (patch: Partial<BirthInput>) => void;
}

/** The birth fields of one relative: calendar and date, optional time, place. (No gender, no rules.) */
export function CompareBirthForm({ value: b, onChange }: Props) {
  const L = lang.value;
  const onPlace = (id: string) => {
    const p = placeById(id);
    if (p) onChange({ placeId: id, lon: p.lon, tz: p.tz });
    else onChange({ placeId: 'custom' });
  };
  return (
    <div class="fields">
      <DateFieldFor b={b} update={onChange} />
      <label>
        {t(L, 'fieldTime')}
        <input
          type="time"
          value={b.time}
          disabled={!b.hourKnown}
          onInput={(e) => onChange({ time: e.currentTarget.value })}
        />
      </label>
      <label class="inline">
        <input
          type="checkbox"
          checked={!b.hourKnown}
          onChange={(e) => onChange({ hourKnown: !e.currentTarget.checked })}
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
      <PlaceSearch
        placeId={b.placeId}
        onChoose={(c) => onChange({ placeId: `city:${c.id}`, lon: c.lon, tz: c.tz })}
      />
      <label>
        {t(L, 'fieldLon')}
        <input
          type="number"
          step="0.01"
          value={Number.isFinite(b.lon) ? b.lon : ''}
          onInput={(e) => onChange({ placeId: 'custom', lon: Number(e.currentTarget.value) })}
        />
      </label>
      <label>
        {t(L, 'fieldTz')}
        <input
          type="text"
          value={b.tz}
          onInput={(e) => onChange({ placeId: 'custom', tz: e.currentTarget.value.trim() })}
        />
      </label>
    </div>
  );
}
