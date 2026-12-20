
from pathlib import Path
from uuid import uuid4
from io import BytesIO

from fastapi import UploadFile, HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError


# Thư mục gốc lưu ảnh: src/backend/uploads
UPLOAD_ROOT = Path(__file__).resolve().parents[2] / "uploads"

MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_FORMATS = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp",
}

ALLOWED_FOLDERS = {
    "avatars",
    "products",
    "reviews",
    "blogs",
    "returns",
}


async def save_image(file: UploadFile, folder: str) -> str:
    """
    Kiểm tra và lưu ảnh vào thư mục tương ứng.
    Trả về đường dẫn ảnh để lưu vào database.
    """

    if folder not in ALLOWED_FOLDERS:
        raise HTTPException(
            status_code=400,
            detail="Invalid upload folder"
        )

    content = await file.read(MAX_FILE_SIZE + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail="File is empty"
        )

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Image size must not exceed 5MB"
        )

    try:
        image = Image.open(BytesIO(content))

        image_format = image.format

        if image_format not in ALLOWED_FORMATS:
            raise HTTPException(
                status_code=400,
                detail="Only JPEG, PNG and WEBP images are allowed"
            )

        image.verify()

        # Mở lại ảnh để xử lý EXIF orientation
        image = Image.open(BytesIO(content))
        image = ImageOps.exif_transpose(image)

        extension = ALLOWED_FORMATS[image_format]
        filename = f"{uuid4().hex}{extension}"

        save_dir = UPLOAD_ROOT / folder
        save_dir.mkdir(parents=True, exist_ok=True)

        save_path = save_dir / filename

        if image_format == "JPEG":
            if image.mode not in ("RGB", "L"):
                image = image.convert("RGB")

        image.save(save_path, format=image_format)

        return f"/uploads/{folder}/{filename}"

    except UnidentifiedImageError:
        raise HTTPException(
            status_code=400,
            detail="Invalid image file"
        )


def delete_image(image_url: str | None) -> None:
    """Xóa ảnh thuộc thư mục uploads của hệ thống."""

    if not image_url:
        return

    filename = Path(image_url).name
    folder = Path(image_url).parent.name

    if folder not in ALLOWED_FOLDERS or not filename:
        return

    image_path = UPLOAD_ROOT / folder / filename

    if image_path.is_file():
        image_path.unlink()