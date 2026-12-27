import { signal } from '@preact/signals';

/**
 * The service worker (tools/service-worker.template.js) saves the files of a build so that the app works offline. Two
 * things are worth telling the user: the first install ("saved for offline use") and a newer build that waits for them
 * ("reload to update"). A page that is open keeps the files it was loaded with until the user chooses to reload.
 */

/** A new build is installed and waits. */
export const updateReady = signal(false);
/** The files are saved for offline use (said once, after the first install). */
export const offlineReady = signal(false);

/** Set in the storage of a page, it keeps the worker off: the browser checks of the project use it. */
export const SW_OFF_KEY = 'auspex.nosw';

interface WorkerLike {
  state: string;
  addEventListener(type: 'statechange', listener: () => void): void;
  postMessage(message: unknown): void;
}
export interface RegistrationLike {
  waiting: WorkerLike | null;
  installing: WorkerLike | null;
  addEventListener(type: 'updatefound', listener: () => void): void;
}
export interface ContainerLike {
  controller: unknown;
  addEventListener(
    type: 'controllerchange',
    listener: () => void,
    options?: { once: boolean },
  ): void;
}

let current: RegistrationLike | null = null;

/** Follows a registration: a worker that is installed while another controls the page is an update, else the first install. */
export function watchRegistration(reg: RegistrationLike, container: ContainerLike): void {
  current = reg;
  const track = (worker: WorkerLike) =>
    worker.addEventListener('statechange', () => {
      if (worker.state !== 'installed') return;
      if (container.controller) updateReady.value = true;
      else offlineReady.value = true;
    });
  if (reg.waiting && container.controller) updateReady.value = true;
  if (reg.installing) track(reg.installing);
  reg.addEventListener('updatefound', () => {
    if (reg.installing) track(reg.installing);
  });
}

/** Lets the waiting worker take over, and reloads when it has. With nothing waiting it only reloads. */
export function applyUpdate(
  container: ContainerLike = navigator.serviceWorker,
  reload: () => void = () => location.reload(),
): void {
  const waiting = current?.waiting;
  if (!waiting) {
    reload();
    return;
  }
  container.addEventListener('controllerchange', reload, { once: true });
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

/** Registers the worker once the page has loaded (the first visit has better things to fetch first). Production only. */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  try {
    if (localStorage.getItem(SW_OFF_KEY)) return;
  } catch {
    // storage is blocked: the worker does not need it
  }
  const start = () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        watchRegistration(reg, navigator.serviceWorker);
        // A page that stays open for days (an installed app) asks for a newer build when it comes back to the front.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') void reg.update().catch(() => undefined);
        });
      })
      .catch(() => undefined);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
