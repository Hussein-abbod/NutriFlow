import { create } from 'zustand';
import { useSessionStore } from '@/features/auth';
import type { FoodSearchInput } from '../api/useFoodLogQueries';
import type { FoodItem } from '../model/foodItem';

export interface TextSearchSession {
  /** The history entry of the search screen this belongs to (Back returns to the same one). */
  entryKey: string | null;
  search: FoodSearchInput | null;
  selected: FoodItem[];
}

interface TextSearchSessionState extends TextSearchSession {
  setSearch: (entryKey: string, search: FoodSearchInput | null) => void;
  setSelected: (entryKey: string, selected: FoodItem[]) => void;
  /** Review & Confirm edited or removed foods: keep the search screen's picks in step. */
  syncSelected: (selected: FoodItem[]) => void;
  clear: () => void;
}

const EMPTY: TextSearchSession = { entryKey: null, search: null, selected: [] };

/**
 * What the Search Food screen showed: the last search and the foods picked. It survives the
 * trip to Review & Confirm and back; a new visit to the screen (new history entry) starts empty.
 */
export const useTextSearchSession = create<TextSearchSessionState>((set) => ({
  ...EMPTY,
  setSearch: (entryKey, search) =>
    set((state) => (state.entryKey === entryKey ? { search } : { ...EMPTY, entryKey, search })),
  setSelected: (entryKey, selected) =>
    set((state) => (state.entryKey === entryKey ? { selected } : { ...EMPTY, entryKey, selected })),
  syncSelected: (selected) => set((state) => (state.entryKey ? { selected } : state)),
  clear: () => set(EMPTY),
}));

/** The session for one visit of the screen, or an empty one. */
export function useTextSearchSessionFor(entryKey: string): TextSearchSession {
  const session = useTextSearchSession();
  return session.entryKey === entryKey ? session : EMPTY;
}

// A new user must never see the previous user's search.
useSessionStore.subscribe((auth) => {
  if (auth.status === 'anonymous') useTextSearchSession.getState().clear();
});
