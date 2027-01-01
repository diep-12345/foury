import unittest

from app.utils.search import escape_ilike_pattern


class SearchUtilsTests(unittest.TestCase):
    def test_escapes_ilike_wildcards(self):
        self.assertEqual(
            escape_ilike_pattern(r"100%_sale\item"),
            r"100\%\_sale\\item",
        )


if __name__ == "__main__":
    unittest.main()
