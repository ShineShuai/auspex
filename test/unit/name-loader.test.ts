import { describe, expect, it } from 'vitest';
import { type CharDoc, createCharLoader } from '../../src/engine/name';

const doc: CharDoc = { c: '甲', k: [5], m: [5], r: [102], p: ['jiǎ'], er: [-1], et: [-1] };

describe('createCharLoader', () => {
  it('imports the document once and shares the result', async () => {
    let calls = 0;
    const loader = createCharLoader(async () => {
      calls++;
      return doc;
    });
    const [a, b] = await Promise.all([loader.load(), loader.load()]);
    expect(await loader.load()).toBe(a);
    expect(b).toBe(a);
    expect(calls).toBe(1);
    expect(a.doc).toBe(doc);
    expect(a.table.get('甲')?.kangxi).toBe(5);
  });

  it('forgets a failed load, so a retry can succeed', async () => {
    let calls = 0;
    const loader = createCharLoader(async () => {
      calls++;
      if (calls === 1) throw new Error('chunk failed to load');
      return doc;
    });
    await expect(loader.load()).rejects.toThrow('chunk failed');
    await Promise.resolve(); // let the cache reset run
    expect((await loader.load()).table.size).toBe(1);
    expect(calls).toBe(2);
  });
});
