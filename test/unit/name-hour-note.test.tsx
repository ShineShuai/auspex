// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it } from 'vitest';
import { birth, DEFAULT_BIRTH } from '../../src/ui/chartState';
import { NameHourNote } from '../../src/ui/components/NameHourNote';
import { lang } from '../../src/ui/state';

describe('name page with an unknown birth hour', () => {
  it('says so and shows how far the hour moves the chart; silent when the hour is known', async () => {
    lang.value = 'en';
    const root = document.createElement('div');
    await act(() => render(<NameHourNote />, root));
    expect(root.textContent).toBe('');
    await act(() => {
      birth.value = { ...DEFAULT_BIRTH, hourKnown: false };
    });
    expect(root.textContent).toMatch(/three known pillars.*13 possible hours.*lean: \w+/);
  });
});
