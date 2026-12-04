"""Conversion des entités ORM en schémas de réponse."""
from app.models import Exhibition, Innovation, Quiz, User
from app.schemas import ExhibitionOut, InnovationOut, QuizSummary, UserOut


def user_out(u: User) -> UserOut:
    return UserOut(id=u.id, email=u.email, username=u.username, role=u.role_name,
                   is_active=u.is_active, must_change_password=u.must_change_password,
                   created_at=u.created_at)


def innovation_out(i: Innovation) -> InnovationOut:
    return InnovationOut(
        id=i.id, slug=i.slug, name=i.name, year=i.year, summary=i.summary,
        description=i.description, how_it_works=i.how_it_works, problem_solved=i.problem_solved,
        impact=i.impact, inventor=i.inventor, is_fictional=i.is_fictional, sources=i.sources or [],
        image_url=i.image_url, video_url=i.video_url, model_shape=i.model_shape, featured=i.featured,
        exhibition_id=i.exhibition_id, exhibition_slug=i.exhibition.slug,
        exhibition_name=i.exhibition.name, exhibition_color=i.exhibition.color,
        category_id=i.category_id, category_name=i.category.name if i.category else None,
    )


def exhibition_out(e: Exhibition, count: int = 0) -> ExhibitionOut:
    data = ExhibitionOut.model_validate(e)
    data.innovation_count = count
    return data


def quiz_summary(q: Quiz) -> QuizSummary:
    return QuizSummary(
        id=q.id, slug=q.slug, title=q.title, description=q.description, difficulty=q.difficulty,
        time_limit_seconds=q.time_limit_seconds,
        exhibition_slug=q.exhibition.slug if q.exhibition else None,
        question_count=len(q.questions),
    )
