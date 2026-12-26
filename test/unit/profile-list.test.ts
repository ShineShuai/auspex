import { describe, expect, it } from 'vitest';
import { readable, salvage } from '../../src/ui/profileList';
import { isSealed } from '../../src/ui/vault';

const entry = (id: string, surname: string) =>
  JSON.stringify({ id, label: id, data: { name: { surname, given: '一' } } });
const TWO = `[${entry('a', '李')},${entry('b', '王')}]`;
const ids = (text: string) => salvage(text).map((s) => s.profile.id);

describe('what can be read from a damaged profile list', () => {
  it.each([
    ['two sync versions joined', TWO + TWO],
    ['conflict markers', `<<<<<<< mine\n${TWO}\n=======\n${TWO}\n>>>>>>> theirs`],
    ['zero bytes after it', `${TWO}\0\0\0`],
    ['a trailing comma', TWO.replace(/]$/, ',]')],
    ['a lost last bracket, re-indented', JSON.stringify(JSON.parse(TWO), null, 2).slice(0, -1)],
  ])('keeps both profiles through %s', (_, text) => {
    expect(ids(text)).toEqual(['a', 'b']);
  });

  it('keeps the start of a cut entry and says so in its label', () => {
    const cut = TWO.slice(0, TWO.lastIndexOf('"given"'));
    expect(readable(cut, '(cut)').map((p) => p.label)).toEqual(['a', 'b (cut)']);
  });

  it('loses only the entry with a typographic quote in it', () => {
    expect(ids(TWO.replace('"b"', '“b”'))).toEqual(['a']);
  });

  it('does not depend on the key order of a list that parses', () => {
    expect(ids('[{"data":{},"id":"a"},{"id":2,"data":{}}]')).toEqual(['a', 'recovered-1']);
  });

  it('keeps two different versions of one profile', () => {
    expect(ids(`[${entry('a', '李')}][${entry('a', '王')}]`)).toEqual(['a', 'a-2']);
  });

  it('still knows a re-indented encrypted file', () => {
    expect(isSealed('{\n  "vault": 1,\n  "data": ""\n}')).toBe(true);
  });
});
