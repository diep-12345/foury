import unittest
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app.services import order_service


class PurchaseIntentTests(unittest.TestCase):
    def test_create_order_logs_purchase_intent(self):
        db = Mock()
        user = SimpleNamespace(user_id=12)
        data = SimpleNamespace(
            payment_method="COD",
            address_id=3,
            delivery_phone="0900000000",
            items=[],
            user_voucher_id=None,
            note=None,
        )
        address = SimpleNamespace(
            receiver_name="Người nhận",
            street_address="Đường 1",
            ward="Phường 1",
            province="Tỉnh 1",
        )
        variant = SimpleNamespace(
            variant_id=7,
            product_id=9,
            stock_quantity=10,
        )
        checkout = {
            "address": address,
            "items": [{
                "variant": variant,
                "product_name": "Sản phẩm",
                "variant_info": "M - Đen",
                "image_url": None,
                "quantity": 1,
                "unit_price": Decimal("100"),
                "subtotal": Decimal("100"),
            }],
            "subtotal": Decimal("100"),
            "discount_amount": Decimal("0"),
            "total": Decimal("100"),
            "user_voucher": None,
            "voucher": None,
        }

        with (
            patch.object(
                order_service,
                "get_checkout_data",
                return_value=checkout,
            ),
            patch.object(
                order_service,
                "Order",
                return_value=SimpleNamespace(
                    order_id=44,
                    status="pending",
                    discount_amount=Decimal("0"),
                    payment_status="unpaid",
                    total_amount=Decimal("100"),
                ),
            ),
            patch.object(order_service.repo, "create_order"),
            patch.object(order_service.repo, "create_order_item"),
            patch.object(order_service.repo, "create_status_history"),
            patch.object(
                order_service.interaction_service,
                "log_in_transaction",
            ) as log_interaction,
        ):
            order_service.create_order(db, user, data)

        log_interaction.assert_called_once_with(
            db,
            12,
            9,
            "purchase_intent",
            order_id=44,
        )


if __name__ == "__main__":
    unittest.main()
