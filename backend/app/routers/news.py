"""
BrantVale World News — articles and blog posts (database-backed)
"""
import uuid
from datetime import datetime, date
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models.news_article import NewsArticle

router = APIRouter(prefix="/news", tags=["news"])

SEED_ARTICLES = [
    {
        "id": "art-001",
        "title": "BrantVale Launches Young Readers Initiative Targeting Third Grade Classrooms Nationwide",
        "slug": "brantvale-launches-young-readers-initiative",
        "summary": "BrantVale is kicking off Year 1 of its national Young Readers Initiative, bringing the BrantVale Series directly into third-grade classrooms. The goal: make reading the best part of every 8-year-old's school week.",
        "body": "BrantVale is officially launching its Young Readers Initiative — a focused, first-year campaign to get the BrantVale Series into the hands of third graders across the country.\n\nThe initiative targets 8-year-olds and their teachers directly. BrantVale will partner with elementary schools, school librarians, and reading program coordinators to place Series 1 books in classrooms, run reading events, and connect students to the BrantVale online community.\n\n\"Third grade is a turning point for readers,\" said the BrantVale team. \"Kids either fall in love with books at that age, or they don't. We want every 8-year-old to have a reason to love reading.\"\n\nThe initiative includes free classroom reading guides, teacher resource kits, and access to the Young Readers Room — BrantVale's dedicated online group for 7–9 year olds and their parents.\n\nSchools and reading programs interested in partnering with BrantVale for Year 1 can reach out through the Partner & Sponsor Lounge on the platform.",
        "author_name": "BrantVale Staff",
        "category": "announcement",
        "is_published": True,
        "is_featured": True,
        "published_at": "2026-01-15",
    },
    {
        "id": "art-002",
        "title": "Meet the Author: The Story Behind the BrantVale Series",
        "slug": "meet-the-author-brantvale-series",
        "summary": "An inside look at how the BrantVale Series came to be — the characters, the world, and what the author hopes every reader takes away from the books.",
        "body": "Every book series starts with a question. For BrantVale, that question was: what kind of story makes a kid stop whatever they're doing and just read?\n\nThe answer shaped everything — the characters, the pacing, the world the series is set in. BrantVale isn't about being perfect. It's about showing up, figuring things out, and finding your people.\n\n\"I wanted kids to see themselves in these books,\" the author says. \"Not the best version of themselves. The real version. The one who makes mistakes and keeps going anyway.\"\n\nThe series now spans two full seasons of books, with Series 2 currently underway. Each book is designed to work as a standalone read or as part of the larger story — so a new reader can jump in anywhere.\n\nThe BrantVale Author's Corner on the platform is open to community members who want to discuss the books, ask questions, and share their own writing journeys.",
        "author_name": "BrantVale Staff",
        "category": "author",
        "is_published": True,
        "is_featured": True,
        "published_at": "2026-02-03",
    },
    {
        "id": "art-003",
        "title": "Reading Challenge Results: 847 Books Logged in February",
        "slug": "reading-challenge-results-february",
        "summary": "BrantVale readers logged 847 books across the February Reading Challenge. Here are the highlights, the top readers, and what's coming for March.",
        "body": "February's BrantVale Reading Challenge wrapped up with numbers that blew everyone away.\n\nAcross all reading groups and community members, BrantVale readers logged 847 books in 28 days — an average of more than 30 books a day across the community.\n\nThe Young Readers Room led the way with 312 books logged, driven by third-grade participants who crushed their personal goals week after week.\n\nTop readers of the month included members from the BrantVale Reading Circle, the Red Letter Club, and three first-time participants from the Parent & Teacher Room who set up reading challenges in their own classrooms.\n\n\"We didn't expect this kind of response in month one,\" the BrantVale team shared. \"These readers showed up every single day.\"\n\nMarch's challenge is already open for signups. The theme: books with a character under 12 years old in the lead role. Sound familiar? Join your reading group to get your starting packet.",
        "author_name": "BrantVale Staff",
        "category": "news",
        "is_published": True,
        "is_featured": False,
        "published_at": "2026-03-01",
    },
    {
        "id": "art-004",
        "title": "BrantVale Expands: 5 New School Partnerships Signed for Spring",
        "slug": "brantvale-five-new-school-partnerships",
        "summary": "Five new elementary schools have signed on as official BrantVale partner schools for the spring semester, bringing the total to eight partner schools nationwide.",
        "body": "BrantVale is growing its school footprint.\n\nFive new elementary schools have officially signed on as BrantVale partner schools for the spring 2026 semester. This brings the total number of active school partnerships to eight, with students in four states now part of the BrantVale community.\n\nEach partner school gets a dedicated reading program package: BrantVale Series books for each classroom, teacher reading guides, access to the Young Readers Room, and a monthly virtual visit with the BrantVale team.\n\n\"The teachers we've talked to understand what we're trying to do,\" said the BrantVale team. \"They want their students reading. We want those students reading. That's the whole conversation.\"\n\nBrantVale is actively seeking more school partnerships for the fall 2026 semester. Schools, principals, reading coordinators, and PTAs can reach out through the platform's Partner & Sponsor Lounge.",
        "author_name": "BrantVale Staff",
        "category": "news",
        "is_published": True,
        "is_featured": False,
        "published_at": "2026-03-18",
    },
    {
        "id": "art-005",
        "title": "What Makes a Great Book for 8-Year-Olds? A Guide for Parents and Teachers",
        "slug": "great-books-for-8-year-olds-guide",
        "summary": "Third grade is a critical year for building reading habits. Here's what to look for in a book, how to pick the right level, and why the story matters more than the reading level label.",
        "body": "Third grade is where reading habits are built or broken. And the single biggest factor? Whether the book feels worth finishing.\n\nHere's what actually matters when choosing books for 8-year-olds:\n\n**Story over level.** Reading level labels are guidelines, not rules. A kid who is \"reading at a second-grade level\" will read a third-grade book if the story grabs them. Find the story first. The level follows.\n\n**A character they can root for.** 8-year-olds want to see someone their age doing real things — solving problems, making friends, getting things wrong and trying again. They don't need the character to be perfect. They need them to be interesting.\n\n**Chapters they can finish.** Short chapters matter. A kid who can finish a chapter before bed feels like a reader. That feeling is worth more than any reward chart.\n\n**A series.** Once a child loves a book, the best next step is another book in the same world. Series readers build momentum. That's why BrantVale is built as a series — not a standalone.\n\nThe BrantVale Young Readers Room is open to parents and teachers who want recommendations, discussion, and reading resources for 7–9 year olds. Join the room and bring your questions.",
        "author_name": "BrantVale Staff",
        "category": "reading",
        "is_published": True,
        "is_featured": False,
        "published_at": "2026-04-05",
    },
    {
        "id": "art-007",
        "title": "BrantVale and Dairy Queen: Read 5 Books, Earn a Blizzard",
        "slug": "brantvale-dairy-queen-reading-rewards",
        "summary": "Every 8-year-old in America. Five books. One quiz. One Blizzard from Dairy Queen. BrantVale's Reading Rewards program is coming — and it's built so nobody gets left out.",
        "body": """The deal is simple.

Read five BrantVale books. Pass the quiz on each one. Walk into any Dairy Queen in America and earn a free Blizzard.

No purchase necessary. No income check. No application. Every 8-year-old in the country who reads five books and passes the quiz gets the same reward — no exceptions.

BrantVale is building the Reading Rewards program as a national partnership with Dairy Queen. The structure: a verifiable reading log on the BrantVale platform tracks each book and quiz completion. When a student hits five, they receive a unique redemption code.

"We wanted a reward that felt real," said the BrantVale team. "A Blizzard isn't a sticker. It's a thing you go get. With your family. And you tell them why you earned it."

The program is designed from the ground up to be accessible. No subscription required for Reading Rewards participation. No fees. If a school or family can't afford the books, BrantVale will find a way to get them there.

Reading Rewards launches with Year 1 of the Young Readers Initiative. Schools and community partners interested in early access can reach out through the Partner & Sponsor Lounge.""",
        "author_name": "BrantVale Staff",
        "category": "announcement",
        "is_published": True,
        "is_featured": True,
        "published_at": "2026-05-10",
        "cover_image_url": None,
    },
    {
        "id": "art-008",
        "title": "The Economic Case for Reading: What Happens to a Child Who Can't",
        "slug": "economic-case-for-reading-third-grade",
        "summary": "Third grade is the pivot. Children who can't read by the end of third grade are four times more likely to drop out of high school. The downstream cost to families, communities, and government is enormous. BrantVale is building the program that changes the number.",
        "body": """The research is not new. It has been replicated in dozens of studies across thirty years.

Children who cannot read proficiently by the end of third grade are four times more likely to drop out of high school before graduation. High school dropouts earn significantly less over a lifetime, are more likely to need public assistance, and are more likely to become involved in the criminal justice system.

The cost of one child not learning to read is not just personal. It is a liability that gets paid by the entire system — schools, social services, corrections, healthcare — over decades.

BrantVale's answer to this is not a government program and not a charity campaign. It is a reading community that makes reading the most interesting thing available to an 8-year-old.

The Young Readers Initiative is built on a simple theory: kids don't avoid books because reading is hard. They avoid books because reading has never been made worth their time. When you give them stories they actually want to read, groups they actually want to belong to, and rewards they actually want to earn — they read.

The program is designed to be replicable at scale. One school, fifty schools, five thousand schools. The structure is the same. The cost per student goes down as the network grows.

For every policy maker, foundation director, school superintendent, or business leader asking what can be done: this is what can be done. Contact BrantVale through the Partner & Sponsor Lounge to discuss bringing the program to your community.""",
        "author_name": "BrantVale Staff",
        "category": "reading",
        "is_published": True,
        "is_featured": False,
        "published_at": "2026-06-01",
        "cover_image_url": None,
    },
    {
        "id": "art-009",
        "title": "How BrantVale Groups Work: The Draw, the Nomination, and Why Both Matter",
        "slug": "how-brantvale-groups-work-draw-nomination",
        "summary": "BrantVale fills its reading groups through two pools: the Draw and the Nomination. Here's how they work and why the system is designed this way.",
        "body": """BrantVale reading groups are not open enrollment. There are a limited number of seats in each group, and they fill in a specific way.

**The Draw Pool**

Anyone can enter the Draw. When a group has open seats, BrantVale randomly selects members from the Draw pool who have expressed interest. The lottery is public and verifiable — every Draw is announced in World News.

The Draw ensures that someone who just found BrantVale yesterday has the same chance at a seat as someone who has been here since launch. No advantage for being first. No advantage for knowing the right people.

**The Nomination Pool**

Existing BrantVale members in good standing can nominate someone — a friend, a family member, a student, a neighbor — for a group seat. Nominations bypass the lottery but are reviewed before acceptance.

Nominations are not automatic. The person being nominated has to want to be there. And the person doing the nominating has to vouch for them.

**Why Both**

The Draw alone would fill groups with people who are interested but not committed. The Nomination alone would fill groups with the same social networks over and over — people nominating people exactly like themselves.

Together, the two pools keep the groups diverse and the commitment real.

Group signups open on the platform. The next Draw for the Reading Circle and Young Readers Room is announced on the first of each month.""",
        "author_name": "BrantVale Staff",
        "category": "news",
        "is_published": True,
        "is_featured": False,
        "published_at": "2026-07-14",
        "cover_image_url": None,
    },
    {
        "id": "art-006",
        "title": "Video Book Trailers Are Here: See BrantVale Books Come to Life",
        "slug": "video-book-trailers-launch",
        "summary": "BrantVale now offers AI-generated video book trailers. Authors can order a 15, 45, or 90-second trailer for any book — ready to share on social media.",
        "body": "Books deserve trailers. Movies get them. TV shows get them. Now books do too.\n\nBrantVale has launched its Video Book Trailer service — AI-generated short-form video trailers for any book in the BrantVale Series, or for independent authors who want to promote their work.\n\nThree lengths. Three price points. No subscription, no credits, no traps.\n\n- **15 seconds** — $30. Perfect for a social media reel or a teaser.\n- **45 seconds** — $90. The sweet spot for a full story hook.\n- **90 seconds** — $180. The full narrative trailer.\n\nAdd the Social Pack for $8 and get your video reformatted in four sizes: vertical for TikTok and Reels, square for Instagram and Facebook, horizontal for YouTube and X, plus the master file.\n\nOrders are fulfilled through the dashboard. Upload your cover, describe your book, and your trailer is in production. No phone calls, no waiting for a quote.\n\nFind it under Book Trailers in the BrantVale dashboard.",
        "author_name": "BrantVale Staff",
        "category": "announcement",
        "is_published": True,
        "is_featured": False,
        "published_at": "2026-04-20",
    },
]


