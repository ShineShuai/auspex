// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

const birth = { date: '1990-01-02', time: '12:00', hourKnown: true, lon: 0, tz: 'UTC' };
const listText = (date: string) =>
  JSON.stringify([{ id: 'a', label: '', data: { birth: { ...birth, date } } }]);
const disk = { text: listText('1990-01-02'), modified: 1 };

vi.mock('../../src/ui/fileStore', () => ({
  recallFile: async () => ({
    name: 'synthetic.json',
    queryPermission: async () => 'granted',
    getFile: async () => ({ lastModified: disk.modified, text: async () => disk.text }),
  }),
  writeFile: async (_: unknown, text: string) => {
    disk.text = text;
    disk.modified++;
  },
}));

it('loads from and saves to the file, and never overwrites a change made elsewhere', async () => {
  localStorage.setItem('auspex.store', 'file');
  const store = await import('../../src/ui/profilesState');
  const chart = await import('../../src/ui/chartState');
  await vi.waitFor(() => expect(store.locked.value).toBe(false));
  expect(chart.birth.value.date).toBe('1990-01-02');

  chart.updateBirth({ date: '1991-03-04' });
  await vi.waitFor(() => expect(disk.text).toContain('1991-03-04'));
  expect(localStorage.getItem('auspex.profiles.v1')).toBeNull();

  Object.assign(disk, { text: listText('2000-05-06'), modified: 99 });
  chart.updateBirth({ date: '1992-07-08' });
  await vi.waitFor(() => expect(chart.birth.value.date).toBe('2000-05-06'));
  expect(disk.text).toContain('2000-05-06');
});
