import requests
from unittest.mock import Mock, call, patch

from django.test import override_settings
from rest_framework.test import APITestCase

from routes.services.facility_service import (
    FacilityServiceError,
    get_route_facilities,
)


@override_settings(ALLOWED_HOSTS=['testserver'])
class FacilityEndpointTests(APITestCase):
    def setUp(self):
        self.url = '/api/facilities/'

    def test_invalid_routes_return_400(self):
        response = self.client.post(
            self.url,
            {'routes': []},
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()['status'], 'error')

    def test_malformed_route_geometry_returns_400(self):
        response = self.client.post(
            self.url,
            {
                'routes': [{
                    'id': 'route-1',
                    'path': [['not-latitude', 'not-longitude']],
                }],
            },
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn('[lat, lon]', response.json()['message'])

    @patch('routes.views.get_route_facilities')
    def test_successful_facility_response(self, mock_facilities):
        mock_facilities.return_value = [{
            'id': 'geoapify-place-1',
            'type': 'fuel',
            'name': 'Example Fuel',
            'lat': 32.7767,
            'lon': -96.797,
            'address': 'Dallas',
            'brand': 'Example',
            'opening_hours': '24/7',
        }]

        response = self.client.post(
            self.url,
            {
                'routes': [{
                    'id': 'route-1',
                    'path': [[32.7767, -96.797], [32.0, -97.0]],
                }],
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body['status'], 'success')
        self.assertEqual(body['facilities'][0]['type'], 'fuel')

    @patch('routes.views.get_route_facilities')
    def test_provider_failure_returns_graceful_empty_response(
        self,
        mock_facilities,
    ):
        mock_facilities.side_effect = FacilityServiceError(
            'The facility provider timed out.'
        )

        response = self.client.post(
            self.url,
            {
                'routes': [{
                    'id': 'route-1',
                    'path': [[32.7767, -96.797]],
                }],
            },
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body['status'], 'success')
        self.assertEqual(body['facilities'], [])
        self.assertIn('temporarily unavailable', body['warning'])


class FacilityServiceTests(APITestCase):
    def route_payload(self):
        return [{
            'path': [[32.7767, -96.797], [32.0, -97.0]],
        }]

    def successful_feature_collection(self):
        return {
            'type': 'FeatureCollection',
            'features': [],
        }

    def test_invalid_routes_are_empty(self):
        self.assertEqual(get_route_facilities([]), [])
        self.assertEqual(
            get_route_facilities([{'path': 'invalid'}]),
            [],
        )

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': ''},
        clear=False,
    )
    def test_missing_api_key_is_service_error(self):
        with self.assertRaises(FacilityServiceError) as context:
            get_route_facilities(self.route_payload())

        self.assertIn('not configured', str(context.exception))

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.requests.post')
    def test_fuel_category(self, mock_post):
        response = Mock()
        response.status_code = 200
        response.raise_for_status.return_value = None
        response.json.return_value = {
            'type': 'FeatureCollection',
            'features': [{
                'id': 'fuel-1',
                'type': 'Feature',
                'geometry': {
                    'type': 'Point',
                    'coordinates': [-96.797, 32.7767],
                },
                'properties': {
                    'place_id': 'fuel-1',
                    'name': 'Pilot',
                    'brand': 'Pilot',
                    'categories': ['service.vehicle.fuel'],
                    'formatted': '100 Main St, Dallas',
                    'opening_hours': '24/7',
                },
            }],
        }
        mock_post.return_value = response

        facilities = get_route_facilities(self.route_payload())

        self.assertEqual(facilities[0]['type'], 'fuel')
        self.assertEqual(facilities[0]['lon'], -96.797)
        self.assertEqual(facilities[0]['lat'], 32.7767)
        requested_categories = [
            call.kwargs['json']['categories'][0]
            for call in mock_post.call_args_list
        ]
        body = mock_post.call_args_list[0].kwargs['json']
        coordinates = body['filter']['geometry']['coordinates']
        self.assertEqual(coordinates[0], [-96.797, 32.7767])
        self.assertIn('service.vehicle.fuel', requested_categories)

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.requests.post')
    def test_parking_category(self, mock_post):
        response = Mock()
        response.status_code = 200
        response.raise_for_status.return_value = None
        response.json.return_value = {
            'type': 'FeatureCollection',
            'features': [{
                'id': 'parking-1',
                'geometry': {
                    'type': 'Point',
                    'coordinates': [-96.800, 32.770],
                },
                'properties': {
                    'place_id': 'parking-1',
                    'name': 'Truck Parking',
                    'categories': ['parking.cars.surface'],
                },
            }],
        }
        mock_post.return_value = response

        facilities = get_route_facilities(self.route_payload())

        self.assertEqual(facilities[0]['type'], 'parking')
        requested_categories = [
            call.kwargs['json']['categories'][0]
            for call in mock_post.call_args_list
        ]
        self.assertIn('parking', requested_categories)

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.requests.post')
    def test_truck_stop_category_name_evidence(self, mock_post):
        response = Mock()
        response.status_code = 200
        response.raise_for_status.return_value = None
        response.json.return_value = {
            'type': 'FeatureCollection',
            'features': [{
                'id': 'truck-1',
                'geometry': {
                    'type': 'Point',
                    'coordinates': [-96.800, 32.770],
                },
                'properties': {
                    'place_id': 'truck-1',
                    'name': 'Big Truck Stop',
                    'categories': ['service.vehicle'],
                },
            }],
        }
        mock_post.return_value = response

        facilities = get_route_facilities(self.route_payload())

        self.assertEqual(facilities[0]['type'], 'truck_stop')

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.requests.post')
    def test_rest_area_name_evidence(self, mock_post):
        response = Mock()
        response.status_code = 200
        response.raise_for_status.return_value = None
        response.json.return_value = {
            'type': 'FeatureCollection',
            'features': [{
                'id': 'rest-1',
                'geometry': {
                    'type': 'Point',
                    'coordinates': [-96.800, 32.770],
                },
                'properties': {
                    'place_id': 'rest-1',
                    'name': 'I-35 Rest Area',
                    'categories': ['natural'],
                },
            }],
        }
        mock_post.return_value = response

        facilities = get_route_facilities(self.route_payload())

        self.assertEqual(facilities[0]['type'], 'rest_area')

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.requests.post')
    def test_deduplicates_features(self, mock_post):
        feature = {
            'geometry': {
                'type': 'Point',
                'coordinates': [-96.797, 32.7767],
            },
            'properties': {
                'place_id': 'fuel-1',
                'name': 'Pilot',
                'categories': ['service.vehicle.fuel'],
            },
        }
        response = Mock()
        response.status_code = 200
        response.raise_for_status.return_value = None
        response.json.return_value = {
            'type': 'FeatureCollection',
            'features': [feature, feature],
        }
        mock_post.return_value = response

        facilities = get_route_facilities(self.route_payload())

        self.assertEqual(len(facilities), 1)

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.requests.post')
    def test_http_429_is_service_error(self, mock_post):
        response = Mock()
        response.status_code = 429
        response.raise_for_status.side_effect = requests.exceptions.HTTPError(
            '429',
            response=response,
        )
        mock_post.return_value = response

        with self.assertRaises(FacilityServiceError) as context:
            get_route_facilities(self.route_payload())

        self.assertIn('rate limit', str(context.exception))

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.requests.post')
    def test_invalid_json_is_service_error(self, mock_post):
        response = Mock()
        response.status_code = 200
        response.headers = {'Content-Type': 'application/json'}
        response.raise_for_status.return_value = None
        response.json.side_effect = ValueError('invalid JSON')
        mock_post.return_value = response

        with self.assertRaises(FacilityServiceError) as context:
            get_route_facilities(self.route_payload())

        self.assertIn('invalid data', str(context.exception))

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.requests.post')
    def test_timeout_is_service_error(self, mock_post):
        mock_post.side_effect = requests.exceptions.Timeout('timed out')

        with self.assertRaises(FacilityServiceError) as context:
            get_route_facilities(self.route_payload())

        self.assertIn('timed out', str(context.exception))

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.time.sleep')
    @patch('routes.services.facility_service.requests.post')
    def test_read_timeout_retries_then_succeeds(
        self,
        mock_post,
        mock_sleep,
    ):
        successful = Mock()
        successful.status_code = 200
        successful.raise_for_status.return_value = None
        successful.json.return_value = {
            'type': 'FeatureCollection',
            'features': [],
        }

        def timeout_then_success(*args, **kwargs):
            if mock_post.call_count == 1:
                raise requests.exceptions.ReadTimeout('timed out')
            return successful

        mock_post.side_effect = timeout_then_success

        facilities = get_route_facilities(self.route_payload())

        self.assertEqual(facilities, [])
        self.assertEqual(mock_post.call_count, 6)
        mock_sleep.assert_called_once_with(0.5)

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.time.sleep')
    @patch('routes.services.facility_service.requests.post')
    def test_http_429_retries_then_succeeds(
        self,
        mock_post,
        mock_sleep,
    ):
        rate_limited = Mock()
        rate_limited.status_code = 429
        rate_limited.raise_for_status.side_effect = (
            requests.exceptions.HTTPError(
                '429',
                response=rate_limited,
            )
        )
        successful = Mock()
        successful.status_code = 200
        successful.raise_for_status.return_value = None
        successful.json.return_value = {
            'type': 'FeatureCollection',
            'features': [],
        }
        def rate_limit_then_success(*args, **kwargs):
            if mock_post.call_count == 1:
                return rate_limited
            return successful

        mock_post.side_effect = rate_limit_then_success

        facilities = get_route_facilities(self.route_payload())

        self.assertEqual(facilities, [])
        self.assertEqual(mock_post.call_count, 6)
        mock_sleep.assert_called_once_with(0.5)

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.time.sleep')
    @patch('routes.services.facility_service.requests.post')
    def test_http_401_is_not_retried(
        self,
        mock_post,
        mock_sleep,
    ):
        unauthorized = Mock()
        unauthorized.status_code = 401
        unauthorized.raise_for_status.side_effect = (
            requests.exceptions.HTTPError(
                '401',
                response=unauthorized,
            )
        )
        mock_post.return_value = unauthorized

        with self.assertRaises(FacilityServiceError):
            get_route_facilities(self.route_payload())

        self.assertEqual(mock_post.call_count, 1)
        mock_sleep.assert_not_called()

    @patch.dict(
        'os.environ',
        {'GEOAPIFY_API_KEY': 'test-key'},
        clear=False,
    )
    @patch('routes.services.facility_service.time.sleep')
    @patch('routes.services.facility_service.requests.post')
    def test_http_500_retries_twice_max(
        self,
        mock_post,
        mock_sleep,
    ):
        unavailable = Mock()
        unavailable.status_code = 503
        unavailable.raise_for_status.side_effect = (
            requests.exceptions.HTTPError(
                '503',
                response=unavailable,
            )
        )
        mock_post.return_value = unavailable

        with self.assertRaises(FacilityServiceError):
            get_route_facilities(self.route_payload())

        self.assertEqual(mock_post.call_count, 3)
        self.assertEqual(
            mock_sleep.call_args_list,
            [call(0.5), call(1.0)],
        )
