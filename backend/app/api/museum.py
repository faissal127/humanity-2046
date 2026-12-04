"""Routes publiques du musée : salles, catégories, innovations, frise, statistiques."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models import Category, Exhibition, Innovation
from app.schemas import CategoryOut, ExhibitionDetail, ExhibitionOut, InnovationDetail, Page
from app.services.serializers import exhibition_out, innovation_out

router = APIRouter(tags=["museum"])


def _counts(db: Session) -> dict[int, int]:
    return dict(db.execute(select(Innovation.exhibition_id, func.count()).group_by(Innovation.exhibition_id)).all())


@router.get("/exhibitions", response_model=list[ExhibitionOut])
def list_exhibitions(db: Session = Depends(get_db)):
    counts = _counts(db)
    rows = db.execute(select(Exhibition).order_by(Exhibition.order)).scalars().all()
    return [exhibition_out(e, counts.get(e.id, 0)) for e in rows]


@router.get("/exhibitions/{slug}", response_model=ExhibitionDetail)
def get_exhibition(slug: str, db: Session = Depends(get_db)):
    e = db.execute(select(Exhibition).where(Exhibition.slug == slug)).scalar_one_or_none()
    if not e:
        raise HTTPException(404, "Salle introuvable.")
    invs = sorted(e.innovations, key=lambda i: i.year)
    base = exhibition_out(e, len(invs))
    return ExhibitionDetail(**base.model_dump(), innovations=[innovation_out(i) for i in invs])


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return db.execute(select(Category).order_by(Category.name)).scalars().all()


@router.get("/innovations", response_model=Page)
def list_innovations(
    db: Session = Depends(get_db),
    q: str | None = Query(None, max_length=100),
    exhibition: str | None = Query(None, max_length=64),
    category: int | None = None,
    year_from: int = Query(2006, ge=2006, le=2046),
    year_to: int = Query(2046, ge=2006, le=2046),
    kind: str | None = Query(None, pattern="^(real|fiction)$"),
    featured: bool | None = None,
    limit: int = Query(100, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    stmt = select(Innovation).join(Exhibition).where(Innovation.year.between(year_from, year_to))
    if q:
        like = f"%{q.strip()}%"  # paramètre lié : aucune injection SQL possible
        stmt = stmt.where(or_(Innovation.name.ilike(like), Innovation.summary.ilike(like),
                              Innovation.inventor.ilike(like), Innovation.description.ilike(like)))
    if exhibition:
        stmt = stmt.where(Exhibition.slug == exhibition)
    if category:
        stmt = stmt.where(Innovation.category_id == category)
    if kind:
        stmt = stmt.where(Innovation.is_fictional.is_(kind == "fiction"))
    if featured is not None:
        stmt = stmt.where(Innovation.featured.is_(featured))
    total = db.execute(select(func.count()).select_from(stmt.subquery())).scalar_one()
    rows = db.execute(stmt.order_by(Innovation.year, Innovation.name).offset(offset).limit(limit)).scalars().unique().all()
    return Page(items=[innovation_out(i) for i in rows], total=total)


@router.get("/innovations/{slug}", response_model=InnovationDetail)
def get_innovation(slug: str, db: Session = Depends(get_db)):
    i = db.execute(select(Innovation).where(Innovation.slug == slug)).scalar_one_or_none()
    if not i:
        raise HTTPException(404, "Innovation introuvable.")
    related = db.execute(
        select(Innovation).where(Innovation.exhibition_id == i.exhibition_id, Innovation.id != i.id)
        .order_by(func.abs(Innovation.year - i.year)).limit(3)
    ).scalars().unique().all()
    return InnovationDetail(**innovation_out(i).model_dump(), related=[innovation_out(r) for r in related])


@router.get("/timeline")
def timeline(db: Session = Depends(get_db)):
    """Innovations regroupées par année (2006 → 2046)."""
    rows = db.execute(select(Innovation).order_by(Innovation.year)).scalars().unique().all()
    years: dict[int, list] = {y: [] for y in range(2006, 2047)}
    for i in rows:
        years[i.year].append(innovation_out(i).model_dump())
    return [{"year": y, "is_fiction_period": y > 2026, "items": items} for y, items in years.items()]


@router.get("/stats/public")
def public_stats(db: Session = Depends(get_db)):
    total = db.execute(select(func.count(Innovation.id))).scalar_one()
    fiction = db.execute(select(func.count(Innovation.id)).where(Innovation.is_fictional.is_(True))).scalar_one()
    rooms = db.execute(select(func.count(Exhibition.id))).scalar_one()
    return {"innovations": total, "historical": total - fiction, "fictional": fiction, "rooms": rooms,
            "years": 41}
