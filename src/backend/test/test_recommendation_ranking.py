import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app.services import recommendation_service


class RecommendationRankingTests(unittest.TestCase):
    def test_favorite_product_is_not_excluded(self):
        self.assertFalse(
            recommendation_service.EXCLUDE_FAVORITED
        )

    def test_favorite_interaction_changes_ranking(self):
        db = Mock()
        db.scalars.return_value.all.return_value = [
            SimpleNamespace(product_id=1),
            SimpleNamespace(product_id=2),
            SimpleNamespace(product_id=3),
        ]
        user_id = 42
        now = recommendation_service._now()

        events = [
            (1, "favorite", now),
            (2, "view", now),
        ]
        candidates = {
            1: {
                "category_id": 1,
                "price": 100,
                "colors": {"black"},
                "sizes": {"M"},
            },
            2: {
                "category_id": 1,
                "price": 110,
                "colors": {"black"},
                "sizes": {"M"},
            },
            3: {
                "category_id": 2,
                "price": 300,
                "colors": {"white"},
                "sizes": {"L"},
            },
        }

        with (
            patch.object(
                recommendation_service.interaction_repository,
                "get_user_events",
                return_value=events,
            ),
            patch.object(
                recommendation_service,
                "_load_features",
                return_value=candidates,
            ),
            patch.object(
                recommendation_service.interaction_repository,
                "get_purchased_product_ids",
                return_value=set(),
            ),
            patch.object(
                recommendation_service.favorite_repository,
                "get_favorite_product_ids",
                return_value={1},
            ),
            patch.object(
                recommendation_service.interaction_repository,
                "get_recent_viewed_product_ids",
                return_value=set(),
            ),
            patch.object(
                recommendation_service,
                "_popularity_scores",
                return_value={1: 0.1, 2: 0.2, 3: 0.3},
            ),
        ):
            result = recommendation_service.get_personal_recommendations(
                db,
                user_id,
                page=1,
                limit=3,
            )

        ids = [row["product"].product_id for row in result["items"]]
        self.assertIn(1, ids)

    def test_latest_event_gets_recency_boost(self):
        now = recommendation_service._now()
        events = [
            (1, "favorite", now),
            (2, "favorite", now - recommendation_service.timedelta(
                days=1
            )),
        ]

        affinity = recommendation_service._compute_user_affinity(
            events,
            now,
        )

        self.assertGreater(affinity[1], affinity[2])


if __name__ == "__main__":
    unittest.main()