async def seed_articles(db: AsyncSession):
    """Seed the official articles if they don't exist yet."""
    for data in SEED_ARTICLES:
        result = await db.execute(select(NewsArticle).where(NewsArticle.id == data["id"]))
        existing = result.scalar_one_or_none()
        if not existing:
            pub_date = data.get("published_at")
            article = NewsArticle(
                id=data["id"],
                title=data["title"],
                slug=data["slug"],
                body=data["body"],
                summary=data.get("summary"),
                author_name=data.get("author_name", "BrantVale Staff"),
                category=data.get("category", "news"),
                is_published=data.get("is_published", False),
                is_featured=data.get("is_featured", False),
                published_at=datetime.fromisoformat(pub_date) if pub_date else None,
            )
            db.add(article)
    await db.commit()


def _article_to_dict(a: NewsArticle) -> dict:
    return {
        "id": a.id,
        "title": a.title,
        "slug": a.slug,
        "summary": a.summary,
        "body": a.body,
        "author_name": a.author_name,
        "category": a.category,
        "is_published": a.is_published,
        "is_featured": a.is_featured,
        "published_at": a.published_at.date().isoformat() if a.published_at else None,
        "cover_image_url": a.cover_image_url,
    }


class ArticleCreate(BaseModel):
    title: str
    slug: str
    body: str
    summary: Optional[str] = None
    author_name: str = "BrantVale Staff"
    category: str = "news"
    is_featured: bool = False


