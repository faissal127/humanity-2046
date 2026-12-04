"""Vérification et stockage sécurisé des images téléversées.

- Type vérifié par signature binaire (magic bytes), pas par l'extension ni le Content-Type.
- PNG, JPEG, WEBP uniquement (pas de SVG : risque XSS).
- Taille maximale configurable.
- Nom de fichier aléatoire : aucun chemin fourni par l'utilisateur n'est réutilisé.
"""
import secrets

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

SIGNATURES = {
    b"\x89PNG\r\n\x1a\n": "png",
    b"\xff\xd8\xff": "jpg",
}


def detect_image_type(head: bytes) -> str | None:
    for sig, ext in SIGNATURES.items():
        if head.startswith(sig):
            return ext
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    return None


async def save_image(file: UploadFile) -> str:
    s = get_settings()
    data = await file.read(s.max_upload_bytes + 1)
    if len(data) > s.max_upload_bytes:
        raise HTTPException(413,
                            f"Image trop volumineuse (max {s.max_upload_bytes // (1024 * 1024)} Mo).")
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Fichier vide.")
    ext = detect_image_type(data[:16])
    if ext is None:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                            "Format non autorisé : PNG, JPEG ou WEBP uniquement.")
    s.upload_dir.mkdir(parents=True, exist_ok=True)
    name = f"{secrets.token_hex(16)}.{ext}"
    (s.upload_dir / name).write_bytes(data)
    return f"/uploads/{name}"
