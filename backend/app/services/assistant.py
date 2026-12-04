"""AURA – Assistant Universel des Réussites de l'Humanité.

Deux modes, toujours signalés honnêtement au visiteur :
- « local » : moteur de règles + recherche pondérée dans la base de données du musée.
  Aucun modèle d'IA n'est utilisé dans ce mode.
- « claude » : si ANTHROPIC_API_KEY est défini côté serveur, la question est envoyée à
  un modèle Claude avec, comme contexte, les fiches du musée les plus pertinentes.
  En cas d'erreur, AURA repasse automatiquement en mode local.
"""
import logging
import random
import re
import unicodedata

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import Exhibition, Innovation
from app.schemas import ChatIn, ChatLink, ChatOut
from app.security.deps import Identity
from app.services.progress import innovations_discovered, rooms_visited

log = logging.getLogger("humanity2046.assistant")

STOPWORDS = set("""
a au aux avec ce ces cet cette dans de des du elle en est et etre il ils je la le les leur lui
ma mais me mes moi mon ne nos notre nous on ou par pas pour qu que qui quoi sa se ses son sur
ta te tes toi ton tu un une vos votre vous y c d j l m n s t qu est-ce quel quelle quels quelles
comment pourquoi quand parle parler explique expliquer dis dire moi peux peut veux voudrais
savoir connaitre sais donne donner the what is of about tell me plus tres bien faire fait
""".split())

ROOM_KEYWORDS = {
    "technologies-ia": ["ia", "intelligence", "artificielle", "robot", "quantique", "numerique", "technologie", "informatique", "ordinateur"],
    "medecine-sante": ["medecine", "sante", "vaccin", "maladie", "chirurgie", "medical", "genetique", "therapie", "hopital"],
    "environnement-climat": ["environnement", "climat", "ecologie", "energie", "solaire", "biodiversite", "planete", "recyclage", "carbone"],
    "transports-mobilite": ["transport", "mobilite", "voiture", "train", "avion", "vehicule", "electrique", "autonome"],
    "espace-sciences": ["espace", "spatial", "mars", "lune", "telescope", "astronomie", "fusee", "physique", "etoile", "planete"],
    "reussites-humaines": ["social", "education", "solidarite", "pauvrete", "eau", "humanitaire", "inclusion", "humain"],
}

TOURS = [
    ("Parcours Découverte (20 min)", "Une innovation phare par salle pour un premier tour du musée.",
     ["technologies-ia", "medecine-sante", "environnement-climat", "transports-mobilite", "espace-sciences", "reussites-humaines"]),
    ("Parcours Planète (15 min)", "Énergie, climat et mobilité durable.",
     ["environnement-climat", "transports-mobilite"]),
    ("Parcours Science & Cosmos (15 min)", "De l'ADN aux trous noirs.",
     ["medecine-sante", "espace-sciences"]),
]

HELP_TEXT = (
    "Pour visiter le musée : dans la ville 3D, faites glisser la souris pour tourner la caméra, "
    "utilisez la molette pour zoomer et les touches Z Q S D (ou les flèches) pour vous déplacer. "
    "Sur mobile : un doigt pour tourner, deux doigts pour zoomer. Cliquez sur un bâtiment puis sur "
    "« Visiter cette salle ». Vous pouvez aussi utiliser la frise chronologique, le catalogue, "
    "les quiz et votre passeport temporel depuis le menu."
)

FICTION_TEXT = (
    "Le musée distingue clairement deux périodes : de 2006 à 2026, les réalisations sont historiques "
    "et documentées (avec leurs sources) ; de 2027 à 2046, ce sont des projections imaginées par le "
    "musée, marquées du badge « Fiction 2027-2046 ». Ce ne sont pas des faits historiques, mais des "
    "scénarios plausibles pour inspirer la réflexion."
)


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFD", text.lower())
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9\s-]", " ", text)


def tokenize(text: str) -> list[str]:
    return [t for t in normalize(text).replace("-", " ").split() if t not in STOPWORDS and len(t) > 1]


