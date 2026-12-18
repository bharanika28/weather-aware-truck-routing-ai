from django.test import SimpleTestCase

from routes.services.recommendation_service import (
    RecommendationDataError,
    RouteRecommendationService,
)


class RouteRecommendationServiceTests(SimpleTestCase):
    def test_empty_routes_are_rejected_safely(self):
        with self.assertRaises(RecommendationDataError):
            RouteRecommendationService.compare_routes([])

    def test_invalid_routes_are_rejected_safely(self):
        with self.assertRaises(RecommendationDataError):
            RouteRecommendationService.compare_routes(['invalid'])

    def test_fewer_severe_miles_has_highest_priority(self):
        routes = [
            {
                'id': 'severe',
                'severe_risk_miles': 5,
                'high_risk_miles': 0,
                'duration_hours': 1,
                'risk_distance_data': [
                    {'risk': 'Low', 'distance_miles': 100},
                ],
            },
            {
                'id': 'safe',
                'severe_risk_miles': 1,
                'high_risk_miles': 100,
                'duration_hours': 100,
                'risk_distance_data': [
                    {'risk': 'Low', 'distance_miles': 100},
                ],
            },
        ]

        result = RouteRecommendationService.compare_routes(routes)

        self.assertEqual(result['recommended_route']['id'], 'safe')
        self.assertEqual(
            [route['id'] for route in result['ranked_routes']],
            ['safe', 'severe'],
        )

    def test_fewer_high_miles_breaks_severe_tie(self):
        routes = [
            {
                'id': 'many-high',
                'severe_risk_miles': 2,
                'high_risk_miles': 20,
                'duration_hours': 1,
            },
            {
                'id': 'few-high',
                'severe_risk_miles': 2,
                'high_risk_miles': 5,
                'duration_hours': 100,
            },
        ]

        result = RouteRecommendationService.compare_routes(routes)
        self.assertEqual(result['recommended_route']['id'], 'few-high')

    def test_weighted_average_breaks_severe_and_high_ties(self):
        routes = [
            {
                'id': 'unequal-heavy-low',
                'severe_risk_miles': 0,
                'high_risk_miles': 0,
                'duration_hours': 10,
                'risk_distance_data': [
                    {'risk': 'Low', 'distance_miles': 99},
                    {'risk': 'High', 'distance_miles': 1},
                ],
            },
            {
                'id': 'uniform-moderate',
                'severe_risk_miles': 0,
                'high_risk_miles': 0,
                'duration_hours': 1,
                'risk_distance_data': [
                    {'risk': 'Moderate', 'distance_miles': 50},
                    {'risk': 'Moderate', 'distance_miles': 50},
                ],
            },
        ]

        result = RouteRecommendationService.compare_routes(routes)

        self.assertEqual(
            result['recommended_route']['id'],
            'unequal-heavy-low',
        )
        first = result['ranked_routes'][0]
        self.assertEqual(first['average_risk_score'], 1.02)

    def test_checkpoints_are_distance_weighted_not_simple_average(self):
        route = {
            'checkpoints': [
                {
                    'distance_from_start_miles': 0,
                    'risk': 'Low',
                },
                {
                    'distance_from_start_miles': 90,
                    'risk': 'Low',
                },
                {
                    'distance_from_start_miles': 100,
                    'risk': 'High',
                },
            ],
        }

        average = RouteRecommendationService._average_risk_score(route)

        self.assertEqual(average, 1.2)

    def test_shortest_duration_is_final_tie_breaker(self):
        routes = [
            {
                'id': 'slower',
                'severe_risk_miles': 0,
                'high_risk_miles': 0,
                'duration_hours': 5,
                'risk_distance_data': [
                    {'risk': 'Low', 'distance_miles': 10},
                ],
            },
            {
                'id': 'faster',
                'severe_risk_miles': 0,
                'high_risk_miles': 0,
                'duration_hours': 2,
                'risk_distance_data': [
                    {'risk': 'Low', 'distance_miles': 10},
                ],
            },
        ]

        result = RouteRecommendationService.compare_routes(routes)

        self.assertEqual(result['recommended_route']['id'], 'faster')

    def test_invalid_metrics_are_safe_and_deterministic(self):
        routes = [
            {
                'id': 'unknown-first',
                'severe_risk_miles': 'bad',
                'high_risk_miles': None,
                'duration_hours': 'bad',
            },
            {
                'id': 'unknown-second',
                'severe_risk_miles': -1,
                'high_risk_miles': float('nan'),
                'duration': float('inf'),
            },
        ]

        result = RouteRecommendationService.compare_routes(routes)

        self.assertEqual(
            result['recommended_route']['id'],
            'unknown-first',
        )
        self.assertEqual(
            result['ranked_routes'][0]['average_risk_score'],
            None,
        )

    def test_exact_tie_is_deterministic_by_input_order(self):
        routes = [
            {
                'id': 'first',
                'severe_risk_miles': 0,
                'high_risk_miles': 0,
                'duration_hours': 3,
                'risk_distance_data': [
                    {'risk': 'Low', 'distance_miles': 100},
                ],
            },
            {
                'id': 'second',
                'severe_risk_miles': 0,
                'high_risk_miles': 0,
                'duration_hours': 3,
                'risk_distance_data': [
                    {'risk': 'Low', 'distance_miles': 100},
                ],
            },
        ]

        result = RouteRecommendationService.compare_routes(routes)

        self.assertEqual(result['recommended_route']['id'], 'first')
        self.assertEqual(
            [route['id'] for route in result['ranked_routes']],
            ['first', 'second'],
        )
