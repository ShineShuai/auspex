import type { ComponentType } from 'preact';
import type { Route } from '../state';
import { ChartPage } from './ChartPage';
import { ComparePage } from './ComparePage';
import { LearnPage } from './LearnPage';
import { NamePage } from './NamePage';
import { RulesPage } from './RulesPage';

/** One page component per route. A page's file is edited only by its owner (docs/ownership.json). */
export const PAGES: Record<Route, ComponentType> = {
  chart: ChartPage,
  name: NamePage,
  compare: ComparePage,
  rules: RulesPage,
  learn: LearnPage,
};
