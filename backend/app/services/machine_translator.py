"""
Offline Arabic <-> English machine translation.

The models are Helsinki-NLP OPUS-MT models converted for CTranslate2 (int8, about 80 MB each)
by `scripts/download_translation_models.py`. They run on the CPU inside this process, in a few
milliseconds per short text, with no external service and no per-request cost.

Each direction lives in `<TRANSLATION_MODELS_DIR>/<direction>/`: the CTranslate2 model files,
`source.spm` and `target.spm` (SentencePiece), and an optional `prefix.txt` holding the target
language token some multilingual models need (">>ara<<").

When a model is missing, `translate` returns None and callers fall back to their dictionaries.
"""

from dataclasses import dataclass
import logging
from pathlib import Path
import threading
from typing import Literal

import ctranslate2
import sentencepiece

from app.config import get_settings

logger = logging.getLogger(__name__)

Direction = Literal["ar-en", "en-ar"]
DIRECTIONS: tuple[Direction, ...] = ("ar-en", "en-ar")

BEAM_SIZE = 4
MAX_OUTPUT_TOKENS = 64
BATCH_SIZE = 32
DEFAULT_MODELS_DIR = Path(__file__).resolve().parents[2] / "data" / "mt"


@dataclass(frozen=True)
class _Model:
    translator: ctranslate2.Translator
    source: sentencepiece.SentencePieceProcessor
    target: sentencepiece.SentencePieceProcessor
    prefix: tuple[str, ...]


_lock = threading.Lock()
_loaded: dict[Direction, _Model | None] = {}


def models_dir() -> Path:
    configured = get_settings().TRANSLATION_MODELS_DIR.strip()
    return Path(configured) if configured else DEFAULT_MODELS_DIR


def _load(direction: Direction) -> _Model | None:
    folder = models_dir() / direction
    if not (folder / "model.bin").is_file():
        logger.warning("No %s translation model in %s: dictionary only.", direction, folder)
        return None
    prefix_file = folder / "prefix.txt"
    prefix = prefix_file.read_text(encoding="utf-8").split() if prefix_file.is_file() else []
    return _Model(
        translator=ctranslate2.Translator(str(folder), device="cpu", compute_type="int8"),
        source=sentencepiece.SentencePieceProcessor(model_file=str(folder / "source.spm")),
        target=sentencepiece.SentencePieceProcessor(model_file=str(folder / "target.spm")),
        prefix=tuple(prefix),
    )


def _model(direction: Direction) -> _Model | None:
    if direction not in _loaded:
        with _lock:
            if direction not in _loaded:
                _loaded[direction] = _load(direction)
    return _loaded[direction]


def available(direction: Direction) -> bool:
    return _model(direction) is not None


def translate(texts: list[str], direction: Direction) -> list[str] | None:
    """Translate short texts (food names, search words); None when the model is missing."""
    model = _model(direction)
    if model is None:
        return None
    if not texts:
        return []
    tokens = [[*model.prefix, *model.source.encode(text, out_type=str)] for text in texts]
    results = model.translator.translate_batch(
        tokens,
        beam_size=BEAM_SIZE,
        max_decoding_length=MAX_OUTPUT_TOKENS,
        max_batch_size=BATCH_SIZE,
    )
    return [model.target.decode(result.hypotheses[0]) for result in results]


def reset() -> None:
    """Forget loaded models (tests, or after downloading new ones)."""
    with _lock:
        _loaded.clear()
