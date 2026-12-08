import type { LuckValue } from '../../engine/modules';
import { Luck, LuckHint } from '../components/Luck';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'luck',
  order: 60,
  render: ({ ev, val }) => {
    const luck = val<LuckValue>('luck');
    if (luck) return <Luck v={luck} />;
    return ev?.order.includes('luck') ? <LuckHint /> : null; // enabled but unavailable: say why
  },
};
