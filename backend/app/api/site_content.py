import uuid
from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.database.session import get_db
from app.integrations.cloudinary import upload_image
from app.models import SiteContent, User
from app.schemas.site_content import SiteContentPayload

router = APIRouter(tags=["site content"])
MAX_IMAGE_SIZE = 5 * 1024 * 1024
IMAGE_SIGNATURES = {
    "image/jpeg": lambda data: data.startswith(b"\xff\xd8\xff"),
    "image/png": lambda data: data.startswith(b"\x89PNG\r\n\x1a\n"),
    "image/webp": lambda data: data.startswith(b"RIFF") and data[8:12] == b"WEBP",
}


def _read_site_content(db: Session) -> SiteContentPayload:
    record = db.get(SiteContent, "default")
    if record is None:
        return SiteContentPayload()
    return SiteContentPayload.model_validate(record.content)


@router.get("/public/site-content", response_model=SiteContentPayload)
def get_public_site_content(
    response: Response,
    db: Session = Depends(get_db),
) -> SiteContentPayload:
    response.headers["Cache-Control"] = "no-store"
    return _read_site_content(db)


@router.get("/admin/site-content", response_model=SiteContentPayload)
def get_admin_site_content(
    _admin: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
) -> SiteContentPayload:
    return _read_site_content(db)


@router.put("/admin/site-content", response_model=SiteContentPayload)
def update_site_content(
    data: SiteContentPayload,
    _admin: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
) -> SiteContentPayload:
    record = db.get(SiteContent, "default")
    if record is None:
        record = SiteContent(id="default", content=data.model_dump(mode="json"))
        db.add(record)
    else:
        record.content = data.model_dump(mode="json")
    db.commit()
    db.refresh(record)
    return SiteContentPayload.model_validate(record.content)


@router.post("/admin/site-content/upload-image")
def upload_site_image(
    purpose: Literal["header-logo", "footer-logo", "favicon", "hero-image"] = Query(...),
    file: UploadFile = File(...),
    _admin: User = Depends(require_permission("settings.manage")),
) -> dict[str, str]:
    content_type = file.content_type or ""
    signature_check = IMAGE_SIGNATURES.get(content_type)
    if signature_check is None:
        raise HTTPException(415, "Choose a JPEG, PNG, or WebP image.")
    if purpose == "favicon" and content_type != "image/png":
        raise HTTPException(415, "Favicon uploads must be PNG images.")

    image = file.file.read(MAX_IMAGE_SIZE + 1)
    if len(image) > MAX_IMAGE_SIZE:
        raise HTTPException(413, "Site images must be 5 MB or smaller.")
    if not signature_check(image):
        raise HTTPException(415, "The uploaded file is not a valid supported image.")

    image_url = upload_image(image, content_type, f"workbit/site/{purpose}-{uuid.uuid4()}")
    return {"image_url": image_url}
