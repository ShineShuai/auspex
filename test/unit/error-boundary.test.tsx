// @vitest-environment jsdom
// A part of a page that throws while it renders shows a card and leaves the rest of the page alone.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/ui/app';
import { ErrorBoundary } from '../../src/ui/components/ErrorBoundary';
import { lang, route } from '../../src/ui/state';

const fail = vi.hoisted(() => ({ elements: false, input: false }));
vi.mock('../../src/ui/components/Elements', async (original) => {
  const m = await original<typeof import('../../src/ui/components/Elements')>();
  return {
    ...m,
    Elements: (p: Parameters<typeof m.Elements>[0]) => {
      if (fail.elements) throw new Error('boom in elements');
      return m.Elements(p);
    },
  };
});
vi.mock('../../src/ui/components/InputPanel', async (original) => {
  const m = await original<typeof import('../../src/ui/components/InputPanel')>();
  return {
    ...m,
    InputPanel: () => {
      if (fail.input) throw new Error('boom in input');
      return m.InputPanel();
    },
  };
});

let root: HTMLElement;
const alerts = () => [...root.querySelectorAll('[role="alert"]')];

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  lang.value = 'en';
  route.value = 'chart';
  fail.elements = false;
  fail.input = false;
});
afterEach(() => {
  act(() => render(null, root));
  root.remove();
});

describe('ErrorBoundary', () => {
  it('replaces what throws by a card with the error, and retry renders it again', () => {
    let broken = true;
    const Maybe = () => {
      if (broken) throw new Error('boom');
      return <p id="ok">fine</p>;
    };
    act(() =>
      render(
        <div>
          <ErrorBoundary>
            <Maybe />
          </ErrorBoundary>
          <p id="rest">rest</p>
        </div>,
        root,
      ),
    );
    expect(alerts()).toHaveLength(1);
    expect(alerts()[0]?.textContent).toContain('boom');
    expect(root.querySelector('#rest')).not.toBeNull();
    broken = false;
    act(() => alerts()[0]?.querySelector('button')?.click());
    expect(alerts()).toHaveLength(0);
    expect(root.querySelector('#ok')?.textContent).toBe('fine');
  });
});

describe('the chart page', () => {
  it('shows a failing result card as an error card and keeps the other cards', () => {
    fail.elements = true;
    act(() => render(<App />, root));
    const results = root.querySelector('.chart-area-results');
    expect(results?.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(
      results?.querySelectorAll(':scope > section.card:not([role="alert"])').length,
    ).toBeGreaterThan(5);
    expect(root.querySelector('.chart-area-input')).not.toBeNull();
  });

  it('shows a failing page as an error card under the header and the navigation, and the next route is fine', () => {
    fail.input = true;
    act(() => render(<App />, root));
    expect(root.querySelectorAll('main [role="alert"]')).toHaveLength(1);
    expect(root.querySelectorAll('nav a')).toHaveLength(4);
    expect(root.querySelector('.chart-area-results')).toBeNull();
    act(() => {
      route.value = 'settings';
    });
    expect(alerts()).toHaveLength(0);
    expect(root.querySelector('main')?.textContent?.length).toBeGreaterThan(50);
  });
});
