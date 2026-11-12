"""
Groups — BrantVale reading groups / community rooms
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional

router = APIRouter(prefix="/groups", tags=["groups"])

# ── Seed data: BrantVale House — 8 Rooms ─────────────────────────────
GROUPS = [
    {
        "id": "grp-001",
        "name": "BrantVale Reading Circle",
        "slug": "reading-circle",
        "description": "Our flagship general reading group. Members read together, discuss chapters, and share what books mean to them. Open to all ages and all reading levels. The heartbeat of BrantVale.",
        "category": "reading",
        "age_range": "All ages",
        "meeting_schedule": "Saturdays 10am CT",
        "zoom_url": "https://zoom.us/j/brantvale-reading-circle",
        "max_members": 50,
        "member_count": 23,
        "is_active": True,
        "is_featured": True,
        "tags": ["general", "all-ages", "weekly"],
    },
    {
        "id": "grp-002",
        "name": "Young Readers Room",
        "slug": "young-readers",
        "description": "Built for 3rd graders and 8-year-olds — the next generation of BrantVale readers. We read together, do activities around the books, and make reading the best part of the week. Parents and teachers welcome.",
        "category": "youth",
        "age_range": "7–9 years",
        "meeting_schedule": "Tuesdays 4pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-young-readers",
        "max_members": 30,
        "member_count": 11,
        "is_active": True,
        "is_featured": True,
        "tags": ["kids", "3rd-grade", "elementary", "parents-welcome"],
    },
    {
        "id": "grp-003",
        "name": "Author's Corner",
        "slug": "authors-corner",
        "description": "A private room for writers and authors in the BrantVale community. Share works in progress, get feedback, talk craft, and support each other's journey from draft to finished book.",
        "category": "author",
        "age_range": "16+",
        "meeting_schedule": "Wednesdays 7pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-authors",
        "max_members": 20,
        "member_count": 8,
        "is_active": True,
        "is_featured": False,
        "tags": ["writers", "craft", "feedback", "publishing"],
    },
    {
        "id": "grp-004",
        "name": "Red Letter Club",
        "slug": "red-letter-club",
        "description": "BrantVale's VIP reading community. Early access to new series books, author Q&As, and exclusive reading events. This is where the most dedicated readers gather.",
        "category": "vip",
        "age_range": "All ages",
        "meeting_schedule": "First Friday of each month",
        "zoom_url": "https://zoom.us/j/brantvale-red-letter",
        "max_members": 25,
        "member_count": 14,
        "is_active": True,
        "is_featured": True,
        "tags": ["vip", "early-access", "exclusive"],
    },
    {
        "id": "grp-005",
        "name": "BrantVale World News Desk",
        "slug": "world-news-desk",
        "description": "The community behind BrantVale World News. Members help cover stories, suggest topics, and discuss what matters in the reading and publishing world. Part book club, part newsroom.",
        "category": "world",
        "age_range": "13+",
        "meeting_schedule": "Thursdays 6pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-news-desk",
        "max_members": 40,
        "member_count": 7,
        "is_active": True,
        "is_featured": False,
        "tags": ["news", "community", "journalism", "publishing"],
    },
    {
        "id": "grp-006",
        "name": "Partner & Sponsor Lounge",
        "slug": "partner-lounge",
        "description": "Reserved for BrantVale's sponsors, school partners, and community organizations. Connect with the platform team, see what's coming, and shape the direction of BrantVale.",
        "category": "partner",
        "age_range": "Adults",
        "meeting_schedule": "Monthly — by appointment",
        "zoom_url": "https://zoom.us/j/brantvale-partners",
        "max_members": 15,
        "member_count": 3,
        "is_active": True,
        "is_featured": False,
        "tags": ["sponsors", "schools", "partners", "b2b"],
    },
    {
        "id": "grp-007",
        "name": "Parent & Teacher Room",
        "slug": "parent-teacher-room",
        "description": "For the adults supporting young BrantVale readers. Find curriculum ideas, discuss how to build reading habits at home and in the classroom, and connect with other educators and parents.",
        "category": "reading",
        "age_range": "Adults",
        "meeting_schedule": "Mondays 7pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-parents-teachers",
        "max_members": 60,
        "member_count": 19,
        "is_active": True,
        "is_featured": False,
        "tags": ["parents", "teachers", "education", "curriculum"],
    },
    {
        "id": "grp-008",
        "name": "Tutor Room",
        "slug": "tutor-room",
        "description": "Where young readers get real support — and tutors get paid for their time. BrantVale connects 3rd graders and struggling readers with certified tutors and reading coaches through scheduled one-on-one sessions. Parents book and pay through the platform. Tutors set their rate and availability. No free work, no guessing — just a fair exchange that gets kids reading.",
        "category": "tutor",
        "age_range": "7–12 years",
        "meeting_schedule": "By appointment — Mon–Fri",
        "zoom_url": "https://zoom.us/j/brantvale-tutor-room",
        "max_members": 50,
        "member_count": 9,
        "is_active": True,
        "is_featured": True,
        "tags": ["tutoring", "reading-support", "elementary", "paid", "1-on-1"],
    },
    {
        "id": "grp-009",
        "name": "Music Room",
        "slug": "music-room",
        "description": "Because every kid deserves a music teacher — and every music teacher deserves to get paid. BrantVale's Music Room connects students with working musicians and certified music educators for one-on-one lessons and small group sessions over Zoom. Guitar, piano, drums, voice, whatever the instrument — instructors set their rate, their schedule, and what they teach. Parents book directly and pay through the platform. This room exists especially for schools that lost their music programs. The instrument doesn't matter. The habit does.",
        "category": "music",
        "age_range": "All ages",
        "meeting_schedule": "By appointment — instructor sets availability",
        "zoom_url": "https://zoom.us/j/brantvale-music-room",
        "max_members": 50,
        "member_count": 6,
        "is_active": True,
        "is_featured": True,
        "tags": ["music", "lessons", "guitar", "piano", "voice", "paid", "1-on-1", "small-group", "schools"],
    },
    {
        "id": "grp-010",
        "name": "Community Open Floor",
        "slug": "community-open-floor",
        "description": "No agenda, no rules — just BrantVale members talking. Book recommendations, random reading thoughts, life updates. The front porch of the BrantVale house. Everyone welcome.",
        "category": "reading",
        "age_range": "All ages",
        "meeting_schedule": "Drop-in, every Sunday 2pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-open-floor",
        "max_members": None,
        "member_count": 31,
        "is_active": True,
        "is_featured": False,
        "tags": ["open", "casual", "community", "drop-in"],
    },
]

MEMBERSHIPS: list[dict] = []


class SignupRequest(BaseModel):
    group_id: str
    first_name: str
    last_name: str
    email: str
    phone: Optional[str] = None
    relationship: str = "parent"  # parent | teacher | student | community
    child_name: Optional[str] = None
    child_grade: Optional[str] = None
    school_name: Optional[str] = None


@router.get("")
async def list_groups(category: Optional[str] = None, featured_only: bool = False):
    result = [g for g in GROUPS if g["is_active"]]
    if category:
        result = [g for g in result if g["category"] == category]
    if featured_only:
        result = [g for g in result if g["is_featured"]]
    return {"groups": result, "total": len(result)}


@router.get("/{group_id}")
async def get_group(group_id: str):
    group = next((g for g in GROUPS if g["id"] == group_id or g["slug"] == group_id), None)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    members = [m for m in MEMBERSHIPS if m["group_id"] == group_id]
    return {**group, "members": members}


@router.post("/{group_id}/signup")
async def signup_for_group(group_id: str, body: SignupRequest):
    group = next((g for g in GROUPS if g["id"] == group_id or g["slug"] == group_id), None)
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    already = any(m["email"] == body.email and m["group_id"] == group_id for m in MEMBERSHIPS)
    if already:
        return {"success": True, "message": "You're already signed up for this group.", "already_member": True}
    MEMBERSHIPS.append({
        "id": f"mem-{len(MEMBERSHIPS)+1:04d}",
        "group_id": group_id,
        "first_name": body.first_name,
        "last_name": body.last_name,
        "email": body.email,
        "phone": body.phone,
        "relationship": body.relationship,
        "child_name": body.child_name,
        "child_grade": body.child_grade,
        "school_name": body.school_name,
    })
    # Bump member count on the in-memory object
    for g in GROUPS:
        if g["id"] == group_id or g["slug"] == group_id:
            g["member_count"] += 1
    return {
        "success": True,
        "message": f"You're in! Welcome to {group['name']}, {body.first_name}. We'll send everything you need to {body.email} before the next session.",
        "zoom_url": group.get("zoom_url"),
        "meeting_schedule": group.get("meeting_schedule"),
    }