def _match(qtok: str, words: set[str]) -> bool:
    if qtok in words:
        return True
    if len(qtok) >= 4:
        return any(w.startswith(qtok) or (len(w) >= 4 and qtok.startswith(w)) for w in words)
    return False


def score_innovation(qtokens: list[str], inv: Innovation) -> float:
    fields = [
        (inv.name, 4.0), (inv.inventor, 2.5),
        (inv.category.name if inv.category else "", 2.0),
        (inv.summary, 1.2), (inv.description, 0.6),
    ]
    score = 0.0
    for text, weight in fields:
        words = set(tokenize(text))
        score += sum(weight for q in qtokens if _match(q, words))
    return score


def search(db: Session, message: str, limit: int = 5) -> list[tuple[float, Innovation]]:
    qtokens = tokenize(message)
    if not qtokens:
        return []
    invs = db.execute(select(Innovation)).scalars().unique().all()
    scored = [(score_innovation(qtokens, i), i) for i in invs]
    scored = [s for s in scored if s[0] > 0]
    scored.sort(key=lambda s: (-s[0], s[1].year))
    return scored[:limit]


def _label(i: Innovation) -> str:
    return f"{i.name} ({i.year}{' · fiction' if i.is_fictional else ''})"


def _inv_link(i: Innovation) -> ChatLink:
    return ChatLink(label=_label(i), to=f"/innovations/{i.slug}")


def _room_link(e: Exhibition) -> ChatLink:
    return ChatLink(label=f"Salle : {e.name}", to=f"/salles/{e.slug}")


def explain(i: Innovation) -> str:
    status = ("⚠️ Invention FICTIVE imaginée par le musée (période 2027-2046)."
              if i.is_fictional else "✅ Réalisation historique documentée.")
    parts = [f"**{i.name}** – {i.year} · salle « {i.exhibition.name} »", status, i.summary]
    if i.how_it_works:
        parts.append(f"Fonctionnement : {i.how_it_works}")
    if i.impact:
        parts.append(f"Impact : {i.impact}")
    if i.inventor:
        parts.append(f"{'Porteur imaginé' if i.is_fictional else 'Inventeur / organisation'} : {i.inventor}")
    return "\n\n".join(parts)


