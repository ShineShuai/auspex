// @vitest-environment jsdom
// B-S21: what the whole-name data says about the name that is typed (not only about suggestions).
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_NAME_SELECTION, GENDER_STRONG, isOtherSexsName } from '../../src/engine/name';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, modules, rules, updateBirth } from '../../src/ui/chartState';
import {
  avoidText,
  nameEvidence,
  nameInput,
  nameSelection,
  suggestGender,
  tableState,
  wholeState,
} from '../../src/ui/nameState';
import { NamePage } from '../../src/ui/pages/NamePage';
import { lang } from '../../src/ui/state';

const sleep = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
async function waitUntil(cond: () => boolean): Promise<void> {
  for (let i = 0; i < 300 && !cond(); i++) await sleep(20);
  expect(cond()).toBe(true);
}
const setGiven = (given: string) =>
  act(() => {
    nameInput.value = { surname: '李', given };
  });

describe('isOtherSexsName: the rule of the suggestions, for one name', () => {
  const use = (g: number) => ({ n: 100, g });

  it('is the 80% rule on both sides, and never for "any"', () => {
    expect(GENDER_STRONG).toBe(60);
    expect(isOtherSexsName(use(-60), 'boy')).toBe(true);
    expect(isOtherSexsName(use(-59), 'boy')).toBe(false);
    expect(isOtherSexsName(use(60), 'girl')).toBe(true);
    expect(isOtherSexsName(use(59), 'girl')).toBe(false);
    expect(isOtherSexsName(use(-100), 'girl')).toBe(false);
    expect(isOtherSexsName(use(100), 'boy')).toBe(false);
    expect(isOtherSexsName(use(-100), 'any')).toBe(false);
    expect(isOtherSexsName(use(100), 'any')).toBe(false);
  });
});

describe('the evidence of the typed name', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
    nameInput.value = { surname: '李', given: '沐宸' };
    avoidText.value = '';
    nameSelection.value = DEFAULT_NAME_SELECTION;
    suggestGender.value = 'auto';
    render(<NamePage />, root);
    await waitUntil(() => tableState.value.status === 'ready');
    await waitUntil(() => wholeState.value.status === 'ready');
  });

  const text = () => root.querySelector('.card .name-total')?.parentElement?.textContent ?? '';
  const warning = () => root.querySelector('.card p.badge.warn')?.textContent ?? null;

  it('a name the data does not hold says so, without a verdict', () => {
    expect(nameEvidence.value).toEqual({ kind: 'none', given: '沐宸' });
    expect(text()).toContain('“沐宸” is not in the Guangdong data');
    expect(text()).toContain('does not make it a bad name');
    expect(warning()).toBeNull();
  });

  it('a name that exists shows its count and the share of its sex; no warning without a chosen sex', async () => {
    await setGiven('子轩');
    expect(nameEvidence.value).toMatchObject({ kind: 'seen', given: '子轩', against: null });
    expect(text()).toContain(
      '“子轩” exists as a whole name: 6400+ people in the Guangdong data, 100% men.',
    );
    expect(warning()).toBeNull();
  });

  it("warns when the chart's sex is the other one: a girl's chart and a men's name", async () => {
    await setGiven('子轩');
    await act(() => updateBirth({ gender: 'f' }));
    expect(nameEvidence.value).toMatchObject({ kind: 'seen', against: 'girl' });
    expect(warning()).toContain('For a girl: at least 80% of the people called “子轩” are men.');
    await act(() => updateBirth({ gender: 'm' }));
    expect(warning()).toBeNull();
  });

  it('a name of women: share in women, warning for a boy; the "Names for" choice decides when it is set', async () => {
    await setGiven('胜男');
    expect(text()).toContain('800+ people in the Guangdong data, 100% women.');
    await act(() => updateBirth({ gender: 'm' }));
    expect(warning()).toContain('For a boy: at least 80% of the people called “胜男” are women.');
    await act(() => {
      suggestGender.value = 'girl'; // the choice wins over the chart
    });
    expect(warning()).toBeNull();
  });

  it('follows the name and the language', async () => {
    await setGiven('子轩');
    await act(() => updateBirth({ gender: 'f' }));
    await act(() => {
      lang.value = 'zh';
    });
    expect(warning()).toContain('女孩用：叫“子轩”的人至少 80% 是男性。');
    expect(text()).toContain('“子轩”是真实存在的名字：广东数据里有 6400 人以上，男 100%。');
    await setGiven('沐宸');
    expect(warning()).toBeNull();
  });

  it('loading says so; with no data nothing is shown', async () => {
    await act(() => {
      wholeState.value = { status: 'loading' };
    });
    expect(text()).toContain('Checking the whole name against real names…');
    await act(() => {
      wholeState.value = { status: 'unavailable' };
    });
    expect(nameEvidence.value).toBeNull();
    expect(text()).not.toContain('Guangdong');
  });
});

describe('a failed load of the whole-name data', () => {
  it('shows nothing, and the next edit of the name loads it again', async () => {
    vi.resetModules();
    let offline = true;
    const actual = await vi.importActual<{ default: unknown }>(
      '../../data/chars-names-whole.json',
    );
    vi.doMock('../../data/chars-names-whole.json', () => {
      if (offline) throw new Error('offline');
      return actual;
    });
    const state = await import('../../src/ui/nameState');
    state.ensureTable();
    await waitUntil(() => state.tableState.value.status === 'ready');
    await waitUntil(() => state.wholeState.value.status === 'unavailable');
    expect(state.nameEvidence.value).toBeNull();

    offline = false;
    state.nameInput.value = { surname: '李', given: '子轩' };
    await waitUntil(() => state.wholeState.value.status === 'ready');
    expect(state.nameEvidence.value).toMatchObject({ kind: 'seen', given: '子轩' });
    vi.doUnmock('../../data/chars-names-whole.json');
  });
});
