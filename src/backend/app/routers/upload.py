from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.core.security import get_current_user
from app.utils.image_upload import save_image


router = APIRouter(
    prefix="/api/upload",
    tags=["Upload"]
)


@router.post("/image")
async def upload_image(
    folder: Literal["avatars", "products", "reviews", "blogs"],
    file: UploadFile = File(...),
    current_user=Depends(get_current_user)
):
    # Chỉ Admin được upload ảnh sản phẩm
    if folder == "products" and current_user.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Only admin can upload product images"
        )

    image_url = await save_image(
        file=file,
        folder=folder
    )

    return {
        "message": "Image uploaded successfully",
        "image_url": image_url
    }