// The worker's message handling, run without a real Worker: `self` is stubbed before the module loads.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import chars from '../../data/chars.json';
import whole from '../../data/chars-names-whole.json';
import {
  type CharDoc,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type WholeNamesDoc,
} from '../../src/engine/name';
import type { WorkerRequest, WorkerResponse } from '../../src/worker/protocol';

const posted: WorkerResponse[] = [];
const stub = {
  postMessage: (m: WorkerResponse) => void posted.push(m),
  onmessage: null as null | ((e: { data: WorkerRequest }) => void),
};
const send = (data: WorkerRequest) => stub.onmessage?.({ data });
const request = (surname: string, id = 1): WorkerRequest => ({
  type: 'suggest',
  id,
  req: {
    surname,
    chart: { useful: [1, 2], avoid: [4], needs: [1], weighted: [3, 1, 2, 2, 2] },
    avoid: [],
    selection: DEFAULT_NAME_SELECTION,
    options: { ...DEFAULT_SUGGEST, poolSize: 30, count: 3 },
  },
});

beforeAll(async () => {
  vi.stubGlobal('self', stub);
  await import('../../src/worker/suggest.worker');
});

describe('suggest worker protocol', () => {
  it('reports an error for a request that arrives before the table', () => {
    send(request('李', 7));
    expect(posted.at(-1)).toEqual({
      type: 'error',
      id: 7,
      message: 'character table not initialised',
    });
  });

  it('acknowledges the table, then answers a request with the best names and the time taken', () => {
    send({ type: 'init', doc: chars as unknown as CharDoc });
    expect(posted.at(-1)).toEqual({ type: 'ready' });
    send(request('李', 8));
    const reply = posted.at(-1);
    expect(reply?.type).toBe('result');
    if (reply?.type !== 'result') return;
    expect(reply.id).toBe(8);
    expect(reply.result.candidates).toHaveLength(3);
    expect(reply.result.pool).toBe(30);
    expect(reply.ms).toBeGreaterThanOrEqual(0);
  });

  it('answers an unusable surname with an empty result, not an error', () => {
    send(request('', 9));
    const reply = posted.at(-1);
    expect(reply).toMatchObject({ type: 'result', id: 9 });
    if (reply?.type === 'result')
      expect(reply.result).toEqual({
        candidates: [],
        pool: 0,
        evaluated: 0,
        top: null,
        ties: 0,
        evidence: false,
        left: 0,
        hidden: 0,
      });
  });

  it('takes the whole-name table in a message of its own, without an answer, and uses it from then on', () => {
    const before = posted.length;
    send({ type: 'names', doc: whole as unknown as WholeNamesDoc });
    expect(posted).toHaveLength(before); // no reply to a `names` message
    send(request('王', 10));
    const reply = posted.at(-1);
    expect(reply).toMatchObject({ type: 'result', id: 10 });
    if (reply?.type !== 'result') return;
    expect(reply.result.evidence).toBe(true);
    expect(reply.result.candidates.some((c) => c.use && c.use.n >= 50)).toBe(true);
  });

  it('answers a request for more names of a search, and for another character of a name', () => {
    const base = request('李', 20);
    if (base.type !== 'suggest') throw new Error('request');
    send(base);
    send({ type: 'more', id: 21, req: base.req, query: { contains: '炎', skip: [], count: 4 } });
    const more = posted.at(-1);
    expect(more?.type).toBe('more');
    if (more?.type !== 'more') return;
    expect(more.id).toBe(21);
    expect(more.result.candidates.every((c) => c.given.includes('炎'))).toBe(true);
    send({
      type: 'alternatives',
      id: 22,
      req: base.req,
      query: { given: '炎垚', index: 1, skip: [], count: 5 },
    });
    const alt = posted.at(-1);
    expect(alt?.type).toBe('alternatives');
    if (alt?.type !== 'alternatives') return;
    expect(alt.id).toBe(22);
    expect(alt.result.candidates).toHaveLength(5);
    expect(
      alt.result.candidates.every((c) => c.given.startsWith('炎') && c.given !== '炎垚'),
    ).toBe(true);
  });
});
