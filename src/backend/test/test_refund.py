import random
import unittest
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app.services import return_service
from app.schemas.returns import RefundCreateRequest
from app.utils.money import allocate_discount, refund_share


class RefundMoneyTests(unittest.TestCase):
    def test_discount_allocation_preserves_total(self):
        self.assertEqual(allocate_discount([1, 1, 1], 2), [1, 1, 0])
        self.assertEqual(sum(allocate_discount([13, 29, 47], 17)), 17)

    def test_partial_returns_preserve_exact_net_total(self):
        rng = random.Random(1)

        for _ in range(1000):
            quantities = [
                rng.randint(1, 5)
                for _ in range(rng.randint(1, 5))
            ]
            line_totals = [
                rng.randint(1, 999_999) * quantity
                for quantity in quantities
            ]
            discount = rng.randint(0, sum(line_totals))
            discounts = allocate_discount(line_totals, discount)
            self.assertEqual(sum(discounts), discount)

            refunded = 0
            for gross, line_discount, quantity in zip(
                line_totals,
                discounts,
                quantities,
            ):
                net = gross - line_discount
                returned = 0

                while returned < quantity:
                    next_return = rng.randint(1, quantity - returned)
                    refunded += refund_share(
                        net,
                        quantity,
                        returned,
                        next_return,
                    )
                    returned += next_return

            self.assertEqual(refunded, sum(line_totals) - discount)

    def test_rejects_returning_more_than_purchased(self):
        with self.assertRaises(ValueError):
            refund_share(net=100, quantity=2, before=1, returning=2)

    def test_single_partial_return_keeps_rounding_remainder_on_remaining_units(self):
        line = SimpleNamespace(
            order_item_id=17,
            unit_price=Decimal("51"),
            quantity=2,
            discount_amount=Decimal("1"),
        )
        return_item = SimpleNamespace(order_item=line, quantity=1)
        db = Mock()

        with patch.object(
            return_service.repo,
            "get_refunded_quantity",
            return_value=0,
        ):
            first_refund = return_service._expected_refund_amount(
                db,
                [return_item],
            )

        with patch.object(
            return_service.repo,
            "get_refunded_quantity",
            return_value=1,
        ):
            second_refund = return_service._expected_refund_amount(
                db,
                [return_item],
            )

        self.assertEqual(first_refund, Decimal("50"))
        self.assertEqual(second_refund, Decimal("51"))
        self.assertEqual(first_refund + second_refund, Decimal("101"))

    def test_refund_records_partial_then_settles_exact_order_balance(self):
        db = Mock()
        order = SimpleNamespace(
            order_id=88,
            total_amount=Decimal("101"),
            payment_status="paid",
        )
        order_item = SimpleNamespace(
            order_item_id=17,
            unit_price=Decimal("51"),
            quantity=2,
            discount_amount=Decimal("1"),
        )
        state = {"returned_quantity": 0, "refunded_amount": Decimal("0")}
        return_requests = {
            return_id: SimpleNamespace(
                order_id=order.order_id,
                status="approved",
                processing_status="completed",
                refund_status="not_refunded",
            )
            for return_id in (301, 302)
        }

        def create_refund(_db, refund):
            refund.refund_id = refund.return_id - 300
            state["returned_quantity"] += 1
            state["refunded_amount"] += refund.amount

        with (
            patch.object(
                return_service.repo,
                "get_return_by_id_for_update",
                side_effect=lambda _db, return_id: return_requests[return_id],
            ),
            patch.object(
                return_service.repo,
                "get_refund_by_return_id",
                return_value=None,
            ),
            patch.object(
                return_service.repo,
                "get_return_items",
                side_effect=lambda _db, _return_id: [
                    SimpleNamespace(
                        order_item=order_item,
                        order_item_id=order_item.order_item_id,
                        quantity=1,
                    )
                ],
            ),
            patch.object(
                return_service.repo,
                "get_order_by_id_for_update",
                return_value=order,
            ),
            patch.object(
                return_service.repo,
                "get_refunded_quantity",
                side_effect=lambda _db, _item_id: state["returned_quantity"],
            ),
            patch.object(
                return_service.repo,
                "get_order_refunded_amount",
                side_effect=lambda _db, _order_id: state["refunded_amount"],
            ),
            patch.object(
                return_service.repo,
                "get_order_items",
                return_value=[order_item],
            ),
            patch.object(
                return_service.repo,
                "create_refund",
                side_effect=create_refund,
            ),
        ):
            first = return_service.record_refund(
                db,
                SimpleNamespace(user_id=9),
                301,
                RefundCreateRequest(amount=Decimal("50"), method="bank"),
            )
            self.assertEqual(order.payment_status, "partially_refunded")

            second = return_service.record_refund(
                db,
                SimpleNamespace(user_id=9),
                302,
                RefundCreateRequest(amount=Decimal("51"), method="bank"),
            )

        self.assertEqual(first["amount"], Decimal("50"))
        self.assertEqual(second["amount"], Decimal("51"))
        self.assertEqual(state["refunded_amount"], order.total_amount)
        self.assertEqual(order.payment_status, "refunded")


if __name__ == "__main__":
    unittest.main()
