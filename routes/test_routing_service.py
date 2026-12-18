
from unittest.mock import Mock, patch

import requests
from django.test import SimpleTestCase

from routes.services.routing_service import (
    InvalidCoordinateError,
    OSRMRoutingService,
    RoutingServiceError,
)


class OSRMRoutingServiceTests(SimpleTestCase):

    @patch('routes.services.routing_service.requests.get')
    def test_get_routes_returns_alternative_route_data(self, mock_get):
        response = Mock()
        response.raise_for_status.return_value = None

        response.json.return_value = {
            'code': 'Ok',
            'routes': [
                {
                    'geometry': {
                        'type': 'LineString',
                        'coordinates': [
                            [-73.985, 40.748],
                            [-74.006, 40.714],
                        ],
                    },
                    'distance': 16093.44,
                    'duration': 3600,
                    'legs': [{'summary': 'I-95 North'}],
                }
            ],
        }

        mock_get.return_value = response

        routes = OSRMRoutingService().get_routes(
            (-73.985, 40.748),
            (-74.006, 40.714),
        )

        self.assertEqual(routes[0]['distance_miles'], 10.0)
        self.assertEqual(routes[0]['duration_hours'], 1.0)
        self.assertEqual(routes[0]['summary'], 'I-95 North')

        self.assertEqual(
            routes[0]['geometry']['coordinates'][0],
            [-73.985, 40.748],
        )

        mock_get.assert_called_once()

        self.assertEqual(
            mock_get.call_args.kwargs['params']['alternatives'],
            '3',
        )

    @patch('routes.services.routing_service.requests.get')
    def test_get_routes_returns_three_alternatives(self, mock_get):
        response = Mock()
        response.raise_for_status.return_value = None

        def make_route(longitude, distance, summary):
            return {
                'geometry': {
                    'type': 'LineString',
                    'coordinates': [
                        [-73.985, 40.748],
                        [longitude, 40.714],
                    ],
                },
                'distance': distance,
                'duration': 3600,
                'legs': [{'summary': summary}],
            }

        response.json.return_value = {
            'code': 'Ok',
            'routes': [
                make_route(-74.006, 16093.44, 'Route A'),
                make_route(-74.010, 17000, 'Route B'),
                make_route(-74.015, 18000, 'Route C'),
            ],
        }

        mock_get.return_value = response

        routes = OSRMRoutingService().get_routes(
            (-73.985, 40.748),
            (-74.006, 40.714),
        )

        self.assertEqual(len(routes), 3)

        self.assertEqual(
            [route['summary'] for route in routes],
            ['Route A', 'Route B', 'Route C'],
        )

        self.assertEqual(
            len({
                tuple(
                    tuple(point)
                    for point in route['geometry']['coordinates']
                )
                for route in routes
            }),
            3,
        )

    @patch(
        'routes.services.routing_service.requests.get',
        side_effect=requests.Timeout(),
    )
    def test_get_routes_handles_timeout(self, mock_get):
        with self.assertRaisesRegex(
            RoutingServiceError,
            'timed out',
        ):
            OSRMRoutingService().get_routes(
                (-73.985, 40.748),
                (-74.006, 40.714),
            )

    @patch('routes.services.routing_service.requests.get')
    def test_get_routes_rejects_invalid_api_payload(self, mock_get):
        response = Mock()
        response.raise_for_status.return_value = None
        response.json.return_value = {
            'code': 'Ok',
            'routes': [],
        }

        mock_get.return_value = response

        with self.assertRaisesRegex(
            RoutingServiceError,
            'returned no routes',
        ):
            OSRMRoutingService().get_routes(
                (-73.985, 40.748),
                (-74.006, 40.714),
            )

    def test_invalid_coordinates_are_rejected(self):
        with self.assertRaises(InvalidCoordinateError):
            OSRMRoutingService().get_routes(
                (-181, 40),
                (-74, 40),
            )
