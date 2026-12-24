import type { CharDoc } from '../engine/name/chars';
import type { ElementDoc } from '../engine/name/schools';
import type {
  AltQuery,
  AltResult,
  MoreQuery,
  MoreResult,
  SuggestRequest,
  SuggestResult,
} from '../engine/name/suggest';
import type { WholeNamesDoc } from '../engine/name/whole';

/** Messages between the page and the suggest worker. */
export type WorkerRequest =
  | { type: 'init'; doc: CharDoc; elements?: ElementDoc[] }
  | { type: 'names'; doc: WholeNamesDoc }
  | { type: 'suggest'; id: number; req: SuggestRequest }
  | { type: 'more'; id: number; req: SuggestRequest; query: MoreQuery }
  | { type: 'alternatives'; id: number; req: SuggestRequest; query: AltQuery };

/** A request that asks for names (all but `init` and `names`). */
export type Job = Extract<WorkerRequest, { id: number }>;
/** What a job answers with. */
export type Answer<J extends Job> = J extends { type: 'suggest' }
  ? SuggestResult
  : J extends { type: 'more' }
    ? MoreResult
    : AltResult;

export type WorkerResponse =
  | { type: 'ready' }
  | { type: 'result'; id: number; result: SuggestResult; ms: number }
  | { type: 'more'; id: number; result: MoreResult; ms: number }
  | { type: 'alternatives'; id: number; result: AltResult; ms: number }
  | { type: 'error'; id: number; message: string };
