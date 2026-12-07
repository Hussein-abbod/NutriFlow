import type { FoodSource } from '../../store/textSearchSession';

/** Ids that link each Add Food tab to its panel. */
export const foodSourceTabId = (idPrefix: string, source: FoodSource) =>
  `${idPrefix}-${source}-tab`;
export const foodSourcePanelId = (idPrefix: string, source: FoodSource) =>
  `${idPrefix}-${source}-panel`;
