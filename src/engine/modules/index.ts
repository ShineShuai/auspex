import type { ModuleSelection } from './registry';

export * from './all';
export * from './extras';
export * from './fuyi';
export * from './luck';
export * from './registry';
export * from './relations';
export * from './spread';
export * from './strength';
export * from './tally';
export * from './tiaohou';

/** Whether 半合 counts: the relations setting, which the luck, month and partner views follow too. */
export const halfCombineOn = ({ enabled, params }: ModuleSelection): boolean =>
  !enabled.includes('relations') || params.relations?.half !== false;
