/** Runs name suggestions off the main thread. The page sends the character document once (`init`). */
import { type CharTable, createCharTable } from '../engine/name/chars';
import { suggestNames } from '../engine/name/suggest';
import type { WorkerRequest, WorkerResponse } from './protocol';

// `self` is typed as a Window in the DOM library; a dedicated worker's postMessage takes one argument.
const scope = self as unknown as {
  postMessage(message: WorkerResponse): void;
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null;
};

let table: CharTable | null = null;

scope.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'init') {
    table = createCharTable(msg.doc, msg.elements);
    scope.postMessage({ type: 'ready' });
    return;
  }
  try {
    if (!table) throw new Error('character table not initialised');
    const t0 = performance.now();
    const result = suggestNames(table, msg.req);
    scope.postMessage({ type: 'result', id: msg.id, result, ms: performance.now() - t0 });
  } catch (err) {
    scope.postMessage({
      type: 'error',
      id: msg.id,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
