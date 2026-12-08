import type { TallyValue } from '../../engine/modules';
import { Elements } from '../components/Elements';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'elements',
  order: 20,
  render: ({ val }) => {
    const tally = val<TallyValue>('tally');
    return tally ? <Elements tally={tally} /> : null;
  },
};
