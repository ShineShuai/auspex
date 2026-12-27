/**
 * State of the name page. The parts live in `name/`: the inputs, the character table, the score, the
 * search and its views, and what is saved with the profile (registered first, so results follow it).
 */
import './name/saved';

export {
  applyFitChoice,
  avoidTerms,
  avoidText,
  chooseReading,
  composing,
  type FitChoice,
  type GenderChoice,
  nameSelection,
  readingChoices,
  resolvedGender,
  setGiven,
  setNameEnabled,
  setNameParam,
  setNameVeto,
  setNameWeight,
  setSurname,
  suggestGender,
  suggestLive,
  suggestOptions,
} from './name/inputs';
export { otherCount, typedListing, typedNumerals } from './name/listing';
export {
  closeMore,
  type MoreItem,
  type MoreKind,
  type MoreView,
  moreView,
  openMore,
  showMore,
} from './name/more';
export { canSuggest } from './name/request';
export { type NameView, nameChart, nameView } from './name/score';
export {
  adoptGiven,
  type CharWish,
  runSuggest,
  type SuggestView,
  suggestNext,
  suggestPrev,
  suggestStale,
  suggestView,
  wishChar,
} from './name/search';
export { ensureTable, sparedTerms, type TableState, tableState } from './name/table';
export {
  checkWholeName,
  type NameEvidence,
  nameEvidence,
  savesData,
  type WholeState,
  wholeState,
} from './name/wholeNames';
// The name itself and its share state are eager (share.ts); this file loads with the page.
export { nameInput } from './share';
