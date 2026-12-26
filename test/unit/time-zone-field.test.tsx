// @vitest-environment jsdom
// TimeZoneField: only a known zone is passed on, the typed text stays until blur, and the field says when it is not
// a zone (the chart must not turn into an error card while "Asia/Shanghai" is typed).
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TimeZoneField } from '../../src/ui/components/TimeZoneField';
import { lang } from '../../src/ui/state';

let root: HTMLElement;
let passed: string[];

function Harness() {
  const [tz, setTz] = useState('Asia/Shanghai');
  return (
    <TimeZoneField
      value={tz}
      onValue={(z) => {
        passed.push(z);
        setTz(z);
      }}
    />
  );
}

const field = () => root.querySelector('input') as HTMLInputElement;
const type = (text: string) =>
  act(() => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
  });
const blur = () => act(() => void field().dispatchEvent(new Event('blur')));

describe('TimeZoneField', () => {
  beforeEach(() => {
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    passed = [];
    act(() => render(<Harness />, root));
  });
  afterEach(() => {
    act(() => render(null, root));
    root.remove();
  });

  it('passes on a known zone only, and keeps what was typed meanwhile', () => {
    type('Asia/Sh');
    expect(passed).toEqual([]);
    expect(field().value).toBe('Asia/Sh');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Unknown time zone.');
    type('America/Los_Angeles');
    expect(passed).toEqual(['America/Los_Angeles']);
    expect(field().hasAttribute('aria-invalid')).toBe(false);
    expect(root.querySelector('[role="status"]')).toBeNull();
  });

  it('shows the last zone again on blur', () => {
    type('Nowhere/Land');
    blur();
    expect(field().value).toBe('Asia/Shanghai');
    expect(passed).toEqual([]);
  });

  it('trims a zone pasted with spaces', () => {
    type('  Europe/Paris ');
    expect(passed).toEqual(['Europe/Paris']);
  });
});
