import type { LuckValue } from '../../engine/modules';
import { Luck, LuckHint } from '../components/Luck';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'luck',
  order: 60,
  render: ({ a, ev, val }) => {
    const luck = val<LuckValue>('luck');
    if (luck) {
      const p = a.result.pillars;
      return (
        <Luck
          v={luck}
          natal={a.hourKnown ? [p.year, p.month, p.day, p.hour] : [p.year, p.month, p.day]}
          now={{ ms: Date.now(), offsetMin: -new Date().getTimezoneOffset() }}
        />
      );
    }
    return ev?.order.includes('luck') ? <LuckHint /> : null; // enabled but unavailable: say why
  },
};
