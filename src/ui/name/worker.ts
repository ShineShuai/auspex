import type { CharTable, WholeNames, WholeNamesDoc } from '../../engine/name';
import type { Answer, Job, WorkerRequest, WorkerResponse } from '../../worker/protocol';
import { runJob } from '../../worker/run';
import type { Loaded } from './table';

let worker: Worker | null = null;
let workerReady: Promise<void> | null = null;
let workerTable: CharTable | null = null;
let workerNames: WholeNamesDoc | null = null;
let nextId = 1;
export const nextJobId = (): number => nextId++;

/** Forget the worker (it failed or died): the next search starts a new one and sends the data again. */
function dropWorker(): void {
  worker?.terminate();
  worker = null;
  workerReady = null;
  workerTable = null;
}

function getWorker({ doc, elements, table }: Loaded): { worker: Worker; ready: Promise<void> } {
  if (!worker || !workerReady) {
    const w = new Worker(new URL('../../worker/suggest.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker = w;
    workerReady = new Promise<void>((resolve, reject) => {
      const fail = (message: string): void => {
        w.removeEventListener('message', onMessage);
        w.removeEventListener('error', onError);
        if (worker === w) dropWorker(); // a failed start must not stay cached: Retry has to work
        reject(new Error(message));
      };
      const onMessage = (e: MessageEvent<WorkerResponse>) => {
        if (e.data.type === 'ready') {
          w.removeEventListener('message', onMessage);
          w.removeEventListener('error', onError);
          resolve();
        } else if (e.data.type === 'error' && e.data.id === 0) fail(e.data.message);
      };
      const onError = (e: ErrorEvent) => fail(e.message || 'the suggest worker did not start');
      w.addEventListener('message', onMessage);
      w.addEventListener('error', onError);
    });
    workerReady.catch(() => undefined); // the search that waits on it reports the failure
    workerTable = null;
    workerNames = null;
  }
  // The data grows when a rare character is typed. Messages are handled in order, so a new `init`
  // reaches the worker before the next request, and a search already running is not disturbed.
  if (workerTable !== table) {
    workerTable = table;
    worker.postMessage({ type: 'init', doc, elements } satisfies WorkerRequest);
  }
  return { worker, ready: workerReady };
}

/** The names of one job: from the worker, or computed here where there is no `Worker` (tests, old browsers). */
export async function run<J extends Job>(
  loaded: Loaded,
  job: J,
  evidence: { doc: WholeNamesDoc; names: WholeNames } | null,
): Promise<{ result: Answer<J>; ms: number }> {
  if (typeof Worker !== 'undefined') return inWorker(loaded, job, evidence?.doc ?? null);
  await new Promise((r) => setTimeout(r, 0)); // let the "searching" state render first
  const t0 = performance.now();
  return { result: runJob(loaded.table, evidence?.names, job), ms: performance.now() - t0 };
}

function inWorker<J extends Job>(
  loaded: Loaded,
  req: J,
  names: WholeNamesDoc | null,
): Promise<{ result: Answer<J>; ms: number }> {
  const { worker: w, ready } = getWorker(loaded);
  if (names && workerNames !== names) {
    workerNames = names;
    w.postMessage({ type: 'names', doc: names } satisfies WorkerRequest); // handled before the request
  }
  return ready.then(
    () =>
      new Promise((resolve, reject) => {
        const done = (): void => {
          w.removeEventListener('message', onMessage);
          w.removeEventListener('error', onError);
        };
        const onMessage = (e: MessageEvent<WorkerResponse>) => {
          const m = e.data;
          if (m.type === 'ready' || m.id !== req.id) return;
          done();
          if (m.type === 'error') reject(new Error(m.message));
          else resolve({ result: m.result as Answer<J>, ms: m.ms });
        };
        // A worker that dies mid-search would leave the page "searching" for ever.
        const onError = (e: ErrorEvent) => {
          done();
          if (worker === w) dropWorker();
          reject(new Error(e.message || 'the suggest worker stopped'));
        };
        w.addEventListener('message', onMessage);
        w.addEventListener('error', onError);
        w.postMessage(req);
      }),
  );
}
