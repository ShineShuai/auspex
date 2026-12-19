import type { CharDoc } from '../engine/name/chars';
import type { ElementDoc } from '../engine/name/schools';
import type { SuggestRequest, SuggestResult } from '../engine/name/suggest';
import type { WholeNamesDoc } from '../engine/name/whole';

/** Messages between the page and the suggest worker. */
export type WorkerRequest =
  | { type: 'init'; doc: CharDoc; elements?: ElementDoc[] }
  | { type: 'names'; doc: WholeNamesDoc }
  | { type: 'suggest'; id: number; req: SuggestRequest };

export type WorkerResponse =
  | { type: 'ready' }
  | { type: 'result'; id: number; result: SuggestResult; ms: number }
  | { type: 'error'; id: number; message: string };
