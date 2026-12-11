import { elementFitModule } from './modules/elementFit';
import { tabooModule } from './modules/taboo';
import { wugeModule } from './modules/wuge';
import { yinlvModule } from './modules/yinlv';
import { createNameRegistry, type NameSelection } from './registry';

export * from './chars';
export * from './chart';
export * from './modules/elementFit';
export * from './modules/taboo';
export * from './modules/wuge';
export * from './modules/yinlv';
export * from './pinyin';
export * from './registry';
export * from './types';

export const nameRegistry = createNameRegistry([
  elementFitModule,
  yinlvModule,
  tabooModule,
  wugeModule,
]);
export const scoreName = nameRegistry.scoreName;

/** 三才五格 is opt-in: not in the default selection. */
export const DEFAULT_NAME_SELECTION: NameSelection = {
  enabled: ['element-fit', 'yinlv', 'taboo'],
  weights: {},
  params: {},
  veto: 'flag',
};
