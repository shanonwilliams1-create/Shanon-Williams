import os

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.middleware.auth_middleware import get_current_user
from app.models.user import User
from app.database import get_db

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user)):
    """
    Get current user profile.
    """
    return {
        "id": current_user.id,
        "email": current_user.email,
        "full_name": current_user.full_name,
        "trade": current_user.trade,
        "target_trades": current_user.target_trades or [],
        "service_zip_codes": current_user.service_zip_codes or [],
        "location": current_user.location or "",
        "subscription_tier": current_user.subscription_tier,
        "trial_leads_used": current_user.trial_leads_used,
        "settings": current_user.settings or {},
        "is_active": current_user.is_active,
        "is_admin": current_user.is_admin,
        "created_at": current_user.created_at
    }


@router.put("/zip-codes")
async def update_zip_codes(
    zip_codes: list[str],
    current_user: User = Depends(get_current_user),
):
    """Update user's service zip codes with tier-based limits."""
    tier_limits = {"starter": 1, "pro": 5, "elite": 999}
    limit = tier_limits.get(current_user.subscription_tier, 1)
    if len(zip_codes) > limit:
        raise HTTPException(
            status_code=400,
            detail=f"Your plan allows up to {limit} zip code{'s' if limit > 1 else ''}. Upgrade to add more."
        )
    current_user.service_zip_codes = zip_codes
    # In production, save to DB
    return {"service_zip_codes": zip_codes, "limit": limit}


@router.put("/trades")
async def update_trades(
    trades: list[str],
    current_user: User = Depends(get_current_user),
):
    """Update user's target trades for lead filtering."""
    valid_trades = ["electrician", "plumber", "carpenter", "roofer", "landscaper",
                    "painter", "general", "hvac", "demolition", "cabinets", "countertops", "other"]
    for t in trades:
        if t not in valid_trades:
            raise HTTPException(status_code=400, detail=f"Invalid trade: {t}")
    current_user.target_trades = trades
    return {"target_trades": trades}


@router.post("/upgrade")
async def upgrade_plan(
    tier: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Placeholder upgrade endpoint. In production, this creates a Stripe checkout session.
    For now, it upgrades the user to the requested tier directly.
    """
    valid_tiers = ["starter", "pro", "elite"]
    if tier not in valid_tiers:
        raise HTTPException(status_code=400, detail=f"Invalid tier. Choose from: {', '.join(valid_tiers)}")

    current_user.subscription_tier = tier
    # Reset trial counter since they're now a paid user
    current_user.trial_leads_used = 0
    await db.flush()

    return {
        "message": f"Upgraded to {tier} plan",
        "subscription_tier": tier,
        "trial_leads_used": 0,
    }


@router.put("/connected-accounts")
async def update_connected_accounts(
    accounts: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update connected social media/community platform accounts for scraping."""
    valid_platforms = {"facebook", "instagram", "tiktok", "snapchat", "nextdoor"}
    for key in accounts:
        if key not in valid_platforms:
            raise HTTPException(status_code=400, detail=f"Invalid platform: {key}")
    if current_user.settings is None:
        current_user.settings = {}
    current_user.settings["connected_accounts"] = accounts
    await db.flush()
    return {"connected_accounts": accounts}


@router.post("/admin-upgrade")
async def admin_upgrade(
    email: str,
    admin_key: str,
    tier: str = "elite",
    db: AsyncSession = Depends(get_db),
):
    """Admin-only: upgrade a user by email. Requires ADMIN_SECRET_KEY."""
    expected_key = os.environ.get("ADMIN_SECRET_KEY", "")
    if not expected_key or admin_key != expected_key:
        raise HTTPException(status_code=403, detail="Invalid admin key")
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.subscription_tier = tier
    user.trial_leads_used = 0
    await db.flush()

    return {
        "message": f"User {email} upgraded to {tier}",
        "subscription_tier": tier,
    }


@router.post("/make-admin")
async def make_admin(
    email: str,
    admin_key: str,
    db: AsyncSession = Depends(get_db),
):
    """Grant admin/founder access to a user by email. Requires ADMIN_SECRET_KEY."""
    expected_key = os.environ.get("ADMIN_SECRET_KEY", "")
    if not expected_key or admin_key != expected_key:
        raise HTTPException(status_code=403, detail="Invalid admin key")
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.is_admin = True
    await db.flush()
    return {"message": f"{email} is now an admin", "is_admin": True}