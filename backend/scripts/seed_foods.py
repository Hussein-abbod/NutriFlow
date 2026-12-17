"""
Download, clean, deduplicate, and seed verified USDA datasets (Foundation Foods +
SR Legacy) and optional custom CSV files into NutriFlow's `foods` + `food_portions` tables.

Usage (from `backend/`):
    venv\\Scripts\\python -m scripts.seed_foods
    venv\\Scripts\\python -m scripts.seed_foods --custom data/custom_foods.example.csv
"""

import argparse
import csv
import json
import logging
from pathlib import Path
import re
import zipfile

import httpx
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.food import Food, FoodPortion
from app.utils.food_cleaner import (
    CleanedFood,
    CleanedPortion,
    build_search_text,
    clean_usda_food,
    extract_clean_portions,
)

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger("seed_foods")

FDC_BASE = "https://fdc.nal.usda.gov/fdc-datasets"
FDC_DOWNLOAD_PAGE = "https://fdc.nal.usda.gov/download-datasets.html"
DEFAULT_FOUNDATION_ZIP = "FoodData_Central_foundation_food_json_2026-10-29.zip"
DEFAULT_SR_LEGACY_ZIP = "FoodData_Central_sr_legacy_food_json_2018-04.zip"
RAW_DIR = Path(__file__).resolve().parent.parent / "data" / "raw"
BATCH_SIZE = 500


def _discover_zip_names() -> tuple[str, str]:
    """Check the official USDA page for the latest Foundation JSON zip; fallback to pinned."""
    try:
        resp = httpx.get(FDC_DOWNLOAD_PAGE, follow_redirects=True, timeout=15.0)
        if resp.status_code == 200:
            found = re.findall(r"FoodData_Central_foundation_food_json_[0-9-]+\.zip", resp.text)
            sr = re.findall(r"FoodData_Central_sr_legacy_food_json_[0-9-]+\.zip", resp.text)
            return (
                sorted(set(found))[-1] if found else DEFAULT_FOUNDATION_ZIP,
                sorted(set(sr))[-1] if sr else DEFAULT_SR_LEGACY_ZIP,
            )
    except httpx.HTTPError:
        pass
    return DEFAULT_FOUNDATION_ZIP, DEFAULT_SR_LEGACY_ZIP


def _ensure_zip(zip_name: str, raw_dir: Path) -> Path:
    raw_dir.mkdir(parents=True, exist_ok=True)
    target = raw_dir / zip_name
    if target.exists() and target.stat().st_size > 100_000:
        logger.info("Using cached archive: %s", target.name)
        return target

    url = f"{FDC_BASE}/{zip_name}"
    logger.info("Downloading %s ...", url)
    with httpx.stream("GET", url, follow_redirects=True, timeout=120.0) as resp:
        resp.raise_for_status()
        with target.open("wb") as out:
            for chunk in resp.iter_bytes(chunk_size=65_536):
                out.write(chunk)
    logger.info("Saved %s (%.1f MB)", target.name, target.stat().st_size / (1024 * 1024))
    return target


def _load_usda_zip(zip_path: Path, root_key: str, source: str) -> list[CleanedFood]:
    with zipfile.ZipFile(zip_path, "r") as zf:
        json_names = [n for n in zf.namelist() if n.endswith(".json")]
        if not json_names:
            raise RuntimeError(f"No JSON file found inside {zip_path}")
        with zf.open(json_names[0]) as jf:
            payload = json.load(jf)

    raw_items = payload.get(root_key) or []
    cleaned: list[CleanedFood] = []
    for raw in raw_items:
        item = clean_usda_food(raw, source=source)
        if item is not None:
            cleaned.append(item)
    logger.info(
        "%s: kept %d verified foods out of %d raw entries",
        source,
        len(cleaned),
        len(raw_items),
    )
    return cleaned


def merge_and_deduplicate(
    foundation: list[CleanedFood], sr_legacy: list[CleanedFood]
) -> list[CleanedFood]:
    """Prefer Foundation Foods on exact name match while preserving extra SR Legacy portions."""
    by_name: dict[str, CleanedFood] = {}
    for item in foundation:
        by_name[item.name.lower()] = item

    for item in sr_legacy:
        key = item.name.lower()
        existing = by_name.get(key)
        if existing is None:
            by_name[key] = item
        else:
            known_units = {p.unit_name for p in existing.portions}
            for portion in item.portions:
                if portion.unit_name not in known_units:
                    existing.portions.append(portion)
                    known_units.add(portion.unit_name)
            existing.is_primary = existing.is_primary or item.is_primary
    return list(by_name.values())


