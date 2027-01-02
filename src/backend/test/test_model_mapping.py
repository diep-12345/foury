import unittest

from app.models.blog_comment import BlogComment
from app.models.order_item import OrderItem
from app.models.product import Product
from app.models.return_request import ReturnRequest


class ModelMappingTests(unittest.TestCase):
    def test_current_schema_columns_are_mapped(self):
        self.assertIn("updated_at", Product.__table__.columns)
        self.assertIn("updated_at", ReturnRequest.__table__.columns)
        self.assertIn("status", BlogComment.__table__.columns)
        self.assertIn("discount_amount", OrderItem.__table__.columns)
        self.assertFalse(
            OrderItem.__table__.columns["discount_amount"].nullable
        )

if __name__ == "__main__":
    unittest.main()
