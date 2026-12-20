/** Runs name suggestions off the main thread. The page sends the character document once (`init`). */
import { type CharTable, createCharTable } from '../engine/name/chars';
import { suggestAlternatives, suggestMore, suggestNames } from '../engine/name/suggest';
import { parseWholeNames, type WholeNames } from '../engine/name/whole';
import type { WorkerRequest, WorkerResponse } from './protocol';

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
    if (msg.type === 'more') {
      const result = suggestMore(table, msg.req, msg.query, names);
      scope.postMessage({ type: 'more', id: msg.id, result, ms: performance.now() - t0 });
    } else if (msg.type === 'alternatives') {
      const result = suggestAlternatives(table, msg.req, msg.query, names);
      scope.postMessage({ type: 'alternatives', id: msg.id, result, ms: performance.now() - t0 });
    } else {
      const result = suggestNames(table, msg.req, names);
      scope.postMessage({ type: 'result', id: msg.id, result, ms: performance.now() - t0 });
    }
  } catch (err) {
    scope.postMessage({
      type: 'error',
      id: msg.id,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
