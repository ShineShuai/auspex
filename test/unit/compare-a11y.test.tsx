// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, modules, rules } from '../../src/ui/chartState';
import {
  addParent,
  compareMode,
  parents,
  updateParent,
} from '../../src/ui/components/CompareFamilyState';
import {
  addPartner,
  removePartner,
  updatePartner,
} from '../../src/ui/components/ComparePartnerState';
import { InputPanel } from '../../src/ui/components/InputPanel';
import { ComparePage } from '../../src/ui/pages/ComparePage';
import { lang } from '../../src/ui/state';

// Accessibility smoke test of Dev A's interface (jsdom: structure only, no colour contrast or focus
// rendering; those need a real browser). Every control has an accessible name, groups have legends,
// tables have header cells, ids are unique, nothing is an empty button. Owner: Dev A.
function problems(root: HTMLElement): string[] {
  const out: string[] = [];
  const text = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const nameOf = (el: Element): string => {
    const aria = el.getAttribute('aria-label')?.trim();
    if (aria) return aria;
    const by = el.getAttribute('aria-labelledby');
    if (by) {
      const t = by
        .split(' ')
        .map((id) => text(root.querySelector(`#${CSS.escape(id)}`)))
        .join(' ')
        .trim();
      if (t) return t;
    }
    const id = el.getAttribute('id');
    if (id) {
      const l = root.querySelector(`label[for="${CSS.escape(id)}"]`);
      if (l && text(l)) return text(l);
    }
    const wrap = el.closest('label');
    if (wrap) return text(wrap); // the control's own value is not part of textContent
    return '';
  };
  for (const el of root.querySelectorAll('input, select, textarea')) {
    if (el instanceof HTMLInputElement && el.type === 'hidden') continue;
    if (!nameOf(el))
      out.push(`unnamed ${el.tagName.toLowerCase()}[type=${el.getAttribute('type') ?? ''}]`);
  }
  for (const b of root.querySelectorAll('button')) {
    if (!text(b) && !b.getAttribute('aria-label')) out.push('button without a name');
  }
  for (const f of root.querySelectorAll('fieldset')) {
    if (!f.querySelector(':scope > legend')) out.push('fieldset without a legend');
  }
  for (const t of root.querySelectorAll('table')) {
    for (const th of t.querySelectorAll('th')) {
      if (!text(th) && !th.getAttribute('aria-label')) out.push('empty table header cell');
    }
    for (const tr of t.querySelectorAll('tbody tr')) {
      const first = tr.firstElementChild;
      if (first && first.tagName !== 'TH') out.push('table row without a row header');
    }
  }
  const ids = [...root.querySelectorAll('[id]')].map((e) => e.id);
  for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i)))
    out.push(`duplicate id ${id}`);
  for (const img of root.querySelectorAll('img')) {
    if (!img.hasAttribute('alt')) out.push('img without alt');
  }
  for (const r of root.querySelectorAll('[role="alert"]')) {
    if (!text(r)) out.push('empty alert');
  }
  for (const g of root.querySelectorAll('input[type="radio"]')) {
    if (!g.getAttribute('name')) out.push('radio without a group name');
  }
  return out;
}

describe.each(['en', 'zh'] as const)('accessibility smoke test (%s)', (L) => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = L;
    birth.value = { ...DEFAULT_BIRTH, gender: 'm' };
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
    parents.value = { father: null, mother: null };
  });

  it('input panel, Gregorian and lunar', async () => {
    render(<InputPanel />, root);
    expect(problems(root)).toEqual([]);
    await act(() => {
      birth.value = { ...birth.value, calendar: 'lunar', date: '2023-02-01', leap: true };
    });
    expect(root.querySelector('.lunar-field')).not.toBeNull();
    expect(problems(root)).toEqual([]);
  });

  it('the pillar finder, open', async () => {
    render(<InputPanel />, root);
    await act(() => {
      const d = root.querySelector('details.finder');
      if (d instanceof HTMLDetailsElement) {
        d.open = true;
        d.dispatchEvent(new Event('toggle'));
      }
    });
    expect(root.querySelectorAll('.finder-pillars select')).toHaveLength(4);
    expect(root.querySelector('.finder-results')).not.toBeNull();
    expect(problems(root)).toEqual([]);
  });

  it('compare: time rules, luck conventions', async () => {
    compareMode.value = 'rules';
    render(<ComparePage />, root);
    expect(problems(root)).toEqual([]);
    await act(() => {
      compareMode.value = 'luck';
    });
    expect(root.querySelector('table')).not.toBeNull();
    expect(problems(root)).toEqual([]);
  });

  it('compare: family, empty and with a parent and its table', async () => {
    compareMode.value = 'family';
    render(<ComparePage />, root);
    expect(problems(root)).toEqual([]);
    await act(() => {
      addParent('father');
      updateParent('father', { date: '1988-03-04' });
    });
    expect(root.querySelector('fieldset.family-person')).not.toBeNull();
    expect(root.querySelector('table')).not.toBeNull();
    expect(problems(root)).toEqual([]);
  });

  it('compare: partner, empty and with a partner and its tables', async () => {
    compareMode.value = 'partner';
    render(<ComparePage />, root);
    expect(problems(root)).toEqual([]);
    await act(() => {
      addPartner();
      updatePartner({ date: '1988-03-04' });
    });
    expect(root.querySelector('fieldset.partner-person')).not.toBeNull();
    expect(root.querySelector('table.partner-table')).not.toBeNull();
    expect(problems(root)).toEqual([]);
    await act(() => {
      removePartner();
    });
  });

  it('compare: hours, the table and its row headers', () => {
    compareMode.value = 'hours';
    render(<ComparePage />, root);
    expect(root.querySelector('table.hours-table')).not.toBeNull();
    expect(root.querySelectorAll('.hours-table tbody th[scope="row"]')).toHaveLength(13);
    expect(problems(root)).toEqual([]);
  });

  it('the tab buttons say which one is pressed', () => {
    compareMode.value = 'luck';
    render(<ComparePage />, root);
    const pressed = [...root.querySelectorAll('.tabs button')].map((b) =>
      b.getAttribute('aria-pressed'),
    );
    expect(pressed).toEqual(['false', 'true', 'false', 'false', 'false', 'false']);
  });
});
