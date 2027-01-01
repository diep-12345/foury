import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app.services import order_service


class OrderLockOrderTests(unittest.TestCase):
    def _make_order(self):
        return SimpleNamespace(
            order_id=99,
            user_id=12,
            status="pending",
            items=[
                SimpleNamespace(variant_id=30, quantity=1),
                SimpleNamespace(variant_id=10, quantity=1),
                SimpleNamespace(variant_id=20, quantity=1),
            ],
        )

    def test_cancel_order_locks_variants_in_variant_id_order(self):
        db = Mock()
        db.get.side_effect = lambda *args, **kwargs: SimpleNamespace(
            stock_quantity=0
        )
        order = self._make_order()

        with (
            patch.object(
                order_service.repo,
                "get_order_by_id",
                return_value=order,
            ),
            patch.object(
                order_service.voucher_service,
                "restore_user_voucher_for_order",
            ),
            patch.object(
                order_service.repo,
                "create_status_history",
            ),
        ):
            order_service.cancel_order(
                db,
                order_id=99,
                user=SimpleNamespace(user_id=12),
                reason="test",
            )

        locked_ids = [
            call.args[1]
            for call in db.get.call_args_list
        ]
        self.assertEqual(locked_ids, [10, 20, 30])

    def test_admin_cancel_locks_variants_in_variant_id_order(self):
        db = Mock()
        db.get.side_effect = lambda *args, **kwargs: SimpleNamespace(
            stock_quantity=0
        )
        order = self._make_order()

        with (
            patch.object(
                order_service.repo,
                "get_order_by_id",
                return_value=order,
            ),
            patch.object(
                order_service.voucher_service,
                "restore_user_voucher_for_order",
            ),
            patch.object(
                order_service.repo,
                "create_status_history",
            ),
        ):
            order_service.admin_update_order_status(
                db,
                order_id=99,
                new_status="cancelled",
                admin_id=1,
            )

        locked_ids = [
            call.args[1]
            for call in db.get.call_args_list
        ]
        self.assertEqual(locked_ids, [10, 20, 30])


if __name__ == "__main__":
    unittest.main()
