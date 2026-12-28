import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError

from app.models.review import Review
from app.services import review_service


class ReviewServiceTests(unittest.TestCase):
    def test_review_model_has_order_item_unique_constraint(self):
        unique_columns = [
            constraint.columns
            for constraint in Review.__table__.constraints
            if constraint.__class__.__name__ == "UniqueConstraint"
        ]

        self.assertIn(
            "order_item_id",
            [column.name for columns in unique_columns for column in columns],
        )

    def test_pending_review_response_maps_order_item(self):
        item = SimpleNamespace(
            order_item_id=11,
            order_id=22,
            variant=SimpleNamespace(product_id=33),
            product_name="Sản phẩm",
            variant_info="L - Đen",
            image_url="/uploads/products/image.jpg",
            quantity=2,
        )

        with patch.object(
            review_service.review_repository,
            "get_pending_review_items",
            return_value=[item],
        ):
            result = review_service.get_pending_reviews(
                db=Mock(),
                user_id=44,
            )

        self.assertEqual(result.total, 1)
        self.assertEqual(result.items[0].product_id, 33)
        self.assertEqual(result.items[0].order_item_id, 11)

    def test_concurrent_duplicate_review_returns_409(self):
        product = SimpleNamespace(product_id=33)
        order_item = SimpleNamespace(
            order=SimpleNamespace(user_id=44, status="delivered"),
            variant=SimpleNamespace(product_id=33),
        )
        db = Mock()

        with (
            patch.object(
                review_service.review_repository,
                "get_product_by_id",
                return_value=product,
            ),
            patch.object(
                review_service.review_repository,
                "get_order_item",
                return_value=order_item,
            ),
            patch.object(
                review_service.review_repository,
                "get_review_by_order_item",
                return_value=None,
            ),
            patch.object(
                review_service.review_repository,
                "create_review",
                side_effect=IntegrityError(
                    "INSERT",
                    {},
                    SimpleNamespace(
                        diag=SimpleNamespace(
                            constraint_name="uq_reviews_order_item"
                        )
                    ),
                ),
            ),
        ):
            with self.assertRaises(HTTPException) as context:
                review_service.create_product_review(
                    db=db,
                    user_id=44,
                    product_id=33,
                    order_item_id=11,
                    rating=5,
                    content=None,
                    image_urls=[],
                )

        self.assertEqual(context.exception.status_code, 409)
        db.rollback.assert_called_once()


if __name__ == "__main__":
    unittest.main()
