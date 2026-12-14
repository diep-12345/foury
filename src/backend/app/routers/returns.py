
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from PIL import Image
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import get_current_user, require_admin

from app.schemas.returns import (
    ReturnCreate,
    ReturnCreateResponse,
    ReturnImageUploadResponse,
    ReturnListResponse,
    ReturnDetailResponse,
    ReturnDecisionRequest,
    ReturnDecisionResponse,
    ReturnProcessingStatusRequest,
    ReturnProcessingStatusResponse,
    RefundCreateRequest,
    RefundCreateResponse,
)

from app.services import return_service
from app.repositories import return_repository as repo


router = APIRouter(tags=["Returns"])

# =====================================================
# UPLOAD CONFIGURATION
# =====================================================

UPLOAD_DIR = Path(__file__).resolve().parents[1] / "uploads" / "returns"

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
MAX_FILES = 5

ALLOWED_FORMATS = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp",
}


# =====================================================
# 1. CREATE RETURN REQUEST
# POST /orders/{order_id}/returns
# =====================================================

@router.post(
    "/orders/{order_id}/returns",
    response_model=ReturnCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_return(
    order_id: int,
    data: ReturnCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return return_service.create_return_request(
        db=db,
        user=current_user,
        order_id=order_id,
        data=data,
    )


# =====================================================
# 2. UPLOAD RETURN IMAGES
# POST /orders/{order_id}/returns/images
# =====================================================

@router.post(
    "/orders/{order_id}/returns/images",
    response_model=ReturnImageUploadResponse,
)
def upload_return_images(
    order_id: int,
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    order = repo.get_order_by_id(db, order_id)

    if not order or order.user_id != current_user.user_id:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy đơn hàng"
        )

    if not files:
        raise HTTPException(
            status_code=422,
            detail="Vui lòng chọn ít nhất một ảnh"
        )

    if len(files) > MAX_FILES:
        raise HTTPException(
            status_code=422,
            detail=f"Chỉ được tải tối đa {MAX_FILES} ảnh"
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    saved_paths = []
    image_urls = []

    try:
        for file in files:
            content = file.file.read(MAX_FILE_SIZE + 1)

            if not content:
                raise HTTPException(
                    status_code=422,
                    detail="File ảnh không được để trống"
                )

            if len(content) > MAX_FILE_SIZE:
                raise HTTPException(
                    status_code=413,
                    detail="Mỗi ảnh không được vượt quá 5 MB"
                )

            try:
                image = Image.open(BytesIO(content))
                image.verify()

                image_format = image.format

            except Exception:
                raise HTTPException(
                    status_code=422,
                    detail=f"File {file.filename} không phải ảnh hợp lệ"
                )

            if image_format not in ALLOWED_FORMATS:
                raise HTTPException(
                    status_code=422,
                    detail="Chỉ chấp nhận ảnh JPEG, PNG hoặc WEBP"
                )

            extension = ALLOWED_FORMATS[image_format]
            filename = f"{uuid4().hex}{extension}"
            file_path = UPLOAD_DIR / filename

            with open(file_path, "wb") as output:
                output.write(content)

            saved_paths.append(file_path)
            image_urls.append(f"/uploads/returns/{filename}")

        return {
            "image_urls": image_urls
        }

    except Exception:
        for path in saved_paths:
            if path.exists():
                path.unlink()

        raise

    finally:
        for file in files:
            file.file.close()


# =====================================================
# 3. GET MY RETURNS
# GET /returns/my
# =====================================================

@router.get(
    "/returns/my",
    response_model=ReturnListResponse,
)
def get_my_returns(
    status_filter: str | None = Query(
        default=None,
        alias="status",
        pattern="^(pending|approved|rejected)$",
    ),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return return_service.get_my_returns(
        db=db,
        user=current_user,
        status_filter=status_filter,
        page=page,
        limit=limit,
    )


# =====================================================
# 4. GET RETURN DETAIL
# GET /returns/{return_id}
# =====================================================

@router.get(
    "/returns/{return_id}",
    response_model=ReturnDetailResponse,
)
def get_return_detail(
    return_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return return_service.get_return_detail(
        db=db,
        user=current_user,
        return_id=return_id,
    )


# =====================================================
# 5. ADMIN - APPROVE / REJECT
# PATCH /admin/returns/{return_id}/decision
# =====================================================

@router.patch(
    "/admin/returns/{return_id}/decision",
    response_model=ReturnDecisionResponse,
)
def decide_return(
    return_id: int,
    data: ReturnDecisionRequest,
    db: Session = Depends(get_db),
    admin=Depends(require_admin),
):
    return return_service.decide_return_request(
        db=db,
        admin=admin,
        return_id=return_id,
        data=data,
    )


# =====================================================
# 6. ADMIN - UPDATE PROCESSING STATUS
# PATCH /admin/returns/{return_id}/status
# =====================================================

@router.patch(
    "/admin/returns/{return_id}/status",
    response_model=ReturnProcessingStatusResponse,
)
def update_return_status(
    return_id: int,
    data: ReturnProcessingStatusRequest,
    db: Session = Depends(get_db),
    admin=Depends(require_admin),
):
    return return_service.update_return_processing_status(
        db=db,
        admin=admin,
        return_id=return_id,
        data=data,
    )


# =====================================================
# 7. ADMIN - RECORD REFUND
# POST /admin/returns/{return_id}/refund
# =====================================================

@router.post(
    "/admin/returns/{return_id}/refund",
    response_model=RefundCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
def record_refund(
    return_id: int,
    data: RefundCreateRequest,
    db: Session = Depends(get_db),
    admin=Depends(require_admin),
):
    return return_service.record_refund(
        db=db,
        admin=admin,
        return_id=return_id,
        data=data,
    )
