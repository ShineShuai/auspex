/** Runs name suggestions off the main thread. The page sends the character document once (`init`). */
import { type CharTable, createCharTable } from '../engine/name/chars';
import { parseWholeNames, type WholeNames } from '../engine/name/whole';
import type { WorkerRequest, WorkerResponse } from './protocol';
import { runJob } from './run';

// `self` is typed as a Window in the DOM library; a dedicated worker's postMessage takes one argument.
const scope = self as unknown as {
  postMessage(message: WorkerResponse): void;
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null;
};

let table: CharTable | null = null;
let names: WholeNames | undefined;

scope.onmessage = (e) => {
  const msg = e.data;
  if (msg.type === 'init') {
    try {
      table = createCharTable(msg.doc, msg.elements);
      scope.postMessage({ type: 'ready' });
    } catch (err) {
      // id 0 is the init: the page rejects its wait for `ready` instead of waiting for ever
      scope.postMessage({
        type: 'error',
        id: 0,
        message: err instanceof Error ? err.message : String(err),
      });
    }
    return;
  }
  if (msg.type === 'names') {
    names = parseWholeNames(msg.doc);
    return;
  }
  try {
    if (!table) throw new Error('character table not initialised');
    const t0 = performance.now();
    const result = runJob(table, names, msg);
    // a request answers under its own type, except that a `suggest` is answered with a `result`
    const type = msg.type === 'suggest' ? 'result' : msg.type;
    scope.postMessage({ type, id: msg.id, result, ms: performance.now() - t0 } as WorkerResponse);
  } catch (err) {
    scope.postMessage({
      type: 'error',
      id: msg.id,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
