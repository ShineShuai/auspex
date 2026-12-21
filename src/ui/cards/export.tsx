import { ExportCard } from '../components/ExportCard';
import type { CardDef } from './types';

export const card: CardDef = {
  id: 'export',
  order: 95,
  render: (c) => <ExportCard {...c} />,
};
