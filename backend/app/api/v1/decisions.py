from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import List, Optional
import uuid

from app.core.database import get_db
from app.models.decision_intelligence import Meeting, Decision, ActionTask
from app.agents.meeting_intelligence import MeetingIntelligenceAgent

router = APIRouter()

class MeetingUploadRequest(BaseModel):
    title: str
    transcript: str

@router.post("/meetings/upload")
async def upload_meeting(req: MeetingUploadRequest, db: AsyncSession = Depends(get_db)):
    # Save the meeting
    meeting = Meeting(title=req.title, transcript=req.transcript)
    db.add(meeting)
    await db.flush()

    # Run the intelligence agent
    agent = MeetingIntelligenceAgent()
    result = await agent.run(transcript=req.transcript)
    
    if not result.success:
        raise HTTPException(status_code=500, detail="Agent failed to extract intelligence")
    
    data = result.data
    decisions = data.get("decisions", [])
    tasks = data.get("tasks", [])

    created_decisions = []
    created_tasks = []

    for d in decisions:
        dec = Decision(
            meeting_id=meeting.id,
            title=d.get("title", "Untitled Decision"),
            description=d.get("description", ""),
            context=d.get("context", ""),
            owner=d.get("owner", "Unknown")
        )
        db.add(dec)
        created_decisions.append(dec)
    
    await db.flush()
    
    for t in tasks:
        # Just linking to meeting for now, or could try linking to decision if logic allows
        task = ActionTask(
            meeting_id=meeting.id,
            title=t.get("title", "Untitled Task"),
            assignee=t.get("assignee", "Unassigned"),
            due_date=t.get("due_date", None)
        )
        db.add(task)
        created_tasks.append(task)
    
    await db.commit()

    return {
        "status": "success",
        "meeting_id": meeting.id,
        "decisions_extracted": len(created_decisions),
        "tasks_extracted": len(created_tasks)
    }

@router.get("/decisions")
async def get_decisions(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Decision).order_by(Decision.created_at.desc()))
    decisions = result.scalars().all()
    return {"decisions": decisions}

@router.get("/tasks")
async def get_tasks(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ActionTask).order_by(ActionTask.created_at.desc()))
    tasks = result.scalars().all()
    return {"tasks": tasks}

@router.patch("/tasks/{task_id}/status")
async def update_task_status(task_id: uuid.UUID, status: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ActionTask).where(ActionTask.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    task.status = status
    await db.commit()
    return {"status": "success"}
