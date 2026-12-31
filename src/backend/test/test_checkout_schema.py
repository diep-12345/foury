import unittest

from pydantic import ValidationError

from app.schemas.order import CheckoutRequest


class CheckoutRequestTests(unittest.TestCase):
    def test_accepts_one_integer_voucher_id(self):
        data = CheckoutRequest(
            address_id=1,
            delivery_phone="0901234567",
            items=[{"variant_id": 1, "quantity": 1}],
            user_voucher_id=12,
        )

        self.assertEqual(data.user_voucher_id, 12)

    def test_rejects_string_voucher_id(self):
        with self.assertRaises(ValidationError):
            CheckoutRequest(
                address_id=1,
                delivery_phone="0901234567",
                items=[{"variant_id": 1, "quantity": 1}],
                user_voucher_id="12",
            )

    def test_rejects_multiple_voucher_ids(self):
        with self.assertRaises(ValidationError):
            CheckoutRequest(
                address_id=1,
                delivery_phone="0901234567",
                items=[{"variant_id": 1, "quantity": 1}],
                user_voucher_id=[12, 13],
            )


if __name__ == "__main__":
    unittest.main()
