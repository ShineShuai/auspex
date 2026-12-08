import type { StrengthValue } from '../../engine/modules';
import { hourSpread, spread } from '../chartState';
import { Strength } from '../components/Strength';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'strength',
  order: 30,
  render: ({ val }) => {
    const s = val<StrengthValue>('strength');
    return s ? <Strength s={s} spread={spread.value} range={hourSpread.value} /> : null;
  },
};
