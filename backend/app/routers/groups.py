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
        "id": "grp-011",
        "name": "Rap Room",
        "slug": "rap-room",
        "description": "This is the stage. BrantVale's Rap Room is built for battles, freestyles, and artists who want a live audience. We set up structured rounds, two sides go at it, and select battles get recorded and blasted out as reels and content. If you show up here, you're performing. If you're watching, you're the crowd. We will find you an instructor or a battle host — tell us what you need and we'll make the call.",
        "category": "genre",
        "age_range": "13+",
        "meeting_schedule": "Fridays 7pm CT — battle nights by schedule",
        "zoom_url": "https://zoom.us/j/brantvale-rap-room",
        "max_members": 100,
        "member_count": 14,
        "is_active": True,
        "is_featured": True,
        "tags": ["rap", "battles", "freestyle", "content", "recording", "live"],
    },
    {
        "id": "grp-012",
        "name": "Hip-Hop Room",
        "slug": "hip-hop-room",
        "description": "The culture room. Production, lyricism, beatmaking, history, and the conversation around where hip-hop is going. Artists, producers, and fans all in the same space. Share your work, get feedback, talk craft.",
        "category": "genre",
        "age_range": "13+",
        "meeting_schedule": "Wednesdays 7pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-hiphop",
        "max_members": 80,
        "member_count": 11,
        "is_active": True,
        "is_featured": False,
        "tags": ["hip-hop", "production", "beats", "lyricism", "culture"],
    },
    {
        "id": "grp-013",
        "name": "Country Room",
        "slug": "country-room",
        "description": "Where the storytellers are. Country, Americana, Texas roots, bluegrass — if the song tells a story and the instrument is real, this is your room. Songwriters, pickers, and listeners welcome.",
        "category": "genre",
        "age_range": "All ages",
        "meeting_schedule": "Thursdays 7pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-country",
        "max_members": 80,
        "member_count": 9,
        "is_active": True,
        "is_featured": False,
        "tags": ["country", "americana", "bluegrass", "songwriting", "acoustic"],
    },
    {
        "id": "grp-014",
        "name": "R&B & Soul Room",
        "slug": "rnb-soul-room",
        "description": "Rhythm, feeling, and the voice as an instrument. R&B, soul, neo-soul, Motown — music that hits you in the chest. Singers, producers, and fans who know the difference between a good song and a great one.",
        "category": "genre",
        "age_range": "All ages",
        "meeting_schedule": "Saturdays 6pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-rnb-soul",
        "max_members": 80,
        "member_count": 13,
        "is_active": True,
        "is_featured": False,
        "tags": ["rnb", "soul", "neo-soul", "motown", "vocals"],
    },
    {
        "id": "grp-015",
        "name": "Classical Room",
        "slug": "classical-room",
        "description": "For the musicians who learned to read music before they learned to drive. Classical, orchestral, chamber music, and composition. Performers, students, and serious listeners. Theory conversations welcome.",
        "category": "genre",
        "age_range": "All ages",
        "meeting_schedule": "Sundays 4pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-classical",
        "max_members": 50,
        "member_count": 7,
        "is_active": True,
        "is_featured": False,
        "tags": ["classical", "orchestral", "composition", "theory", "piano", "strings"],
    },
    {
        "id": "grp-016",
        "name": "Jazz Room",
        "slug": "jazz-room",
        "description": "Improvisation is the whole point. Jazz, fusion, Latin jazz, bebop — music that lives in the moment. Bring your instrument, your ears, or just your appreciation for what happens when musicians stop following the script.",
        "category": "genre",
        "age_range": "All ages",
        "meeting_schedule": "Tuesdays 8pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-jazz",
        "max_members": 50,
        "member_count": 8,
        "is_active": True,
        "is_featured": False,
        "tags": ["jazz", "improvisation", "fusion", "bebop", "live"],
    },
    {
        "id": "grp-017",
        "name": "Rock Room",
        "slug": "rock-room",
        "description": "Loud, live, and unapologetic. Classic rock, indie, alternative, metal — if it goes through an amp, it belongs here. Band members, solo artists, and people who still turn it up.",
        "category": "genre",
        "age_range": "13+",
        "meeting_schedule": "Fridays 8pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-rock",
        "max_members": 80,
        "member_count": 16,
        "is_active": True,
        "is_featured": False,
        "tags": ["rock", "metal", "indie", "alternative", "electric", "bands"],
    },
    {
        "id": "grp-018",
        "name": "Gospel Room",
        "slug": "gospel-room",
        "description": "Music with purpose. Gospel, worship, spiritual music — voices and instruments in service of something bigger. Choirs, soloists, musicians, and the community that shows up every Sunday regardless.",
        "category": "genre",
        "age_range": "All ages",
        "meeting_schedule": "Sundays 11am CT",
        "zoom_url": "https://zoom.us/j/brantvale-gospel",
        "max_members": 100,
        "member_count": 18,
        "is_active": True,
        "is_featured": False,
        "tags": ["gospel", "worship", "choir", "spiritual", "community"],
    },
    {
        "id": "grp-019",
        "name": "Blues Room",
        "slug": "blues-room",
        "description": "The root of everything. Blues, Delta, Chicago, Texas — wherever you trace it back to, it starts here. Guitar players, harp players, storytellers. If you've lived something worth singing about, this room is yours.",
        "category": "genre",
        "age_range": "All ages",
        "meeting_schedule": "Saturdays 8pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-blues",
        "max_members": 60,
        "member_count": 10,
        "is_active": True,
        "is_featured": False,
        "tags": ["blues", "delta", "chicago", "texas-blues", "guitar", "roots"],
    },
    {
        "id": "grp-022",
        "name": "Latin Room",
        "slug": "latin-room",
        "description": "Salsa, reggaeton, cumbia, bachata, Latin rock, mariachi — the full spectrum. Latin music doesn't sit in one lane and this room doesn't either. Artists, dancers, musicians, and fans from every corner of the diaspora. Spanish, English, Spanglish — whatever the song calls for. The rhythm is the common language.",
        "category": "genre",
        "age_range": "All ages",
        "meeting_schedule": "Saturdays 7pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-latin",
        "max_members": 80,
        "member_count": 11,
        "is_active": True,
        "is_featured": False,
        "tags": ["latin", "salsa", "reggaeton", "cumbia", "bachata", "mariachi", "diaspora"],
    },
    {
        "id": "grp-021",
        "name": "Poetry Room",
        "slug": "poetry-room",
        "description": "The page and the stage. Spoken word, slam poetry, free verse, traditional forms — wherever the words take you. Poets perform, share work in progress, and push each other to go deeper. The lineage here runs through Langston Hughes, Maya Angelou, and Gil Scott-Heron. If you've got something to say and you've found a way to say it, step up.",
        "category": "genre",
        "age_range": "All ages",
        "meeting_schedule": "Wednesdays 8pm CT — open mic every other week",
        "zoom_url": "https://zoom.us/j/brantvale-poetry",
        "max_members": 80,
        "member_count": 9,
        "is_active": True,
        "is_featured": False,
        "tags": ["poetry", "spoken-word", "slam", "open-mic", "writing", "performance"],
    },
    {
        "id": "grp-020",
        "name": "Pop Room",
        "slug": "pop-room",
        "description": "Hooks, production, and songs that reach everyone. Pop, indie pop, dance pop — the craft of writing something that people can't get out of their heads. Songwriters, producers, and artists working in the mainstream.",
        "category": "genre",
        "age_range": "All ages",
        "meeting_schedule": "Mondays 7pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-pop",
        "max_members": 80,
        "member_count": 12,
        "is_active": True,
        "is_featured": False,
        "tags": ["pop", "songwriting", "production", "hooks", "indie-pop"],
    },
    {
        "id": "grp-023",
        "name": "Bible Study & Faith Room",
        "slug": "faith-room",
        "description": "Faith communities belong here. A church gets a group. A Bible study gets a group. A pastor with something real to say gets a whole new reach beyond the walls of their building. Members who don't live near a congregation can find one. If your faith drives you to gather, read, and be in community — this room is yours. All denominations welcome. No judgment, no competition between beliefs. Just people who show up for something bigger than themselves.",
        "category": "reading",
        "age_range": "All ages",
        "meeting_schedule": "By group schedule",
        "zoom_url": "https://zoom.us/j/brantvale-faith-room",
        "max_members": 100,
        "member_count": 5,
        "is_active": True,
        "is_featured": False,
        "tags": ["faith", "bible-study", "church", "community", "spiritual"],
    },
    {
        "id": "grp-024",
        "name": "Science & Innovation Room",
        "slug": "science-room",
        "description": "Every year BrantVale asks: who has the best new idea in science? Groundbreaking, novel, anything. Submit it, the world votes, the platform publicizes it. This is not a certificate and a mention — it is a real prize and a real platform. A kid engineers something in a garage. That idea does not die at a school science fair. BrantVale publicizes it, celebrates it, and finds the company or the startup that should be looking at it. The best protection for a groundbreaking idea is making sure it cannot be a secret. This room is built for the people who have something to show the world.",
        "category": "reading",
        "age_range": "All ages",
        "meeting_schedule": "Thursdays 7pm CT",
        "zoom_url": "https://zoom.us/j/brantvale-science",
        "max_members": 80,
        "member_count": 4,
        "is_active": True,
        "is_featured": False,
        "tags": ["science", "innovation", "stem", "invention", "research"],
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
