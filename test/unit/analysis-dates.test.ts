// The date a person types: a year with fewer than four digits is a year out of the range, not a date that does not
// exist (and not 1926: `Date.UTC` reads the years 0 to 99 as 1900 to 1999).
import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/engine/analysis';

const rules = { solar: 'true', rollover: '23' } as const;
const at = (date: string, time = '12:00') =>
  analyze({ date, time, hourKnown: true, lon: 116.41, tz: 'Asia/Shanghai' }, rules);

describe('analyze: dates outside the tables', () => {
  it.each(['0026-12-01', '0000-01-01', '0099-12-31', '1898-06-01', '2102-01-01', '9999-12-31'])(
    '%s is out of range',
    (date) => {
      expect(at(date).status).toBe('range');
    },
  );

  it('still says "not a date" for a day that does not exist, in any year', () => {
    for (const date of ['2026-02-30', '0026-02-30', '2026-13-01', '1999-04-31']) {
      expect(at(date)).toEqual({ status: 'invalid', reason: 'date' });
    }
  });

  it('keeps the ends of the range: 1900-01-01 noon and 2100-12-31 are charts', () => {
    expect(at('1900-01-01').status).toBe('ok');
    expect(at('2100-12-31', '23:30').status).toBe('ok');
    expect(at('1899-12-31').status).toBe('range'); // by instant: before 1900-01-01 00:00 UTC
  });
});
