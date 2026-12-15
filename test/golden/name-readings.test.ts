// Sound scores that wrong readings had distorted (Dev A's readings report, section 3).
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import {
  buildNameContext,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  scoreName,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc);

describe('sound score with corrected readings', () => {
  it.each([
    ['王', '颖', 100], // was 60 with yíng
    ['刘', '颖', 100],
    ['林', '颖', 100],
    ['李', '颖', 60], // was 100
    ['张', '梓颖', 90], // was 100
    ['陈', '子涵', 100],
    ['李', '子轩', 90],
    ['王', '子豪', 100],
  ])('%s%s scores %d', (surname, given, score) => {
    const built = buildNameContext({ surname, given }, table, null, []);
    if (!built.ok) throw new Error(built.issue);
    const report = scoreName(built.ctx, DEFAULT_NAME_SELECTION);
    expect(report.modules.find((m) => m.id === 'yinlv')?.score).toBe(score);
  });
});
