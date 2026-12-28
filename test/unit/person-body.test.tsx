// @vitest-environment jsdom
// The person blocks of the Family and Partner tabs: the form folds to the birth in one line, and what decides whether it
// starts open.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, rules } from '../../src/ui/chartState';
import { compareMode, parentPicks, parents, partner } from '../../src/ui/compareState';
import { ComparePage } from '../../src/ui/pages/ComparePage';
import { lang } from '../../src/ui/state';

let root: HTMLElement;
const realMatchMedia = window.matchMedia;
const phone = (narrow: boolean) => {
  window.matchMedia = ((query: string) => ({
    matches: narrow && query.includes('max-width: 675px'),
    media: query,
  })) as unknown as typeof window.matchMedia;
};
const click = (el: Element | null | undefined) => act(() => (el as HTMLElement).click());
const body = (n = 0) => root.querySelectorAll('.family-person-body')[n] as HTMLDetailsElement;
const summary = (n = 0) => body(n).querySelector('summary') as HTMLElement;
const setDate = (date: string, n = 0) =>
  act(() => {
    const input = root
      .querySelectorAll('.family-person')
      [n]?.querySelector('input[type="date"]') as HTMLInputElement;
    input.value = date;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
const button = (scope: ParentNode, text: string) =>
  [...scope.querySelectorAll('button')].find((b) => b.textContent === text) as HTMLButtonElement;
const complete = { ...DEFAULT_BIRTH, date: '1988-03-04', hourKnown: false };

beforeEach(() => {
  document.body.replaceChildren();
  root = document.createElement('div');
  document.body.append(root);
  lang.value = 'en';
  birth.value = DEFAULT_BIRTH;
  rules.value = DEFAULT_RULES;
  parents.value = { father: null, mother: null };
  parentPicks.value = { father: undefined, mother: undefined };
  partner.value = null;
  phone(false);
});
afterEach(() => {
  window.matchMedia = realMatchMedia;
});

describe('a parent that is being entered', () => {
  beforeEach(() => {
    compareMode.value = 'family';
    act(() => render(<ComparePage />, root));
  });

  it('starts open, with "No date yet" for a summary and nothing to finish', async () => {
    await click(button(root, 'Add the father'));
    expect(body().open).toBe(true);
    expect(summary().textContent).toBe('No date yet');
    expect(button(body(), 'Done')).toBeUndefined(); // the chart is not complete
    expect(button(body(), 'Remove')).toBeTruthy();
  });

  it('shows the birth in the summary as it is typed, and offers Done when the chart is complete', async () => {
    await click(button(root, 'Add the father'));
    await setDate('1988-03-04');
    expect(summary().textContent).toMatch(/^1988-03-04 · /);
    expect(button(body(), 'Done')).toBeTruthy();
  });

  it('folds with Done, the focus on the summary, and opens again', async () => {
    await click(button(root, 'Add the father'));
    await setDate('1988-03-04');
    await click(button(body(), 'Done'));
    expect(body().open).toBe(false);
    expect(document.activeElement).toBe(summary());
    body().open = true; // what a click on the summary does
    expect(body().querySelector('input[type="date"]')).not.toBeNull();
  });

  it('is never folded or opened by the page while the person types, or when the page redraws', async () => {
    await click(button(root, 'Add the father'));
    await setDate('1988-03-04');
    body().open = false; // the user folded it
    await setDate('1988-03-05');
    await act(() => {
      lang.value = 'zh';
    });
    expect(body().open).toBe(false);
    expect(summary().textContent).toMatch(/^1988-03-05 · /);
  });

  it('keeps an error in view when the form is folded (it is not inside the fold)', async () => {
    await click(button(root, 'Add the father'));
    await setDate('1899-06-01'); // out of the supported range
    expect(root.querySelector('.family-person > .error')?.textContent).toBe(
      'Supported range: 1900–2100.',
    );
    expect(body().contains(root.querySelector('.family-person > .error'))).toBe(false);
  });

  it('keeps the legend, the name of the group', async () => {
    await click(button(root, 'Add the father'));
    expect(root.querySelector('fieldset.family-person > legend')?.textContent).toContain('father');
  });
});

describe('a person whose chart is complete when the tab opens (it came back with the profile)', () => {
  const open = (narrow: boolean) => {
    phone(narrow);
    compareMode.value = 'family';
    parents.value = { father: complete, mother: { ...complete, date: '' } };
    act(() => render(<ComparePage />, root));
  };

  it('starts closed on a phone', () => {
    open(true);
    expect(body(0).open).toBe(false);
    expect(summary(0).textContent).toMatch(/^1988-03-04 · /);
  });

  it('starts open on a wide screen', () => {
    open(false);
    expect(body(0).open).toBe(true);
  });

  it('starts open on a phone when the person has no date yet: there is a form to fill', () => {
    open(true);
    expect(body(1).open).toBe(true);
    expect(summary(1).textContent).toBe('No date yet');
  });
});

describe('the partner', () => {
  it('has the same fold', async () => {
    phone(true);
    compareMode.value = 'partner';
    partner.value = complete;
    act(() => render(<ComparePage />, root));
    expect(root.querySelector('fieldset.partner-person')).not.toBeNull();
    expect(body().open).toBe(false);
    body().open = true;
    expect(button(body(), 'Done')).toBeTruthy();
    await click(button(body(), 'Done'));
    expect(body().open).toBe(false);
    expect(document.activeElement).toBe(summary());
  });
});
