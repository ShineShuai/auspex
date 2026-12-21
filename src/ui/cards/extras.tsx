import type { ExtrasValue } from '../../engine/modules';
import { Extras } from '../components/Extras';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'extras',
  order: 15,
  render: ({ a, val }) => {
    const v = val<ExtrasValue>('extras');
    return v ? <Extras v={v} hourKnown={a.hourKnown} /> : null;
  },
};