class LocalEngine:
    def __init__(self, db: Session, ident: Identity):
        self.db = db
        self.ident = ident

    def rooms(self) -> list[Exhibition]:
        return list(self.db.execute(select(Exhibition).order_by(Exhibition.order)).scalars())

    def answer(self, message: str) -> ChatOut:
        norm = normalize(message)
        words = set(norm.split())
        rooms = self.rooms()
        default_sugg = ["Quelles sont les salles ?", "Propose-moi un parcours", "Qu'est-ce que CRISPR ?",
                        "Que s'est-il passé en 2015 ?"]

        if words & {"bonjour", "salut", "hello", "coucou", "bonsoir", "hey"} and len(tokenize(message)) <= 2:
            return ChatOut(mode="local", reply=(
                "Bonjour et bienvenue au musée HUMANITY 2046 ! Je suis AURA, votre guide. "
                "Je fonctionne actuellement en mode local : je réponds à partir de la base de "
                "connaissances du musée. Posez-moi une question sur une invention, une année ou une salle."),
                suggestions=default_sugg)

        if words & {"aide", "naviguer", "navigation", "utiliser", "controles", "commandes", "deplacer", "bouger"}:
            return ChatOut(mode="local", reply=HELP_TEXT,
                           links=[ChatLink(label="Ouvrir la ville 3D", to="/musee")], suggestions=default_sugg)

        # Année explicite
        year_match = re.search(r"\b(20[0-4]\d)\b", norm)
        if year_match:
            year = int(year_match.group(1))
            if 2006 <= year <= 2046:
                invs = self.db.execute(select(Innovation).where(Innovation.year == year)).scalars().unique().all()
                note = " (période de fiction : projections imaginées par le musée)" if year > 2026 else ""
                if invs:
                    lines = "\n".join(f"• {_label(i)} – {i.summary}" for i in invs)
                    return ChatOut(mode="local", reply=f"En {year}{note}, le musée présente :\n{lines}",
                                   links=[_inv_link(i) for i in invs[:5]] + [ChatLink(label="Frise chronologique", to="/frise")])
                near = self.db.execute(select(Innovation).order_by(
                    (Innovation.year - year) * (Innovation.year - year)).limit(3)).scalars().unique().all()
                return ChatOut(mode="local", reply=(
                    f"Le musée n'a pas encore de fiche pour {year}{note}. Années proches : "
                    + ", ".join(_label(i) for i in near) + "."), links=[_inv_link(i) for i in near])

        # Innovation précise
        results = search(self.db, message)
        if results and results[0][0] >= 3.5:
            best = results[0][1]
            # « Qui a inventé… ? » : parmi les fiches les plus proches, la plus ancienne est l'origine.
            if words & {"invente", "inventee", "inventeur", "inventrice", "decouvert", "decouverte", "origine", "premier", "premiere"}:
                close = [i for sc, i in results if sc >= 3.5]  # fiches dont le nom correspond
                best = min(close, key=lambda i: i.year)
            others = [i for _, i in results if i.id != best.id][:2]
            reply = explain(best)
            if others:
                reply += "\n\nÀ découvrir aussi : " + ", ".join(_label(i) for i in others) + "."
            return ChatOut(mode="local", reply=reply, links=[_inv_link(best)] + [_inv_link(i) for i in others],
                           suggestions=[f"Que s'est-il passé en {best.year} ?", "Propose-moi un parcours"])

        # Questions générales (après la recherche précise : « Qui a inventé CRISPR ? » doit donner la fiche)
        if words & {"fictif", "fictive", "fiction", "fictives", "fictifs", "vrai", "vraie", "reel", "reelle", "imaginaire"}:
            return ChatOut(mode="local", reply=FICTION_TEXT,
                           links=[ChatLink(label="Voir la frise 2006-2046", to="/frise")], suggestions=default_sugg)

        if words & {"recommande", "recommandation", "propose", "proposes", "parcours", "suggere", "suggestion",
                    "surprends", "visiter", "conseille"}:
            return self.recommend()

        # Salle mentionnée
        tokens = set(tokenize(message))
        room_scores = {slug: len(tokens & set(kws)) for slug, kws in ROOM_KEYWORDS.items()}
        best_slug = max(room_scores, key=room_scores.get)
        if room_scores[best_slug] > 0:
            room = next(r for r in rooms if r.slug == best_slug)
            invs = sorted(room.innovations, key=lambda i: i.year)
            lines = "\n".join(f"• {_label(i)}" for i in invs)
            return ChatOut(mode="local", reply=f"**{room.name}** – {room.tagline}\n\n{room.description}\n\nExpositions :\n{lines}",
                           links=[_room_link(room)] + [_inv_link(i) for i in invs[:3]])

        if words & {"salle", "salles", "batiment", "batiments", "exposition", "expositions", "musee"}:
            lines = "\n".join(f"• {r.name} – {r.tagline}" for r in rooms)
            return ChatOut(mode="local", reply=f"Le musée compte {len(rooms)} bâtiments :\n{lines}",
                           links=[_room_link(r) for r in rooms])

        if results:
            return ChatOut(mode="local", reply=(
                "Je ne suis pas certaine d'avoir compris. Voici les fiches qui s'en rapprochent le plus :\n"
                + "\n".join(f"• {_label(i)}" for _, i in results[:3])),
                links=[_inv_link(i) for _, i in results[:3]], suggestions=default_sugg)

        return ChatOut(mode="local", reply=(
            "Je n'ai pas trouvé de réponse dans la base du musée. Essayez avec le nom d'une invention, "
            "une année (2006-2046) ou un domaine (santé, climat, espace…)."), suggestions=default_sugg)

    def recommend(self) -> ChatOut:
        visited = set(rooms_visited(self.db, self.ident)) if self.ident.is_known else set()
        seen = set(innovations_discovered(self.db, self.ident)) if self.ident.is_known else set()
        rooms = self.rooms()
        unvisited = [r for r in rooms if r.slug not in visited]
        candidates = [i for r in (unvisited or rooms) for i in r.innovations if i.slug not in seen]
        random.shuffle(candidates)
        picks = candidates[:3]
        tour_text = "\n".join(f"• {name} : {desc}" for name, desc, _ in TOURS)
        intro = ("Selon votre passeport, il vous reste à découvrir : " + ", ".join(r.name for r in unvisited) + "."
                 if visited and unvisited else
                 "Bravo, vous avez visité toutes les salles !" if visited else
                 "Voici quelques idées pour commencer votre visite.")
        reply = f"{intro}\n\nParcours conseillés :\n{tour_text}"
        if picks:
            reply += "\n\nMes suggestions personnalisées :\n" + "\n".join(f"• {_label(i)} – {i.summary}" for i in picks)
        return ChatOut(mode="local", reply=reply,
                       links=[_inv_link(i) for i in picks] + [ChatLink(label="Visite guidée", to="/visite")],
                       suggestions=["Quelles sont les salles ?", "Comment naviguer ?"])


