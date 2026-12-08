import { ChartTable } from '../components/ChartTable';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'chart-table',
  order: 10,
  render: ({ a }) => (
    <ChartTable pillars={a.result.pillars} hourKnown={a.hourKnown} uncertain={a.uncertain} />
  ),
};
