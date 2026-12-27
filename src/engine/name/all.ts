import { elementFitModule } from './modules/elementFit';
import { tabooModule } from './modules/taboo';
import { wugeModule } from './modules/wuge';
import { yinlvModule } from './modules/yinlv';
import { createNameRegistry } from './registry';

export const nameRegistry = createNameRegistry([
  elementFitModule,
  yinlvModule,
  tabooModule,
  wugeModule,
]);
export const scoreName = nameRegistry.scoreName;
export const scorer = nameRegistry.scorer;
export const traitsFor = nameRegistry.traitsFor;

export { DEFAULT_NAME_SELECTION } from '../nameSelection';