async def claude_answer(db: Session, payload: ChatIn) -> ChatOut | None:
    """Réponse via l'API Claude (si configurée). Retourne None en cas d'indisponibilité."""
    s = get_settings()
    if not s.anthropic_api_key:
        return None
    try:
        import anthropic
    except ImportError:
        return None

    hits = [i for _, i in search(db, payload.message, limit=6)]
    rooms = list(db.execute(select(Exhibition).order_by(Exhibition.order)).scalars())
    context = "\n".join(f"- Salle {r.name} (/salles/{r.slug}) : {r.tagline}" for r in rooms)
    context += "\n\nFiches pertinentes :\n" + "\n".join(
        f"- [{i.slug}] {i.name} ({i.year}, {'FICTION' if i.is_fictional else 'historique'}) : {i.summary} "
        f"Impact : {i.impact}" for i in hits) if hits else ""
    system = (
        "Tu es AURA, guide du musée numérique HUMANITY 2046. Réponds en français, simplement, en 120 mots "
        "maximum. Appuie-toi en priorité sur le contexte du musée fourni. Les fiches marquées FICTION "
        "(2027-2046) sont des projections imaginées : présente-les toujours comme fictives, jamais comme "
        "des faits. N'invente ni sources ni citations. Si tu ne sais pas, dis-le.\n\nContexte du musée :\n" + context
    )
    messages = [{"role": t.role, "content": t.content} for t in payload.history[-6:]]
    messages.append({"role": "user", "content": payload.message})
    # L'API exige que la conversation commence par un message utilisateur
    while messages and messages[0]["role"] != "user":
        messages.pop(0)
    try:
        client = anthropic.AsyncAnthropic(api_key=s.anthropic_api_key, timeout=30.0, max_retries=1)
        resp = await client.beta.messages.create(
            model=s.anthropic_model,
            max_tokens=2048,
            system=system,
            messages=messages,
            output_config={"effort": "low"},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
        if resp.stop_reason == "refusal":
            return None
        text = "".join(getattr(b, "text", "") for b in resp.content if b.type == "text").strip()
        if not text:
            return None
        return ChatOut(mode="claude", reply=text, links=[_inv_link(i) for i in hits[:3]])
    except anthropic.APIError as exc:
        log.warning("Claude indisponible, bascule en mode local : %s", type(exc).__name__)
        return None


async def answer(db: Session, ident: Identity, payload: ChatIn) -> ChatOut:
    result = await claude_answer(db, payload)
    if result is not None:
        return result
    return LocalEngine(db, ident).answer(payload.message)


def assistant_mode() -> str:
    return "claude" if get_settings().anthropic_api_key else "local"
