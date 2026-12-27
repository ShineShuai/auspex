// What the page tells about the service worker: saved for offline use, a newer build that waits, and the reload.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyUpdate,
  type ContainerLike,
  offlineReady,
  type RegistrationLike,
  updateReady,
  watchRegistration,
} from '../../src/ui/updateState';

type Listener = () => void;
function fakeWorker(state = 'installing') {
  const listeners: Listener[] = [];
  return {
    state,
    messages: [] as unknown[],
    addEventListener: (_: 'statechange', fn: Listener) => void listeners.push(fn),
    postMessage(m: unknown) {
      this.messages.push(m);
    },
    become(next: string) {
      this.state = next;
      for (const fn of listeners) fn();
    },
  };
}
function fakeRegistration(
  parts: {
    waiting?: ReturnType<typeof fakeWorker>;
    installing?: ReturnType<typeof fakeWorker>;
  } = {},
) {
  const listeners: Listener[] = [];
  const reg = {
    waiting: parts.waiting ?? null,
    installing: parts.installing ?? null,
    addEventListener: (_: 'updatefound', fn: Listener) => void listeners.push(fn),
    found(worker: ReturnType<typeof fakeWorker>) {
      reg.installing = worker;
      for (const fn of listeners) fn();
    },
  };
  return reg;
}
const container = (controller: unknown = null) => {
  const listeners: Listener[] = [];
  const c: ContainerLike & { change(): void } = {
    controller,
    addEventListener: (_: 'controllerchange', fn: Listener) => void listeners.push(fn),
    change: () => {
      for (const fn of listeners) fn();
    },
  };
  return c;
};

describe('watchRegistration', () => {
  beforeEach(() => {
    updateReady.value = false;
    offlineReady.value = false;
  });

  it('says "saved for offline use" when the first worker is installed (no worker controls the page yet)', () => {
    const installing = fakeWorker();
    watchRegistration(fakeRegistration({ installing }) as RegistrationLike, container(null));
    expect(offlineReady.value).toBe(false);
    installing.become('installed');
    expect(offlineReady.value).toBe(true);
    expect(updateReady.value).toBe(false);
  });

  it('says that a new build is ready when a worker is installed while another controls the page', () => {
    const reg = fakeRegistration();
    watchRegistration(reg as RegistrationLike, container({}));
    const next = fakeWorker();
    reg.found(next);
    next.become('installing');
    expect(updateReady.value).toBe(false);
    next.become('installed');
    expect(updateReady.value).toBe(true);
    expect(offlineReady.value).toBe(false);
  });

  it('knows about a build that was already waiting when the page opened', () => {
    watchRegistration(
      fakeRegistration({ waiting: fakeWorker('installed') }) as RegistrationLike,
      container({}),
    );
    expect(updateReady.value).toBe(true);
  });

  it('does not call a waiting worker an update when nothing controls the page (it is the first install)', () => {
    watchRegistration(
      fakeRegistration({ waiting: fakeWorker('installed') }) as RegistrationLike,
      container(null),
    );
    expect(updateReady.value).toBe(false);
  });
});

describe('applyUpdate', () => {
  it('asks the waiting worker to take over, and reloads when it has', () => {
    const waiting = fakeWorker('installed');
    const c = container({});
    watchRegistration(fakeRegistration({ waiting }) as RegistrationLike, c);
    const reload = vi.fn();
    applyUpdate(c, reload);
    expect(waiting.messages).toEqual([{ type: 'SKIP_WAITING' }]);
    expect(reload).not.toHaveBeenCalled(); // not before the new worker controls the page
    c.change();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('only reloads when nothing waits', () => {
    watchRegistration(fakeRegistration() as RegistrationLike, container({}));
    const reload = vi.fn();
    applyUpdate(container({}), reload);
    expect(reload).toHaveBeenCalledOnce();
  });
});
