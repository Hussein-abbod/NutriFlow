"""
Give every catalog food its Arabic name now, instead of the first time someone sees it.

Each name part is translated once (glossary first, then the offline model) and kept in the
`translations` table, so this mostly reuses earlier work. Needs the models from
`scripts.download_translation_models`.

Usage (from `backend/`):
    venv\\Scripts\\python -m scripts.translate_foods            # foods without an Arabic name
    venv\\Scripts\\python -m scripts.translate_foods --all      # translate every name again
                                                               # (after editing the glossary)
"""

import argparse
import logging

from app.database import SessionLocal
from app.models.food import Food
from app.services import food_translation, machine_translator

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger("translate_foods")

BATCH_SIZE = 200


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--all", action="store_true", help="translate names that have one too")
    args = parser.parse_args()

    if not machine_translator.available(food_translation.EN_TO_AR):
        logger.warning("No en-ar model: only names fully covered by the glossary get translated.")

    with SessionLocal() as db:
        query = db.query(Food.id).order_by(Food.id)
        if not args.all:
            query = query.filter(Food.name_ar.is_(None))
        ids = [food_id for (food_id,) in query]
        logger.info("%d foods to translate", len(ids))

        translated = 0
        for start in range(0, len(ids), BATCH_SIZE):
            foods = db.query(Food).filter(Food.id.in_(ids[start:start + BATCH_SIZE])).all()
            if args.all:
                for food in foods:
                    food.name_ar = None
            food_translation.fill_arabic_names(db, foods)
            translated += sum(1 for food in foods if food.name_ar)
            logger.info("  %d / %d", min(start + BATCH_SIZE, len(ids)), len(ids))
        logger.info("%d foods have an Arabic name now", translated)


if __name__ == "__main__":
    main()
