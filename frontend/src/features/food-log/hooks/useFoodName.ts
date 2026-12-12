import { useCallback } from 'react';
import { useLanguageStore } from '@/lib/i18n';
import { displayFoodName, type NamedFood } from '../model/foodName';

/** Names foods in the current language: `const foodName = useFoodName(); foodName(item)`. */
export function useFoodName(): (food: NamedFood) => string {
  const language = useLanguageStore((state) => state.language);
  return useCallback((food: NamedFood) => displayFoodName(food, language), [language]);
}
