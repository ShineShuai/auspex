import { fuyiModule } from './fuyi';
import { createRegistry, type ModuleSelection } from './registry';
import { strengthModule } from './strength';
import { tallyModule } from './tally';
import { tiaohouModule } from './tiaohou';

export * from './fuyi';
export * from './registry';
export * from './strength';
export * from './tally';
export * from './tiaohou';

export const registry = createRegistry([tallyModule, strengthModule, fuyiModule, tiaohouModule]);
export const evaluate = registry.evaluate;

export const DEFAULT_SELECTION: ModuleSelection = {
  enabled: ['tally', 'strength', 'fuyi', 'tiaohou'],
  params: {},
};
