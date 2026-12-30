import unittest
from unittest.mock import patch

from app.services import product_service


class ProductExclusionTests(unittest.TestCase):
    def test_exclude_ids_are_forwarded_to_repository(self):
        with patch.object(
            product_service,
            "get_all_products",
            return_value=([], 0),
        ) as get_all_products:
            product_service.get_products(
                db=object(),
                exclude_ids=[10, 20],
            )

        self.assertEqual(
            get_all_products.call_args.kwargs["exclude_ids"],
            [10, 20],
        )


if __name__ == "__main__":
    unittest.main()
