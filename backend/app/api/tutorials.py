import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.database.session import get_db
from app.integrations.cloudinary import upload_video
from app.models import TutorialVideo, User
from app.schemas.tutorials import TutorialVideoCreate, TutorialVideoRead

router = APIRouter(tags=["tutorial videos"])
MAX_VIDEO_SIZE = 50 * 1024 * 1024
VIDEO_TYPES = {"video/mp4", "video/webm"}
MAX_ACTIVE_TUTORIALS = 3


def _valid_video(data: bytes, content_type: str) -> bool:
    if content_type == "video/webm":
        return data.startswith(b"\x1a\x45\xdf\xa3")
    return len(data) >= 12 and data[4:8] == b"ftyp"


def _ensure_active_limit(db: Session, excluding_id: str | None = None) -> None:
    query = select(func.count(TutorialVideo.id)).where(TutorialVideo.is_active.is_(True))
    if excluding_id:
        query = query.where(TutorialVideo.id != excluding_id)
    if db.scalar(query) >= MAX_ACTIVE_TUTORIALS:
        raise HTTPException(409, "Only three tutorial videos can be published at once.")


@router.get("/public/tutorial-videos", response_model=list[TutorialVideoRead])
def list_public_tutorial_videos(db: Session = Depends(get_db)) -> list[TutorialVideo]:
    return list(
        db.scalars(
            select(TutorialVideo)
            .where(TutorialVideo.is_active.is_(True))
            .order_by(TutorialVideo.sort_order, TutorialVideo.created_at.desc())
            .limit(MAX_ACTIVE_TUTORIALS)
        ).all()
    )


@router.get("/admin/tutorial-videos", response_model=list[TutorialVideoRead])
def list_admin_tutorial_videos(
    _admin: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
) -> list[TutorialVideo]:
    return list(
        db.scalars(
            select(TutorialVideo).order_by(
                TutorialVideo.sort_order, TutorialVideo.created_at.desc()
            )
        ).all()
    )


@router.post("/admin/tutorial-videos/upload-video")
def upload_tutorial_video(
    file: UploadFile = File(...),
    _admin: User = Depends(require_permission("settings.manage")),
) -> dict[str, str]:
    content_type = file.content_type or ""
    if content_type not in VIDEO_TYPES:
        raise HTTPException(415, "Choose an MP4 or WebM video.")
    video = file.file.read(MAX_VIDEO_SIZE + 1)
    if len(video) > MAX_VIDEO_SIZE:
        raise HTTPException(413, "Tutorial videos must be 50 MB or smaller.")
    if not _valid_video(video, content_type):
        raise HTTPException(415, "The uploaded file is not a valid supported video.")
    return {
        "video_url": upload_video(
            video,
            content_type,
            f"workbit/tutorials/{uuid.uuid4()}",
        )
    }


@router.post(
    "/admin/tutorial-videos",
    response_model=TutorialVideoRead,
    status_code=status.HTTP_201_CREATED,
)
def create_tutorial_video(
    data: TutorialVideoCreate,
    _admin: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
) -> TutorialVideo:
    if data.is_active:
        _ensure_active_limit(db)
    tutorial = TutorialVideo(**data.model_dump())
    db.add(tutorial)
    db.commit()
    db.refresh(tutorial)
    return tutorial


@router.put("/admin/tutorial-videos/{tutorial_id}", response_model=TutorialVideoRead)
def update_tutorial_video(
    tutorial_id: str,
    data: TutorialVideoCreate,
    _admin: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
) -> TutorialVideo:
    tutorial = db.get(TutorialVideo, tutorial_id)
    if tutorial is None:
        raise HTTPException(404, "Tutorial video not found.")
    if data.is_active and not tutorial.is_active:
        _ensure_active_limit(db, excluding_id=tutorial.id)
    for field, value in data.model_dump().items():
        setattr(tutorial, field, value)
    db.commit()
    db.refresh(tutorial)
    return tutorial


@router.post(
    "/admin/tutorial-videos/{tutorial_id}/delete",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_tutorial_video(
    tutorial_id: str,
    _admin: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
) -> None:
    tutorial = db.get(TutorialVideo, tutorial_id)
    if tutorial is None:
        raise HTTPException(404, "Tutorial video not found.")
    db.delete(tutorial)
    db.commit()
