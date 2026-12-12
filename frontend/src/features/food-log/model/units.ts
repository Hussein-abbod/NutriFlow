import { i18n } from '@/lib/i18n';

/** Stored unit (as the catalog writes it, any case) → its name in `common:units`. */
const UNIT_KEYS = {
  g: 'g',
  mg: 'mg',
  ml: 'ml',
  kg: 'kg',
  l: 'l',
  oz: 'oz',
  lb: 'lb',
  cup: 'cup',
  tbsp: 'tbsp',
  tsp: 'tsp',
  slice: 'slice',
  piece: 'piece',
  serving: 'serving',
  bowl: 'bowl',
  egg: 'egg',
  'large egg': 'largeEgg',
  small: 'small',
  medium: 'medium',
  large: 'large',
} as const;

const isKnown = (unit: string): unit is keyof typeof UNIT_KEYS => unit in UNIT_KEYS;

/**
 * A food unit as the user reads it: "cup" is "كوب" in Arabic. The stored value stays as it
 * is; catalog portions without a translation ("1 cup, chopped") are shown as stored.
 */
export function unitLabel(unit: string): string {
  const normalized = unit.trim().toLowerCase();
  return isKnown(normalized) ? i18n.t(`common:units.${UNIT_KEYS[normalized]}`) : unit;
}
