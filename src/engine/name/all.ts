import { elementFitModule } from './modules/elementFit';
import { tabooModule } from './modules/taboo';
import { wugeModule } from './modules/wuge';
import { yinlvModule } from './modules/yinlv';
import { createNameRegistry, type NameSelection } from './registry';

export const nameRegistry = createNameRegistry([
  elementFitModule,
  yinlvModule,
  tabooModule,
  wugeModule,
]);
export const scoreName = nameRegistry.scoreName;
export const scorer = nameRegistry.scorer;
export const traitsFor = nameRegistry.traitsFor;

/** 三才五格 is opt-in: not in the default selection. */
export const DEFAULT_NAME_SELECTION: NameSelection = {
  enabled: ['element-fit', 'yinlv', 'taboo'],
  weights: {},
  params: {},
  veto: 'flag',
};
