// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_NAME_SELECTION, DEFAULT_SUGGEST } from '../../src/engine/name';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, modules, rules } from '../../src/ui/chartState';
import {
  adoptGiven,
  avoidText,
  chooseReading,
  moreView,
  nameInput,
  nameSelection,
  nameView,
  openMore,
  setGiven,
  setNameCombine,
  setSurname,
  suggestGender,
  suggestLive,
  suggestOptions,
  suggestView,
  tableState,
  wishChar,
} from '../../src/ui/nameState';
import { NamePage } from '../../src/ui/pages/NamePage';
import { lang } from '../../src/ui/state';

const sleep = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
async function waitUntil(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 300 && !cond(); i++) await sleep(20);
  expect(cond()).toBe(true);
}
const click = (el: Element | null | undefined) =>
  act(() => {
    (el as HTMLElement).click();
  });
const done = () => {
  const v = suggestView.value;
  if (v.status !== 'done') throw new Error(`view is ${v.status}`);
  return v;
};
/** A list is on screen and no update of it is on the way. */
const updated = () =>
  waitUntil(() => suggestView.value.status === 'done' && !suggestView.value.busy);

// jsdom has no modal dialogs.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open');
};

describe('more names under a suggestion', () => {
  let root: HTMLElement;
  const rows = () => Array.from(root.querySelectorAll('.name-suggest-list > li'));
  const button = (scope: ParentNode, text: string | RegExp) =>
    Array.from(scope.querySelectorAll('button')).find((b) =>
      typeof text === 'string' ? b.textContent === text : text.test(b.textContent ?? ''),
    );
  const search = async () => {
    await click(button(root, /^Suggest/));
    await updated();
  };
  const dialog = () => root.querySelector('dialog');
  /** Clicks a character of a listed name and then a button of its dialog. */
  const pick = async (char: Element | null | undefined, text: string) => {
    await click(char);
    await click(button(dialog() as Element, text));
  };
  const namesWith = (char: Element | null | undefined) =>
    pick(char, `Names with ${char?.textContent}`);
  const stale = () => root.textContent?.includes('The inputs changed since this search');
  const settled = () => waitUntil(() => moreView.value !== null && !moreView.value.busy);
  const names = (scope: ParentNode) =>
    Array.from(scope.querySelectorAll('.name-more-list li strong')).map(
      (e) => e.textContent?.slice(1) ?? '',
    );

  beforeEach(async () => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = { ...DEFAULT_BIRTH, date: '1992-12-29', time: '10:30', gender: 'm' };
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
    nameInput.value = { surname: '李', given: '炎垚' };
    avoidText.value = '';
    nameSelection.value = DEFAULT_NAME_SELECTION;
    suggestOptions.value = { ...DEFAULT_SUGGEST, poolSize: 12, count: 5 };
    suggestGender.value = 'auto';
    suggestView.value = { status: 'idle' };
    suggestLive.value = true;
    moreView.value = null;
    render(<NamePage />, root);
    await waitUntil(() => tableState.value.status === 'ready');
  });
  afterEach(() => render(null, root));

  it('a listed character asks first: cancel, prefer or avoid, then searches again', async () => {
    await search();
    const given = () => done().result.candidates.map((c) => c.given);
    const ch = Array.from(given()[0] ?? '')[0] ?? '';
    const choose = async (text: string) => {
      await pick(button(rows()[0] as Element, ch), text);
      await updated();
    };

    await choose('Cancel');
    expect(dialog()).toBeNull();
    expect([avoidText.value, suggestOptions.value.prefer]).toEqual(['', '']);

    await choose(`Prefer ${ch}`);
    expect(suggestOptions.value.prefer).toBe(ch);
    expect(given().every((g) => g.includes(ch))).toBe(true);

    await click(button(rows()[0] as Element, ch));
    expect(button(dialog() as Element, `Prefer ${ch}`)?.disabled).toBe(true);
    await click(button(dialog() as Element, 'Cancel'));
    await choose(`Avoid ${ch}`);
    expect([avoidText.value, suggestOptions.value.prefer]).toEqual([ch, '']);
    expect(given().length).toBeGreaterThan(0);
    expect(given().some((g) => g.includes(ch))).toBe(false);
  });

  it('a character of a name behind a badge asks too', async () => {
    await search();
    const li = rows().find((r) => r.querySelector('.name-badge')) as HTMLElement;
    await click(li.querySelector('.name-badge'));
    await settled();
    const char = li.querySelector('.name-more-list .name-char');
    const ch = char?.textContent ?? '';
    await pick(char, `Avoid ${ch}`);
    await updated();
    expect(avoidText.value).toBe(ch);
    expect(done().result.candidates.some((c) => c.given.includes(ch))).toBe(false);
  });

  it('an update keeps the list and its open names, without the avoided ones', async () => {
    await search();
    const li = rows().find((r) => r.querySelector('.name-badge')) as HTMLElement;
    await click(li.querySelector('.name-badge'));
    await settled();
    const label = () => root.querySelector('.name-more')?.getAttribute('aria-label');
    const [before, opened] = [label(), names(li)];
    // a character of the first opened name that the row's own name does not have
    const own = li.querySelector('strong')?.textContent ?? '';
    const ch = Array.from(opened[0] ?? '').find((c) => !own.includes(c)) ?? '';
    const char = Array.from(li.querySelectorAll('.name-more-list .name-char')).find(
      (e) => e.textContent === ch,
    );
    await pick(char, `Avoid ${ch}`);
    // still listed, with the names open, while it updates
    expect(done().busy).toBe(true);
    expect(root.querySelector('.name-more-list li')).not.toBeNull();
    await updated();
    expect(label()).toBe(before);
    expect(stale()).toBe(false);
    const left = names(root);
    expect(left.length).toBeGreaterThan(0);
    expect(left.some((g) => g.includes(ch))).toBe(false);
  });

  it('without auto update the list waits for Suggest, then keeps its open names', async () => {
    const label = Array.from(root.querySelectorAll('label')).find((l) =>
      l.textContent?.startsWith('Auto-update'),
    );
    await click(label?.querySelector('input'));
    expect(suggestLive.value).toBe(false);
    await search();
    const first = rows()[0] as HTMLElement;
    const chars = Array.from(first.querySelectorAll('.name-char'));
    const [kept = '', dropped = ''] = chars.map((c) => c.textContent ?? '');
    await namesWith(chars[0]);
    await settled();
    await pick(first.querySelectorAll('.name-char')[1], `Avoid ${dropped}`);
    const listed = done();
    expect(avoidText.value).toBe(dropped);
    expect(stale()).toBe(true);
    expect(listed.busy).toBe(false);
    await search();
    await updated();
    expect(root.querySelector('.name-more')?.getAttribute('aria-label')).toBe(
      `Names with ${kept}`,
    );
    expect(names(root).some((g) => g.includes(dropped))).toBe(false);
  });

  it('edits made while an update runs are all applied', async () => {
    await search();
    const [a = '', b = ''] = Array.from(done().result.candidates[0]?.given ?? '');
    void wishChar(a, 'avoid');
    // by the next timer the update has read its inputs and has not answered yet
    await new Promise((r) => setTimeout(r, 0));
    expect(done().busy).toBe(true);
    void wishChar(b, 'avoid');
    await updated();
    expect(done().result.candidates.some((c) => c.given.includes(a) || c.given.includes(b))).toBe(
      false,
    );
  });

  it('a typed entry updates the list after a pause, on the page on show', async () => {
    await search();
    await click(button(root, 'Next'));
    await waitUntil(() => done().page === 2);
    const [ch = ''] = Array.from(done().result.candidates[0]?.given ?? '');
    await act(() => {
      avoidText.value = ch;
    });
    await waitUntil(() => !done().result.candidates.some((c) => c.given.includes(ch)));
    await updated();
    expect(done().page).toBe(2);
  });

  it('does not flag a typed character that is preferred, avoided itself or by sound', async () => {
    const flagged = () => {
      const view = nameView.value;
      return view.kind === 'ok' && view.report.flags.some((f) => f.id.startsWith('avoid-'));
    };
    for (const [avoid = '', prefer = ''] of [
      ['炎', '炎'],
      ['yan', '炎'],
      ['yan', 'yan2'],
    ]) {
      await act(() => {
        avoidText.value = avoid;
        suggestOptions.value = { ...suggestOptions.value, prefer: '' };
      });
      expect(flagged()).toBe(true);
      await act(() => {
        suggestOptions.value = { ...suggestOptions.value, prefer };
      });
      expect(flagged()).toBe(false);
      expect(root.textContent).toContain(`Preferred, so not avoided: ${prefer}`);
    }
  });

  it('says how many names are not shown although they score as much as the last one', async () => {
    await search();
    const { hidden } = done().result;
    expect(hidden).toBeGreaterThan(0);
    expect(root.textContent).toContain(`${hidden} more names score at least as much`);
  });

  it('"Names with" in the dialog lists them, best first; Close closes the list', async () => {
    await search();
    const li = rows()[0] as HTMLElement;
    const ch = li.querySelector('.name-char')?.textContent ?? '';
    await namesWith(li.querySelector('.name-char'));
    await settled();
    const region = li.querySelector('.name-more') as HTMLElement;
    expect(region.getAttribute('aria-label')).toBe(`Names with ${ch}`);
    const got = names(region);
    expect(got.length).toBe(10);
    expect(got.every((g) => g.includes(ch))).toBe(true);
    // none of them is on the page
    const onPage = rows().map((r) => r.querySelector('strong')?.textContent?.slice(1));
    expect(got.filter((g) => onPage.includes(g))).toEqual([]);
    await click(li.querySelector('.name-char'));
    expect(button(dialog() as Element, `Names with ${ch}`)?.disabled).toBe(true);
    await click(button(dialog() as Element, 'Cancel'));
    await click(button(li, 'Close'));
    expect(li.querySelector('.name-more')).toBeNull();
  });

  it('Show more adds names without repeating one, and Close closes', async () => {
    await search();
    const li = rows()[0] as HTMLElement;
    await namesWith(li.querySelector('.name-char'));
    await settled();
    const first = names(li);
    await click(button(li, /^Show \d+ more/));
    await waitUntil(() => names(li).length > first.length);
    const all = names(li);
    expect(all.length).toBeGreaterThan(first.length);
    expect(new Set(all).size).toBe(all.length);
    await click(button(li, 'Close'));
    expect(li.querySelector('.name-more')).toBeNull();
  });

  it('the badge opens the names with the same score', async () => {
    await search();
    const li = rows().find((r) => r.querySelector('.name-badge')) as HTMLElement;
    expect(li).toBeDefined();
    const total = /\d+\.\d/.exec(li.textContent ?? '')?.[0] ?? '';
    expect(total).not.toBe('');
    await click(li.querySelector('.name-badge'));
    await settled();
    const region = li.querySelector('.name-more') as HTMLElement;
    expect(region.getAttribute('aria-label')).toBe(`Names with the score ${total}`);
    expect(names(region).length).toBeGreaterThan(0);
    for (const item of Array.from(region.querySelectorAll('.name-more-list li'))) {
      expect(item.textContent).toContain(total);
    }
  });

  it('another character for the one that was clicked, with what each is worth against the name now', async () => {
    await search();
    const li = rows()[0] as HTMLElement;
    const chars = Array.from(li.querySelectorAll('.name-char'));
    const ch = chars[1]?.textContent ?? '';
    await namesWith(chars[1]);
    await settled();
    await click(button(li, `Replace ${ch} instead`));
    await settled();
    const region = li.querySelector('.name-more') as HTMLElement;
    expect(region.getAttribute('aria-label')).toContain(`Other characters for ${ch}`);
    expect(region.textContent).toMatch(/now \d+\.\d/);
    const items = Array.from(region.querySelectorAll('.name-more-list li'));
    expect(items.length).toBe(10);
    for (const item of items) {
      expect(item.querySelectorAll('mark')).toHaveLength(1); // the character that takes the place
      expect(item.querySelector('.delta-up, .delta-down')).not.toBeNull();
    }
    // the way back
    await click(button(li, `Names with ${ch}`));
    await settled();
    expect(li.querySelector('.name-more')?.getAttribute('aria-label')).toBe(`Names with ${ch}`);
  });

  it('the name in the form can have one character replaced; Use puts the result into the form', async () => {
    const panel = root.querySelector('.name-form-alt') as HTMLElement;
    expect(panel.textContent).toContain('Another character for the name above');
    await click(button(panel, 'Replace 垚'));
    await settled();
    const region = panel.querySelector('.name-more') as HTMLElement;
    const got = names(region);
    expect(got.length).toBe(10);
    expect(got.every((g) => g.startsWith('炎') && g !== '炎垚')).toBe(true);
    const first = got[0] ?? '';
    await click(button(region.querySelector('.name-more-list li') as HTMLElement, 'Use'));
    expect(nameInput.value.given).toBe(first);
  });

  it('says that the list is old once an input it depends on changes', async () => {
    await search();
    expect(stale()).toBe(false);
    // neither the given name nor its picked reading takes part in a search
    await act(() => {
      adoptGiven('沐宸');
      chooseReading(1, '沐', 'mu');
    });
    expect(stale()).toBe(false);
    await act(() => setSurname('王'));
    expect(stale()).toBe(true);
    await act(() => setSurname('李'));
    expect(stale()).toBe(false);
    await act(() => {
      suggestOptions.value = { ...suggestOptions.value, count: 4 };
    });
    expect(stale()).toBe(true);
    await search();
    await waitUntil(() => stale() === false);
    await act(() => setNameCombine('penalty'));
    expect(stale()).toBe(true);
    await act(() => setNameCombine('mean'));
    await act(() => {
      suggestOptions.value = { ...suggestOptions.value, nameCharsOnly: false };
    });
    expect(stale()).toBe(true);
  });

  it("an update lists the form's alternatives again, without the avoided character", async () => {
    await act(() => openMore('form', { kind: 'replace', given: '炎垚', index: 1 }));
    await settled();
    const [, ch = ''] = Array.from(moreView.value?.items[0]?.given ?? '');
    await act(() => wishChar(ch, 'avoid'));
    const left = moreView.value?.items.map((i) => i.given) ?? [];
    expect(left.length).toBeGreaterThan(0);
    expect(left.some((g) => g.includes(ch))).toBe(false);
  });

  it("closes the form's alternatives when the name they are for changes", async () => {
    await act(() => openMore('form', { kind: 'replace', given: '炎垚', index: 0 }));
    await settled();
    await act(() => setGiven('沐宸'));
    expect(moreView.value).toBeNull();
  });

  it('a new page closes the open view', async () => {
    await search();
    const li = rows()[0] as HTMLElement;
    await namesWith(li.querySelector('.name-char'));
    await settled();
    await click(button(root, 'Next'));
    await waitUntil(() => done().page === 2);
    expect(moreView.value).toBeNull();
    expect(root.querySelector('.name-more')).toBeNull();
  });

  it('preferred characters: every name holds one, the note says so, a character without data is named', async () => {
    const label = Array.from(root.querySelectorAll('label')).find((l) =>
      l.textContent?.startsWith('Preferred characters'),
    );
    const input = label?.querySelector('input') as HTMLInputElement;
    await act(() => {
      input.value = '林々'; // 々 has no data, not even in the extra characters
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(root.textContent).toContain('Names must contain a preferred character');
    expect(root.textContent).toContain('No data for: 々');
    await search();
    const given = rows().map((r) => r.querySelector('strong')?.textContent?.slice(1) ?? '');
    expect(given.length).toBeGreaterThan(0);
    expect(given.every((g) => g.includes('林'))).toBe(true);
  });

  it('each name once: with the option the names behind a badge do not come back on the next page', async () => {
    const pageNames = () =>
      rows().map((r) => r.querySelector('strong')?.textContent?.slice(1) ?? '');
    /** Opens the badge, remembers the names behind it, goes to the next page and returns both. */
    const behindAndNext = async () => {
      await search();
      const li = rows().find((r) => r.querySelector('.name-badge')) as HTMLElement;
      await click(li.querySelector('.name-badge'));
      await settled();
      const behind = names(li);
      expect(behind.length).toBeGreaterThan(0);
      await click(button(root, 'Next'));
      await waitUntil(() => done().page === 2);
      return { behind, next: pageNames() };
    };

    const off = await behindAndNext();
    expect(off.next.filter((n) => off.behind.includes(n)).length).toBeGreaterThan(0); // a reminder

    const label = Array.from(root.querySelectorAll('label')).find((l) =>
      l.textContent?.startsWith('Show each name once'),
    );
    await click(label?.querySelector('input'));
    expect(suggestOptions.value.uniqueNames).toBe(true);
    const on = await behindAndNext();
    expect(on.next).toHaveLength(5);
    expect(on.next.filter((n) => on.behind.includes(n))).toEqual([]);
  });

  it('the number on a badge is the number of names behind it, on a later page too', async () => {
    const behind = async (): Promise<{ n: number; got: number }> => {
      const li = rows().find((r) => r.querySelector('.name-badge')) as HTMLElement;
      const n = Number(
        /\+(\d+) same score/.exec(li.querySelector('.name-badge')?.textContent ?? '')?.[1],
      );
      await click(li.querySelector('.name-badge'));
      await settled();
      for (let i = 0; i < 40 && button(li, /^Show \d+ more/); i++) {
        const before = names(li).length;
        await click(button(li, /^Show \d+ more/));
        await waitUntil(() => names(li).length > before);
      }
      return { n, got: names(li).length };
    };
    await search();
    const first = await behind();
    expect(first.got).toBe(first.n);
    await click(button(root, 'Next'));
    await waitUntil(() => done().page === 2);
    const second = await behind();
    expect(second.n).toBeGreaterThan(0);
    expect(second.got).toBe(second.n);
    await click(button(root, 'Previous')); // the first page's badge counted the names of the second page too
    await waitUntil(() => done().page === 1);
    const back = await behind();
    expect(back.got).toBe(back.n);
  });

  it('one choice of candidates: the names that names use most, the commonest, or the whole standard list', async () => {
    const label = Array.from(root.querySelectorAll('label')).find((l) =>
      l.textContent?.startsWith('Characters to choose from'),
    );
    const select = label?.querySelector('select') as HTMLSelectElement;
    const choose = (value: string) =>
      act(() => {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
    expect(select.value).toBe('names');
    expect(suggestOptions.value).toMatchObject({ nameCharsOnly: true, commonOnly: true });
    expect(root.textContent).toContain('ChineseNames'); // the name database note, for the names choice
    await choose('common');
    expect(suggestOptions.value).toMatchObject({ nameCharsOnly: false, commonOnly: true });
    expect(root.textContent).not.toContain('ChineseNames');
    await choose('all');
    expect(suggestOptions.value).toMatchObject({ nameCharsOnly: false, commonOnly: false });
    expect(select.value).toBe('all');
    await choose('names');
    expect(suggestOptions.value).toMatchObject({ nameCharsOnly: true, commonOnly: true });
  });

  it('speaks Chinese', async () => {
    await search();
    lang.value = 'zh';
    await sleep(0);
    expect(root.textContent).toContain('个同分');
    expect(root.textContent).toContain('个名字的得分不低于本页最后一个名字');
    expect(root.querySelector('.name-form-alt')?.textContent).toContain('上面这个名字的另一个字');
    expect(root.textContent).not.toMatch(/undefined|NaN|\{\w+\}/);
  });
});
