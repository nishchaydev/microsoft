import uuid
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.models.risk_event import IngestJob
from app.services.ingest_service import IngestService
import asyncio

router = APIRouter()


@router.post("/csv")
async def ingest_csv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    if not file.filename or not file.filename.endswith(".csv"):
        raise HTTPException(status_code=422, detail="File must be a .csv")

    job = IngestJob(id=uuid.uuid4(), source="csv")
    db.add(job)
    await db.commit()

    content = await file.read()

    # Run in background — don't block response
    service = IngestService(db)
    asyncio.create_task(service.ingest_csv(content, str(job.id)))

    return {
        "job_id": str(job.id),
        "status": "pending",
        "message": f"Ingestion started for {file.filename}. Check /ingest/jobs/{job.id} for status.",
    }


@router.post("/demo")
async def load_demo_data(db: AsyncSession = Depends(get_db)):
    """Load pre-seeded demo data for hackathon demos."""
    import httpx
    service = IngestService(db)

    # Load from local seed file
    import os
    seed_path = os.path.join(os.path.dirname(__file__), "../../../../seed/demo_activity.csv")
    if not os.path.exists(seed_path):
        raise HTTPException(status_code=404, detail="Demo seed file not found. Run seed/generate.py first.")

    with open(seed_path, "rb") as f:
        content = f.read()

    job = IngestJob(id=uuid.uuid4(), source="demo")
    db.add(job)
    await db.commit()

    asyncio.create_task(service.ingest_csv(content, str(job.id)))

    return {"job_id": str(job.id), "status": "pending", "message": "Demo data loading started"}


@router.get("/jobs/{job_id}")
async def get_job(job_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(IngestJob).where(IngestJob.id == job_id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return {
        "job_id": str(job.id),
        "status": job.status,
        "records_count": job.records_count,
        "error_message": job.error_message,
        "started_at": job.started_at.isoformat() if job.started_at else None,
        "completed_at": job.completed_at.isoformat() if job.completed_at else None,
    }
