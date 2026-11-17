from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from pydantic import BaseModel
from app.database import get_db
import uuid
from datetime import datetime

router = APIRouter(prefix="/consents", tags=["consents"])


class ConsentCreate(BaseModel):
    full_name: str
    agreement_id: str
    signed_date: str


@router.post("")
async def create_consent(data: ConsentCreate, db: AsyncSession = Depends(get_db)):
    await db.execute(
        text("""
            INSERT OR IGNORE INTO consents (id, full_name, agreement_id, signed_date, created_at)
            VALUES (:id, :full_name, :agreement_id, :signed_date, :created_at)
        """),
        {
            "id": str(uuid.uuid4()),
            "full_name": data.full_name,
            "agreement_id": data.agreement_id,
            "signed_date": data.signed_date,
            "created_at": datetime.utcnow().isoformat(),
        }
    )
    await db.commit()
    return {"status": "recorded", "agreement_id": data.agreement_id}


@router.get("")
async def list_consents(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        text("SELECT full_name, agreement_id, signed_date, created_at FROM consents ORDER BY created_at DESC")
    )
    rows = result.fetchall()
    return [{"full_name": r[0], "agreement_id": r[1], "signed_date": r[2], "created_at": r[3]} for r in rows]