def load_custom_csv(csv_path: Path) -> list[CleanedFood]:
    """Load custom/regional foods or barcodes from a CSV file."""
    items: list[CleanedFood] = []
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            name = (row.get("name") or "").strip()
            if not name:
                continue
            is_liquid = (row.get("is_liquid") or "").strip().lower() in ("1", "true", "yes")
            density = float(row.get("density_g_per_ml") or 1.0)
            portions = extract_clean_portions([], name, is_liquid, density)
            unit_name = (row.get("portion_unit") or "").strip()
            unit_grams = float(row.get("portion_grams") or 0)
            if unit_name and unit_grams > 0 and all(p.unit_name != unit_name for p in portions):
                portions.append(CleanedPortion(unit_name=unit_name, gram_weight=unit_grams))

            barcode = re.sub(r"\D", "", row.get("barcode") or "") or None
            items.append(
                CleanedFood(
                    name=name[:255],
                    search_text=build_search_text(
                        name, aliases=row.get("aliases") or "", brand=row.get("brand_name") or ""
                    ),
                    brand_name=(row.get("brand_name") or "").strip() or None,
                    category=(row.get("category") or "Custom").strip()[:100],
                    barcode=barcode,
                    source="custom",
                    is_verified=True,
                    is_primary=(row.get("is_primary") or "").strip().lower() in ("1", "true", "yes"),
                    is_liquid=is_liquid,
                    default_unit="ml" if is_liquid else "g",
                    default_serving_size=float(row.get("default_serving_size") or (240.0 if is_liquid else 100.0)),
                    density_g_per_ml=density,
                    calories_per_100g=float(row.get("calories_per_100g") or 0),
                    protein_per_100g=float(row.get("protein_per_100g") or 0),
                    carbs_per_100g=float(row.get("carbs_per_100g") or 0),
                    fat_per_100g=float(row.get("fat_per_100g") or 0),
                    fiber_per_100g=float(row.get("fiber_per_100g") or 0),
                    sugar_per_100g=float(row.get("sugar_per_100g") or 0),
                    sodium_per_100g=float(row.get("sodium_per_100g") or 0),
                    portions=portions,
                )
            )
    return items


def upsert_foods(db: Session, items: list[CleanedFood]) -> int:
    """Idempotently insert or update cleaned foods and their portions in batches."""
    existing_by_fdc = {
        fdc_id: fid for fid, fdc_id in db.query(Food.id, Food.fdc_id).filter(Food.fdc_id.isnot(None)).all()
    }
    existing_by_barcode = {
        bc: fid for fid, bc in db.query(Food.id, Food.barcode).filter(Food.barcode.isnot(None)).all()
    }
    existing_by_name = {
        (nm.lower(), (br or "").lower()): fid
        for fid, nm, br in db.query(Food.id, Food.name, Food.brand_name).all()
    }

    written = 0
    for start in range(0, len(items), BATCH_SIZE):
        batch = items[start : start + BATCH_SIZE]
        for item in batch:
            name_key = (item.name.lower(), (item.brand_name or "").lower())
            food_id = (
                (existing_by_fdc.get(item.fdc_id) if item.fdc_id else None)
                or (existing_by_barcode.get(item.barcode) if item.barcode else None)
                or existing_by_name.get(name_key)
            )
            fields = {
                "fdc_id": item.fdc_id,
                "barcode": item.barcode,
                "name": item.name,
                "search_text": item.search_text,
                "brand_name": item.brand_name,
                "category": item.category,
                "source": item.source,
                "is_verified": item.is_verified,
                "is_primary": item.is_primary,
                "is_liquid": item.is_liquid,
                "default_unit": item.default_unit,
                "default_serving_size": item.default_serving_size,
                "density_g_per_ml": item.density_g_per_ml,
                "calories_per_100g": item.calories_per_100g,
                "protein_per_100g": item.protein_per_100g,
                "carbs_per_100g": item.carbs_per_100g,
                "fat_per_100g": item.fat_per_100g,
                "fiber_per_100g": item.fiber_per_100g,
                "sugar_per_100g": item.sugar_per_100g,
                "sodium_per_100g": item.sodium_per_100g,
            }
            if food_id is not None:
                food = db.get(Food, food_id)
                for key, value in fields.items():
                    setattr(food, key, value)
                food.portions = [
                    FoodPortion(unit_name=p.unit_name, gram_weight=p.gram_weight) for p in item.portions
                ]
            else:
                food = Food(
                    **fields,
                    portions=[
                        FoodPortion(unit_name=p.unit_name, gram_weight=p.gram_weight) for p in item.portions
                    ],
                )
                db.add(food)
            written += 1
        db.commit()
    return written


def remove_dropped_foods(db: Session, items: list[CleanedFood]) -> int:
    """Delete USDA foods that the cleaned datasets no longer contain (e.g. incomplete records)."""
    kept = {item.fdc_id for item in items}
    dropped = [food for food in db.query(Food).filter(Food.source.like("usda_%")) if food.fdc_id not in kept]
    for food in dropped:
        db.delete(food)
    db.commit()
    return len(dropped)


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed verified USDA foods and optional custom CSV.")
    parser.add_argument("--custom", type=Path, help="Optional path to a custom foods CSV to import.")
    parser.add_argument("--custom-only", action="store_true", help="Skip USDA download and import only --custom.")
    args = parser.parse_args()

    items: list[CleanedFood] = []
    if not args.custom_only:
        foundation_zip_name, sr_zip_name = _discover_zip_names()
        f_zip = _ensure_zip(foundation_zip_name, RAW_DIR)
        sr_zip = _ensure_zip(sr_zip_name, RAW_DIR)
        foundation = _load_usda_zip(f_zip, "FoundationFoods", "usda_foundation")
        sr_legacy = _load_usda_zip(sr_zip, "SRLegacyFoods", "usda_sr_legacy")
        items.extend(merge_and_deduplicate(foundation, sr_legacy))

    if args.custom:
        custom_items = load_custom_csv(args.custom)
        logger.info("Loaded %d custom foods from %s", len(custom_items), args.custom)
        items.extend(custom_items)

    with SessionLocal() as db:
        total = upsert_foods(db, items)
        if not args.custom_only:
            logger.info("Removed %d foods with unusable data.", remove_dropped_foods(db, items))
        logger.info("Done! Upserted %d clean foods into database.", total)


if __name__ == "__main__":
    main()
