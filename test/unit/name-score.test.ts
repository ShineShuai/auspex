// The headline of the name result: a whole number and a word for it.
import { describe, expect, it } from 'vitest';
import { BAND_KEYS, headlineScore, scoreBand } from '../../src/ui/nameScore';

describe('headlineScore', () => {
  it('rounds to a whole number', () => {
    expect(headlineScore(0)).toBe(0);
    expect(headlineScore(40)).toBe(40);
    expect(headlineScore(97.7)).toBe(98);
    expect(headlineScore(98.4)).toBe(98);
  });

  it('shows 100 only for what the suggestions list as 100.0, and never 100 for less', () => {
    expect(headlineScore(100)).toBe(100);
    expect(headlineScore(99.96)).toBe(100); // 99.96.toFixed(1) is "100.0"
    expect(headlineScore(99.94)).toBe(99); // rounds to 100, but the list says 99.9
    expect(headlineScore(99.5)).toBe(99);
  });
});

describe('scoreBand', () => {
  it('has its edges on the unrounded total', () => {
    expect(scoreBand(100)).toBe('veryGood');
    expect(scoreBand(90)).toBe('veryGood');
    expect(scoreBand(89.95)).toBe('good');
    expect(scoreBand(75)).toBe('good');
    expect(scoreBand(74.9)).toBe('fair');
    expect(scoreBand(60)).toBe('fair');
    expect(scoreBand(59.99)).toBe('weak');
    expect(scoreBand(0)).toBe('weak');
  });

  it('names a message for each band', () => {
    expect(Object.keys(BAND_KEYS).sort()).toEqual(['fair', 'good', 'veryGood', 'weak']);
  });
});
