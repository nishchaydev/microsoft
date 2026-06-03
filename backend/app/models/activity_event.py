import uuid
from datetime import datetime
from sqlalchemy import String, ForeignKey, ARRAY
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


class ActivityEvent(Base):
    __tablename__ = "activity_events"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    person_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("people.id", ondelete="CASCADE"), nullable=False)
    event_type: Mapped[str] = mapped_column(String, nullable=False)
    source: Mapped[str] = mapped_column(String, nullable=False)
    payload: Mapped[dict] = mapped_column(JSONB, default=dict)
    code_area: Mapped[str | None] = mapped_column(String)
    technologies: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    concepts: Mapped[list[str]] = mapped_column(ARRAY(String), default=list)
    occurred_at: Mapped[datetime] = mapped_column(nullable=False)
    ingested_at: Mapped[datetime] = mapped_column(default=datetime.utcnow)

    person: Mapped["Person"] = relationship("Person", back_populates="activity_events")
