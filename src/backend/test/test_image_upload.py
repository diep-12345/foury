import io
import unittest
from pathlib import Path
from types import SimpleNamespace

from fastapi import HTTPException
from PIL import Image

from app.utils.image_upload import save_image


class ImageUploadTests(unittest.TestCase):
    def test_renamed_non_image_is_rejected_by_file_content(self):
        file = SimpleNamespace(
            file=io.BytesIO(b"not an image")
        )

        with self.assertRaises(HTTPException) as context:
            save_image(file, "products")

        self.assertEqual(context.exception.status_code, 422)

    def test_invalid_image_with_image_extension_is_rejected(self):
        file = SimpleNamespace(
            file=io.BytesIO(b"\xff\xd8\xffnot-a-real-jpeg")
        )

        with self.assertRaises(HTTPException) as context:
            save_image(file, "products")

        self.assertEqual(context.exception.status_code, 422)

    def test_real_png_is_accepted(self):
        buffer = io.BytesIO()
        Image.new("RGBA", (2, 2), (255, 0, 0, 255)).save(
            buffer,
            format="PNG",
        )
        file = SimpleNamespace(file=io.BytesIO(buffer.getvalue()))

        url = save_image(file, "products")

        self.assertRegex(url, r"^/uploads/products/[0-9a-f]{32}\.png$")
        uploaded_file = Path("uploads") / "products" / Path(url).name
        if uploaded_file.is_file():
            uploaded_file.unlink()


if __name__ == "__main__":
    unittest.main()
