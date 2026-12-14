/** Characters that are read differently as a surname (data/chars-surnames.json). */
import surnames from '../../../data/chars-surnames.json';
import type { CharTable } from './chars';
import type { NameChar } from './types';

const READINGS = new Map(Object.entries(surnames.readings));

/** The surname's characters with their surname readings; a listed compound surname comes first. */
export function surnameChars(surname: string, table: CharTable): NameChar[] {
  const chars = Array.from(surname);
  const compound = chars.length > 1 ? READINGS.get(surname)?.split(' ') : undefined;
  return chars.map((ch, i): NameChar => {
    const record = table.get(ch);
    const reading = compound ? compound[i] : READINGS.get(ch);
    if (!record || !reading || reading === record.pinyin) return { ch, role: 'surname', record };
    const readings = [...new Set([reading, ...(record.readings ?? [record.pinyin])])];
    return { ch, role: 'surname', record: { ...record, pinyin: reading, readings } };
  });
}
