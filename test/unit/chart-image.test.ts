// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { analyze } from '../../src/engine/analysis';
import { DEFAULT_SELECTION, evaluate } from '../../src/engine/modules';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { drawChartImage } from '../../src/ui/chartImage';
import { chartImageData } from '../../src/ui/chartImageData';

const birth = { date: '2026-12-01', time: '12:00', hourKnown: true };

/** The texts a picture of this chart would hold. */
function drawn(withBirth: boolean, hourKnown = true): string[] {
  const a = analyze({ ...birth, hourKnown, lon: 116.41, tz: 'Asia/Shanghai' }, DEFAULT_RULES);
  if (a.status !== 'ok') throw new Error(a.status);
  const ev = evaluate({ pillars: a.result.pillars, hourKnown }, DEFAULT_SELECTION);
  const val = <R>(id: string) => (ev.results[id]?.value as R | undefined) ?? null;
  const fillText = vi.fn();
  const context = { fillText, fillRect: vi.fn() } as unknown as CanvasRenderingContext2D;
  const shown = withBirth ? { ...birth, hourKnown } : null;
  drawChartImage(context, chartImageData('en', { a, val }, shown));
  return fillText.mock.calls.map((call) => String(call[0]));
}

describe('the chart as an image', () => {
  it('holds the pillars and the reading, and the birth date only when asked', () => {
    const texts = drawn(false);
    expect(texts).toEqual(expect.arrayContaining(['丙', '午', '己', '亥', '酉', '庚']));
    expect(texts.join('\n')).toMatch(/Day-master strength · .*\nUseful: /);
    expect(texts.join('\n')).not.toContain('2026');
    expect(drawn(true)).toContain('2026-12-01 12:00');
  });

  it('leaves an unknown hour pillar empty', () => {
    const texts = drawn(true, false);
    expect(texts.filter((s) => s === '–')).toHaveLength(2);
    expect(texts).toContain('2026-12-01');
  });
});
