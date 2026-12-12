"""Machine translations kept so each text is translated only once."""

from sqlalchemy import Column, DateTime, Integer, String, UniqueConstraint
from sqlalchemy.sql import func

from app.database import Base

SOURCE_TEXT_MAX = 255
TRANSLATED_TEXT_MAX = 512


class Translation(Base):
    """One translated text: an Arabic search phrase, or one part of a catalog food name."""

    __tablename__ = "translations"
    __table_args__ = (UniqueConstraint("direction", "source_text", name="uq_translation_source"),)

    id = Column(Integer, primary_key=True, autoincrement=True)
    direction = Column(String(8), nullable=False)  # "ar-en" or "en-ar"
    source_text = Column(String(SOURCE_TEXT_MAX), nullable=False)
    translated_text = Column(String(TRANSLATED_TEXT_MAX), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    def __repr__(self) -> str:
        return f"<Translation {self.direction} {self.source_text!r} -> {self.translated_text!r}>"