@router.get("")
async def list_articles(
    category: Optional[str] = None,
    featured_only: bool = False,
    db: AsyncSession = Depends(get_db),
):
    await seed_articles(db)
    query = select(NewsArticle).where(NewsArticle.is_published == True)
    if category:
        query = query.where(NewsArticle.category == category)
    if featured_only:
        query = query.where(NewsArticle.is_featured == True)
    query = query.order_by(NewsArticle.published_at.desc())
    result = await db.execute(query)
    articles = [_article_to_dict(a) for a in result.scalars().all()]
    return {"articles": articles, "total": len(articles)}


@router.get("/featured")
async def featured_articles(db: AsyncSession = Depends(get_db)):
    await seed_articles(db)
    result = await db.execute(
        select(NewsArticle)
        .where(NewsArticle.is_published == True, NewsArticle.is_featured == True)
    )
    articles = [_article_to_dict(a) for a in result.scalars().all()]
    return {"articles": articles}


@router.get("/{slug}")
async def get_article(slug: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(NewsArticle).where(
            (NewsArticle.slug == slug) | (NewsArticle.id == slug)
        )
    )
    article = result.scalar_one_or_none()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    return _article_to_dict(article)


@router.delete("/{article_id}")
async def delete_article(article_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(NewsArticle).where(
            (NewsArticle.id == article_id) | (NewsArticle.slug == article_id)
        )
    )
    article = result.scalar_one_or_none()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found")
    await db.delete(article)
    await db.commit()
    return {"deleted": article_id}


@router.post("")
async def create_article(body: ArticleCreate, db: AsyncSession = Depends(get_db)):
    existing = await db.execute(select(NewsArticle).where(NewsArticle.slug == body.slug))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="Slug already exists")
    article = NewsArticle(
        id=str(uuid.uuid4()),
        title=body.title,
        slug=body.slug,
        body=body.body,
        summary=body.summary,
        author_name=body.author_name,
        category=body.category,
        is_featured=body.is_featured,
        is_published=False,
        published_at=None,
    )
    db.add(article)
    await db.commit()
    await db.refresh(article)
    return _article_to_dict(article)
