"""Schémas Pydantic : validation stricte des entrées et forme des réponses."""
import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, HttpUrl, field_validator

_CTRL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def _clean(v: str) -> str:
    """Supprime les caractères de contrôle et les espaces superflus.
    Le texte est stocké brut : l'échappement HTML est fait à l'affichage (React)."""
    return _CTRL.sub("", v).strip()


def Text(min_len: int = 0, max_len: int = 1000):
    return Annotated[str, AfterValidator(_clean), Field(min_length=min_len, max_length=max_len)]


SLUG = Annotated[str, Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", min_length=2, max_length=96)]


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- Authentification ----------
class RegisterIn(BaseModel):
    email: EmailStr
    username: Annotated[str, Field(pattern=r"^[A-Za-z0-9_\-.]{3,40}$")]
    password: str = Field(min_length=10, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ChangePasswordIn(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=10, max_length=128)


class UserOut(ORM):
    id: int
    email: str
    username: str
    role: str
    is_active: bool
    must_change_password: bool
    created_at: datetime


# ---------- Musée ----------
class ExhibitionOut(ORM):
    id: int
    slug: str
    name: str
    tagline: str
    description: str
    color: str
    icon: str
    architecture: str
    position_x: float
    position_z: float
    order: int
    innovation_count: int = 0


class ExhibitionUpdate(BaseModel):
    name: Text(2, 120)
    tagline: Text(0, 255)
    description: Text(0, 4000)
    color: Annotated[str, Field(pattern=r"^#[0-9a-fA-F]{6}$")]


class CategoryOut(ORM):
    id: int
    slug: str
    name: str
    exhibition_id: int | None


class CategoryIn(BaseModel):
    slug: SLUG
    name: Text(2, 120)
    exhibition_id: int | None = None


class Source(BaseModel):
    label: Text(1, 200)
    url: HttpUrl


class InnovationBase(BaseModel):
    name: Text(2, 160)
    year: int = Field(ge=2006, le=2046)
    summary: Text(10, 400)
    description: Text(10, 6000)
    how_it_works: Text(0, 4000) = ""
    problem_solved: Text(0, 4000) = ""
    impact: Text(0, 4000) = ""
    inventor: Text(0, 255) = ""
    is_fictional: bool = False
    sources: list[Source] = Field(default_factory=list, max_length=10)
    image_url: str | None = Field(default=None, max_length=500)
    video_url: HttpUrl | None = None
    model_shape: Literal["crystal", "sphere", "torus", "helix", "cube", "ring", "rocket", "leaf"] = "crystal"
    featured: bool = False

    @field_validator("image_url")
    @classmethod
    def _image_url(cls, v: str | None) -> str | None:
        if v in (None, ""):
            return None
        if v.startswith("/uploads/") and re.fullmatch(r"/uploads/[a-f0-9]{32}\.(png|jpg|webp)", v):
            return v
        if v.startswith("https://"):
            return v
        raise ValueError("URL d'image invalide (https:// ou fichier téléversé).")


class InnovationIn(InnovationBase):
    slug: SLUG
    exhibition_id: int
    category_id: int | None = None


class InnovationOut(ORM):
    id: int
    slug: str
    name: str
    year: int
    summary: str
    description: str
    how_it_works: str
    problem_solved: str
    impact: str
    inventor: str
    is_fictional: bool
    sources: list[dict]
    image_url: str | None
    video_url: str | None
    model_shape: str
    featured: bool
    exhibition_id: int
    exhibition_slug: str
    exhibition_name: str
    exhibition_color: str
    category_id: int | None
    category_name: str | None


class ExhibitionDetail(ExhibitionOut):
    innovations: list[InnovationOut]


class InnovationDetail(InnovationOut):
    related: list[InnovationOut] = []


class Page(BaseModel):
    items: list[InnovationOut]
    total: int


# ---------- Quiz ----------
class AnswerPublic(ORM):
    id: int
    text: str


class QuestionPublic(ORM):
    id: int
    text: str
    answers: list[AnswerPublic]


class QuizSummary(ORM):
    id: int
    slug: str
    title: str
    description: str
    difficulty: str
    time_limit_seconds: int | None
    exhibition_slug: str | None = None
    question_count: int = 0


class QuizPublic(QuizSummary):
    questions: list[QuestionPublic]


class QuizSubmitIn(BaseModel):
    answers: dict[int, int] = Field(max_length=100)  # question_id -> answer_id
    duration_seconds: int | None = Field(default=None, ge=0, le=36000)
    display_name: Text(0, 40) = ""


class QuestionResult(BaseModel):
    question_id: int
    question: str
    chosen_answer_id: int | None
    correct_answer_id: int
    correct_answer: str
    is_correct: bool
    explanation: str


class BadgeOut(ORM):
    code: str
    name: str
    description: str
    icon: str


class QuizResult(BaseModel):
    score: int
    total: int
    percent: int
    results: list[QuestionResult]
    new_badges: list[BadgeOut]


class LeaderboardEntry(BaseModel):
    display_name: str
    quiz_title: str
    percent: int
    score: int
    total: int
    duration_seconds: int | None
    created_at: datetime


# Administration des quiz
class AnswerIn(BaseModel):
    text: Text(1, 300)
    is_correct: bool = False


class QuestionIn(BaseModel):
    text: Text(3, 500)
    explanation: Text(0, 2000) = ""
    answers: list[AnswerIn] = Field(min_length=2, max_length=6)

    @field_validator("answers")
    @classmethod
    def _one_correct(cls, v: list[AnswerIn]) -> list[AnswerIn]:
        if sum(a.is_correct for a in v) != 1:
            raise ValueError("Chaque question doit avoir exactement une bonne réponse.")
        return v


class QuizIn(BaseModel):
    slug: SLUG
    title: Text(3, 160)
    description: Text(0, 2000) = ""
    difficulty: Literal["facile", "moyen", "difficile"] = "moyen"
    exhibition_id: int | None = None
    time_limit_seconds: int | None = Field(default=None, ge=30, le=3600)
    is_published: bool = True
    questions: list[QuestionIn] = Field(min_length=1, max_length=50)


class AnswerAdmin(ORM):
    id: int
    text: str
    is_correct: bool


class QuestionAdmin(ORM):
    id: int
    text: str
    explanation: str
    answers: list[AnswerAdmin]


class QuizAdmin(ORM):
    id: int
    slug: str
    title: str
    description: str
    difficulty: str
    exhibition_id: int | None
    time_limit_seconds: int | None
    is_published: bool
    questions: list[QuestionAdmin]


# ---------- Passeport ----------
class VisitIn(BaseModel):
    kind: Literal["room", "innovation"]
    slug: SLUG


class PassportOut(BaseModel):
    mode: Literal["guest", "account"]
    username: str | None
    rooms_visited: list[str]
    innovations_discovered: list[str]
    total_rooms: int
    total_innovations: int
    progress_percent: int
    scores: list[LeaderboardEntry]
    badges: list[BadgeOut]
    all_badges: list[BadgeOut]
    history: list[dict]


# ---------- Assistant ----------
class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: Text(1, 2000)


class ChatIn(BaseModel):
    message: Text(1, 500)
    history: list[ChatTurn] = Field(default_factory=list, max_length=12)


class ChatLink(BaseModel):
    label: str
    to: str


class ChatOut(BaseModel):
    reply: str
    mode: Literal["local", "claude"]
    links: list[ChatLink] = []
    suggestions: list[str] = []


# ---------- Propositions 2050 ----------
class ProposalOut(ORM):
    id: int
    name: str
    domain: str
    problem: str
    solution: str
    impact: str
    image_url: str | None
    author_name: str
    status: str
    featured: bool
    moderation_note: str
    created_at: datetime


class ModerateIn(BaseModel):
    status: Literal["approved", "rejected", "pending"]
    moderation_note: Text(0, 300) = ""
    featured: bool = False


class UserAdminUpdate(BaseModel):
    role: Literal["user", "editor", "admin"] | None = None
    is_active: bool | None = None


class AuditOut(ORM):
    id: int
    user_id: int | None
    action: str
    entity: str
    entity_id: str
    details: str
    ip: str
    created_at: datetime
