
from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.core.security import get_current_user
from app.utils.image_upload import save_image


router = APIRouter(
    prefix="/api/upload",
    tags=["Upload"]
)


@router.post("/image")
def upload_image(
    folder: Literal[
        "avatars",
        "products",
        "reviews",
        "blogs",
        "returns"
    ],
    file: UploadFile = File(...),
    current_user=Depends(get_current_user)
):
    try:
        if not file.filename:
            raise HTTPException(
                status_code=422,
                detail="Tên file không hợp lệ",
            )

        extension = file.filename.rsplit(".", 1)[-1].lower() \
            if "." in file.filename else ""
        if extension not in {"jpg", "jpeg", "png"}:
            raise HTTPException(
                status_code=415,
                detail="Chỉ hỗ trợ file JPG hoặc PNG",
            )

        if folder == "products" and current_user.role != "admin":
            raise HTTPException(
                status_code=403,
                detail="Only admin can upload product images"
            )

        image_url = save_image(
            file=file,
            folder=folder
        )

        return {
            "message": "Image uploaded successfully",
            "image_url": image_url
        }

    finally:
        file.file.close()