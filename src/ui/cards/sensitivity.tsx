import { Sensitivity } from '../components/Sensitivity';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'sensitivity',
  order: 70,
  render: ({ a }) => <Sensitivity a={a} />,
};
