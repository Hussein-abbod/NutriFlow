/**
 * Food-log limits. Mirror backend/app/schemas/food_log.py and
 * backend/app/utils/image_validation.py; keep both in sync.
 */
export const FOOD_LIMITS = {
  textQueryMax: 500,
  /** Catalog search results per page (backend TEXT_SEARCH_PAGE_SIZE). */
  searchPageSize: 10,
  /** Furthest page a search can scroll to (backend TEXT_SEARCH_OFFSET_MAX). */
  searchOffsetMax: 500,
  /** EAN-8 / UPC-E (8), UPC-A (12), EAN-13 (13) and GTIN-14 (14). */
  barcodePattern: /^\d{8,14}$/,
  /** Smallest amount (portions keep 2 decimals; the backend requires > 0). */
  quantityMin: 0.01,
  quantityMax: 10_000,
  /** Largest portion in grams; keeps every scaled nutrient inside the backend ranges. */
  portionGramsMax: 10_000,
  maxItemsPerLog: 50,
  /** How many recently logged foods the Recent tab shows (backend allows up to 50). */
  recentFoods: 30,
} as const;

/** The user's own foods. Mirror backend/app/schemas/custom_food.py; keep both in sync. */
export const CUSTOM_FOOD_LIMITS = {
  nameMax: 100,
  servingGramsMax: 5_000,
  caloriesMax: 10_000,
  macroGramsMax: 1_000,
  /** Recipes: catalog foods in one recipe, grams of one ingredient. */
  ingredientsMax: 30,
  ingredientGramsMax: 5_000,
} as const;

export const IMAGE_LIMITS = {
  acceptedTypes: ['image/jpeg', 'image/png', 'image/webp'] as const,
  /** Size of the photo the user picks; it is compressed well below the upload limit. */
  maxSourceBytes: 20 * 1024 * 1024,
  /** Backend upload limit (MAX_IMAGE_BYTES). */
  maxUploadBytes: 5 * 1024 * 1024,
  /** Flutter `pickImage(maxWidth: 1024, imageQuality: 80)`. */
  maxDimension: 1024,
  jpegQuality: 0.8,
} as const;
