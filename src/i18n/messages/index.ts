/**
 * All UI messages, merged from one file per feature (`messages/<feature>.ts`) so that developers
 * working on different features never edit the same file. Each file types `zh` against its own
 * `en`; here the merged key set becomes `MessageKey`. Duplicate keys across files are rejected by
 * `test/unit/messages.test.ts`.
 */

import { chart } from './chart';
import { cities } from './cities';
import { compare } from './compare';
import { core } from './core';
import { exporting } from './export';
import { extras } from './extras';
import { input } from './input';
import { luck } from './luck';
import { lunar } from './lunar';
import { modules } from './modules';
import { name } from './name';
import { profiles } from './profiles';
import { relations } from './relations';
import { rules } from './rules';
import { sensitivity } from './sensitivity';
import { share } from './share';
import { spread } from './spread';
import { suggest } from './suggest';

export const FEATURES = {
  core,
  input,
  rules,
  chart,
  sensitivity,
  share,
  modules,
  extras,
  exporting,
  luck,
  relations,
  spread,
  name,
  suggest,
  cities,
  lunar,
  compare,
  profiles,
};

export const en = {
  ...core.en,
  ...input.en,
  ...rules.en,
  ...chart.en,
  ...sensitivity.en,
  ...share.en,
  ...modules.en,
  ...extras.en,
  ...exporting.en,
  ...luck.en,
  ...relations.en,
  ...spread.en,
  ...name.en,
  ...suggest.en,
  ...cities.en,
  ...lunar.en,
  ...compare.en,
  ...profiles.en,
} as const;

export type MessageKey = keyof typeof en;

export const zh: Record<MessageKey, string> = {
  ...core.zh,
  ...input.zh,
  ...rules.zh,
  ...chart.zh,
  ...sensitivity.zh,
  ...share.zh,
  ...modules.zh,
  ...extras.zh,
  ...exporting.zh,
  ...luck.zh,
  ...relations.zh,
  ...spread.zh,
  ...name.zh,
  ...suggest.zh,
  ...cities.zh,
  ...lunar.zh,
  ...compare.zh,
  ...profiles.zh,
};
