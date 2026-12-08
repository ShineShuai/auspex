// Messages for: modules. Owner: shared. zh is typed against en: a missing or extra key fails the build.
const en = {
  modulesTitle: 'Analysis modules',
  modRequired: 'Required by {list}',
} as const;

const zh: Record<keyof typeof en, string> = {
  modulesTitle: '分析模块',
  modRequired: '被 {list} 依赖',
};

export const modules = { en, zh };
