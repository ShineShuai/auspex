// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, rules } from '../../src/ui/chartState';
import { differences, snapshot } from '../../src/ui/components/PinBar';

it('lists what a change of the solar time rule moved', () => {
  birth.value = { ...DEFAULT_BIRTH, date: '2000-01-01', time: '11:05', lon: 116.4 };
  rules.value = DEFAULT_RULES;
  const was = snapshot();
  rules.value = { ...DEFAULT_RULES, solar: 'civil' };
  const now = snapshot();
  if (!was || !now) throw new Error('no chart');
  expect([was.pillars[3], now.pillars[3]]).toEqual(['丁巳', '戊午']);
  expect(differences('en', was, was)).toEqual([]);
  expect(differences('en', was, now).join()).toContain('丁巳 → 戊午');
});
