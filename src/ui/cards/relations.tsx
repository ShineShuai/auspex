import type { Relation } from '../../engine/modules';
import { Relations } from '../components/Relations';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'relations',
  order: 50,
  render: ({ a, val }) => {
    const relations = val<Relation[]>('relations');
    return relations ? <Relations relations={relations} pillars={a.result.pillars} /> : null;
  },
};
