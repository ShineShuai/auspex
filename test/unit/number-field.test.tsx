// @vitest-environment jsdom
// NumberField: what the user typed stays until the field loses focus; only a finite number is passed on.
// jsdom sanitises a number input like a browser (half a number reads as ""), but it cannot show what the
// field displays: that is the `longitude` flow of the browser check.
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NumberField } from '../../src/ui/components/NumberField';

let root: HTMLElement;
let passed: number[];

function Harness({ start }: { start: number }) {
  const [v, setV] = useState(start);
  return (
    <NumberField
      step="0.01"
      value={v}
      onValue={(n) => {
        passed.push(n);
        setV(n);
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

describe('NumberField', () => {
  beforeEach(() => {
    root = document.createElement('div');
    document.body.append(root);
    passed = [];
    act(() => render(<Harness start={116.41} />, root));
  });
  afterEach(() => {
    act(() => render(null, root));
    root.remove();
  });

  it('shows the value and passes on each number typed, a negative one too', () => {
    expect(field().value).toBe('116.41');
    type('-1');
    type('-122.4');
    expect(passed).toEqual([-1, -122.4]);
    expect(field().value).toBe('-122.4');
  });

  it('passes nothing on for an empty field, and shows the last value again on blur', () => {
    type('');
    expect(passed).toEqual([]);
    expect(field().value).toBe(''); // not 0, and not the old value while the user is typing
    blur();
    expect(field().value).toBe('116.41');
  });

  it('keeps the last passed value when the field is left half-typed', () => {
    type('-122.4');
    type('');
    blur();
    expect(field().value).toBe('-122.4');
    expect(passed).toEqual([-122.4]);
  });
});
