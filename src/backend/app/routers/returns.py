from datetime import datetime

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    status,
)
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
    ReturnImageUploadRequest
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
def upload_return_images(
    order_id: int,
    data: ReturnImageUploadRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    order = repo.get_order_by_id(db, order_id)

    if not order or order.user_id != current_user.user_id:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy đơn hàng"
        )

    if any(
        not url.startswith("/uploads/returns/")
        for url in data.image_urls
    ):
        raise HTTPException(
            status_code=422,
            detail="URL ảnh không hợp lệ"
        )

    return {
        "image_urls": data.image_urls
    }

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
# 4.1 ADMIN - GET RETURNS
# GET /admin/returns
# =====================================================

@router.get(
    "/admin/returns",
    response_model=ReturnListResponse,
)
def get_admin_returns(
    status_filter: str | None = Query(default=None, alias="status"),
    refund_status: str | None = Query(default=None),
    keyword: str | None = Query(default=None),
    date_from: datetime | None = Query(default=None, alias="from"),
    date_to: datetime | None = Query(default=None, alias="to"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    admin=Depends(require_admin),
):
    return return_service.get_admin_returns(
        db=db,
        status_filter=status_filter,
        refund_status=refund_status,
        keyword=keyword,
        date_from=date_from,
        date_to=date_to,
        page=page,
        limit=limit,
    )


@router.get(
    "/admin/returns/{return_id}",
    response_model=ReturnDetailResponse,
)
def get_admin_return_detail(
    return_id: int,
    db: Session = Depends(get_db),
    admin=Depends(require_admin),
):
    return return_service.get_admin_return_detail(
        db=db,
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
