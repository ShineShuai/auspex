import { Receipt } from '../components/Receipt';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'receipt',
  order: 90,
  render: ({ a, ev }) => {
    const steps = ev ? ev.order.flatMap((id) => ev.results[id]?.trace ?? []) : [];
    return <Receipt trace={[...a.trace, ...steps]} />;
  },
};
