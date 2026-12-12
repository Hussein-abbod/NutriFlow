"""
Download the offline Arabic <-> English translation models and convert them for CTranslate2.

The models are Helsinki-NLP OPUS-MT (University of Helsinki, CC-BY 4.0), downloaded from
their official release files. The conversion only needs numpy (no PyTorch); the converted
int8 models go to `data/mt/<direction>/` (or TRANSLATION_MODELS_DIR) and the downloads are
deleted afterwards.

Usage (from `backend/`):
    venv\\Scripts\\python -m scripts.download_translation_models               # big models
    venv\\Scripts\\python -m scripts.download_translation_models --size small  # for small servers
    venv\\Scripts\\python -m scripts.download_translation_models --force       # download again

Sizes after conversion: big about 240 MB per direction (best quality), small about 80 MB.
Restart the API afterwards so it loads the new models.
"""

import argparse
from dataclasses import dataclass
import logging
from pathlib import Path
import shutil
import tempfile
import zipfile

import ctranslate2
import httpx

from app.services import machine_translator

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger("download_translation_models")

RELEASES = "https://object.pouta.csc.fi"
CHUNK_BYTES = 1 << 20
PROGRESS_EVERY_BYTES = 50 << 20


@dataclass(frozen=True)
class ModelRelease:
    url: str
    prefix: str = ""  # target-language token for multilingual models


MODELS: dict[str, dict[str, ModelRelease]] = {
    "big": {
        "ar-en": ModelRelease(
            f"{RELEASES}/Tatoeba-MT-models/ara-eng/opusTCv20210807+bt_transformer-big_2022-03-09.zip"
        ),
        "en-ar": ModelRelease(
            f"{RELEASES}/Tatoeba-MT-models/eng-ara/opusTCv20210807+bt_transformer-big_2022-02-25.zip",
            prefix=">>ara<<",
        ),
    },
    "small": {
        "ar-en": ModelRelease(f"{RELEASES}/OPUS-MT-models/ar-en/opus-2019-12-18.zip"),
        "en-ar": ModelRelease(
            f"{RELEASES}/Tatoeba-MT-models/eng-ara/opus+bt-2021-04-13.zip", prefix=">>ara<<"
        ),
    },
}


def _download(url: str, target: Path) -> None:
    logger.info("Downloading %s", url)
    with httpx.stream("GET", url, follow_redirects=True, timeout=60.0) as response:
        response.raise_for_status()
        received = 0
        with target.open("wb") as file:
            for chunk in response.iter_bytes(CHUNK_BYTES):
                file.write(chunk)
                received += len(chunk)
                if received % PROGRESS_EVERY_BYTES < CHUNK_BYTES:
                    logger.info("  %d MB", received >> 20)


def _install(direction: str, release: ModelRelease, destination: Path) -> None:
    with tempfile.TemporaryDirectory(dir=destination.parent) as work:
        archive = Path(work) / "model.zip"
        unpacked = Path(work) / "original"
        _download(release.url, archive)
        with zipfile.ZipFile(archive) as zipped:
            zipped.extractall(unpacked)
        archive.unlink()

        logger.info("Converting the %s model (int8)", direction)
        converted = Path(work) / "converted"
        ctranslate2.converters.OpusMTConverter(str(unpacked)).convert(
            str(converted), quantization="int8"
        )
        for vocabulary in ("source.spm", "target.spm"):
            shutil.copy(unpacked / vocabulary, converted / vocabulary)
        if release.prefix:
            (converted / "prefix.txt").write_text(release.prefix, encoding="utf-8")

        if destination.exists():
            shutil.rmtree(destination)
        shutil.move(str(converted), destination)
    logger.info("Installed %s in %s", direction, destination)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--size", choices=sorted(MODELS), default="big")
    parser.add_argument("--force", action="store_true", help="replace installed models")
    args = parser.parse_args()

    root = machine_translator.models_dir()
    root.mkdir(parents=True, exist_ok=True)
    for direction, release in MODELS[args.size].items():
        destination = root / direction
        if (destination / "model.bin").is_file() and not args.force:
            logger.info("%s is already installed (use --force to replace it)", direction)
            continue
        _install(direction, release, destination)


if __name__ == "__main__":
    main()
