import unittest

from app.services import recommendation_service


class RecommendationServiceTests(unittest.TestCase):
    def test_content_score_returns_float(self):
        item = {
            "category_id": 1,
            "colors": {"black"},
            "sizes": {"M"},
            "price": 100,
        }
        profile = {
            "category": {1: 1.0},
            "color": {"black": 1.0},
            "size": {"M": 1.0},
            "price_mu": 100,
            "price_sigma": 1,
        }

        score = recommendation_service._content_score(item, profile)

        self.assertIsInstance(score, float)
        self.assertGreater(score, 0)

    def test_mmr_prefers_diverse_candidate(self):
        candidates = {
            1: {
                "category_id": 1,
                "colors": {"black"},
                "sizes": {"M"},
                "price": 100,
            },
            2: {
                "category_id": 1,
                "colors": {"black"},
                "sizes": {"M"},
                "price": 101,
            },
            3: {
                "category_id": 2,
                "colors": {"white"},
                "sizes": {"L"},
                "price": 300,
            },
        }
        ranked = [
            (0.9, 1, {}, "personal"),
            (0.85, 2, {}, "personal"),
            (0.70, 3, {}, "content"),
        ]

        result = recommendation_service._mmr_rank(
            ranked,
            candidates,
        )

        self.assertEqual([row[1] for row in result], [1, 3, 2])

    def test_feature_similarity_returns_zero_for_different_features(self):
        left = {
            "category_id": 1,
            "colors": {"black"},
            "sizes": {"M"},
            "price": 100,
        }
        right = {
            "category_id": 2,
            "colors": {"white"},
            "sizes": {"L"},
            "price": 500,
        }

        similarity = recommendation_service._feature_similarity(
            left,
            right,
        )
        self.assertLess(similarity, 0.1)


if __name__ == "__main__":
    unittest.main()
