from app.utils.image_upload import save_image

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import get_current_user, require_admin
from app.utils.image_upload import save_image, delete_image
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
async def upload_return_images(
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

    MAX_FILES = 5

    if len(files) > MAX_FILES:
        raise HTTPException(
            status_code=422,
            detail=f"Chỉ được tải tối đa {MAX_FILES} ảnh"
        )

    image_urls = []

    try:
        for file in files:
            image_url = save_image(
                file=file,
                folder="returns"
            )
            image_urls.append(image_url)

        return {
            "image_urls": image_urls
        }

    except Exception:
        for image_url in image_urls:
            delete_image(image_url)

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
