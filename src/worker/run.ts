import type { CharTable } from '../engine/name/chars';
import { suggestAlternatives, suggestMore, suggestNames } from '../engine/name/suggest';
import type { WholeNames } from '../engine/name/whole';
import type { Answer, Job } from './protocol';

/** Answers one job. The worker and the page (where there is no `Worker`) both call this. */
export function runJob<J extends Job>(
  table: CharTable,
  names: WholeNames | undefined,
  job: J,
): Answer<J> {
  const answer =
    job.type === 'suggest'
      ? suggestNames(table, job.req, names)
      : job.type === 'more'
        ? suggestMore(table, job.req, job.query, names)
        : suggestAlternatives(table, job.req, job.query, names);
  return answer as Answer<J>;
}
