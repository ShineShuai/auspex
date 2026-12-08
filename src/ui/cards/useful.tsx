import type { FuyiValue, TiaohouValue } from '../../engine/modules';
import { Useful } from '../components/Useful';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'useful',
  order: 40,
  render: ({ val }) => {
    const fuyi = val<FuyiValue>('fuyi');
    const tiaohou = val<TiaohouValue>('tiaohou');
    return fuyi || tiaohou ? <Useful fuyi={fuyi} tiaohou={tiaohou} /> : null;
  },
};
