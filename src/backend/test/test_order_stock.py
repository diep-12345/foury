import unittest
from unittest.mock import Mock

from app.repositories import order_repository


class OrderStockTests(unittest.TestCase):
    def test_reserve_variant_stock_uses_conditional_update(self):
        db = Mock()
        db.scalar.return_value = 0

        result = order_repository.reserve_variant_stock(
            db,
            variant_id=7,
            quantity=10,
        )

        self.assertEqual(result, 0)
        statement = db.scalar.call_args.args[0]
        sql = str(statement.compile(compile_kwargs={"literal_binds": True}))

        self.assertIn("UPDATE product_variants", sql)
        self.assertIn("stock_quantity >= 10", sql)
        self.assertIn("stock_quantity - 10", sql)
        self.assertIn("RETURNING product_variants.stock_quantity", sql)


if __name__ == "__main__":
    unittest.main()
