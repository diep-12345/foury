import re
from pathlib import Path
from uuid import uuid4
from io import BytesIO

from fastapi import UploadFile, HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError


UPLOAD_ROOT = Path(__file__).resolve().parents[2] / "uploads"

MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_FORMATS = {
    "JPEG": ".jpg",
    "PNG": ".png",
}

ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/png",
}

ALLOWED_FOLDERS = {
    "avatars",
    "products",
    "reviews",
    "blogs",
    "returns",
}

JPEG_SIGNATURE = b"\xff\xd8\xff"
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


IMAGE_URL_PATTERN = re.compile(
    r"^/uploads/(?P<folder>[a-z]+)/[0-9a-f]{32}\.(jpg|png)$"
)


def is_valid_image_url(image_url: str | None, folder: str) -> bool:
    """URL ảnh hợp lệ chỉ khi đúng dạng /uploads/<folder>/<uuid>.jpg|png."""
    if not image_url:
        return False

    match = IMAGE_URL_PATTERN.match(image_url)

    return bool(match) and match.group("folder") == folder


def _has_supported_image_signature(content: bytes) -> bool:
    return (
        content.startswith(JPEG_SIGNATURE)
        or content.startswith(PNG_SIGNATURE)
    )


def save_image(file: UploadFile, folder: str) -> str:
    if folder not in ALLOWED_FOLDERS:
        raise HTTPException(
            status_code=400,
            detail="Invalid upload folder"
        )

    try:
        file.file.seek(0)
        content = file.file.read(MAX_FILE_SIZE + 1)

        if file.content_type not in ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=415,
                detail="Unsupported media type",
            )

        if not content:
            raise HTTPException(
                status_code=422,
                detail="Image file is empty"
            )

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="Image size must not exceed 5MB"
            )

        if not _has_supported_image_signature(content):
            raise HTTPException(
                status_code=422,
                detail="Invalid image file"
            )

        try:
            image = Image.open(BytesIO(content))
            image_format = image.format

            if image_format not in ALLOWED_FORMATS:
                raise HTTPException(
                    status_code=422,
                    detail="Only JPEG and PNG images are allowed"
                )

            expected_mime = (
                "image/jpeg"
                if image_format == "JPEG"
                else "image/png"
            )
            if file.content_type != expected_mime:
                raise HTTPException(
                    status_code=415,
                    detail="File MIME type does not match file content",
                )

            image.verify()

            image = Image.open(BytesIO(content))
            image = ImageOps.exif_transpose(image)

        except (
            UnidentifiedImageError,
            OSError,
            Image.DecompressionBombError
        ):
            raise HTTPException(
                status_code=422,
                detail="Invalid image file"
            )

        if image_format == "JPEG" and image.mode not in ("RGB", "L"):
            image = image.convert("RGB")

        filename = f"{uuid4().hex}{ALLOWED_FORMATS[image_format]}"

        save_dir = UPLOAD_ROOT / folder
        save_dir.mkdir(parents=True, exist_ok=True)

        save_path = save_dir / filename

        temporary_path = save_path.with_suffix(".tmp")

        try:
            image.save(
                temporary_path,
                format=image_format,
                optimize=True,
            )
            temporary_path.replace(save_path)
        finally:
            if temporary_path.exists():
                temporary_path.unlink(missing_ok=True)

        return f"/uploads/{folder}/{filename}"

    except HTTPException:
        raise

    except OSError:
        raise HTTPException(
            status_code=422,
            detail="Cannot process image file"
        )


def delete_image(image_url: str | None) -> None:
    if not image_url:
        return

    # Chỉ xóa file có URL đúng chuẩn do hệ thống tạo ra
    match = IMAGE_URL_PATTERN.match(image_url)

    if not match or match.group("folder") not in ALLOWED_FOLDERS:
        return

    filename = Path(image_url).name
    folder = Path(image_url).parent.name

    if folder not in ALLOWED_FOLDERS or not filename:
        return

    image_path = UPLOAD_ROOT / folder / filename

    try:
        if image_path.is_file():
            image_path.unlink()
    except OSError:
        pass