from unittest.mock import Mock, patch

import requests
from django.test import SimpleTestCase

from routes.services.geocoding_service import (
    GeocodingServiceError,
    InvalidLocationError,
    OpenMeteoGeocodingService,
)


class OpenMeteoGeocodingServiceTests(SimpleTestCase):
    @patch('routes.services.geocoding_service.requests.get')
    def test_geocode_returns_structured_location(self, mock_get):
        response = Mock()
        response.raise_for_status.return_value = None
        response.json.return_value = {
            'results': [{
                'name': 'Dallas',
                'country': 'United States',
                'latitude': 32.7767,
                'longitude': -96.7970,
            }]
        }
        mock_get.return_value = response

        location = OpenMeteoGeocodingService().geocode('Dallas')

        self.assertEqual(location['name'], 'Dallas')
        self.assertEqual(location['country'], 'United States')
        self.assertEqual(location['latitude'], 32.7767)
        self.assertEqual(location['longitude'], -96.7970)
        mock_get.assert_called_once()
        self.assertEqual(
            mock_get.call_args.kwargs['params']['name'],
            'Dallas',
        )

    def test_empty_place_name_is_invalid(self):
        with self.assertRaises(InvalidLocationError):
            OpenMeteoGeocodingService().geocode('  ')

    @patch('routes.services.geocoding_service.requests.get')
    def test_empty_api_results_are_handled(self, mock_get):
        response = Mock()
        response.raise_for_status.return_value = None
        response.json.return_value = {'results': []}
        mock_get.return_value = response

        with self.assertRaisesRegex(
            GeocodingServiceError,
            'No locations',
        ):
            OpenMeteoGeocodingService().geocode('UnknownPlace')

    @patch(
        'routes.services.geocoding_service.requests.get',
        side_effect=requests.Timeout(),
    )
    def test_timeout_is_handled(self, mock_get):
        with self.assertRaisesRegex(
            GeocodingServiceError,
            'timed out',
        ):
            OpenMeteoGeocodingService().geocode('Dallas')

    @patch('routes.services.geocoding_service.requests.get')
    def test_http_error_is_handled(self, mock_get):
        response = Mock()
        response.raise_for_status.side_effect = requests.HTTPError(
            '503 Server Error'
        )
        mock_get.return_value = response

        with self.assertRaisesRegex(
            GeocodingServiceError,
            'HTTP error',
        ):
            OpenMeteoGeocodingService().geocode('Dallas')

    @patch('routes.services.geocoding_service.requests.get')
    def test_invalid_json_is_handled(self, mock_get):
        response = Mock()
        response.raise_for_status.return_value = None
        response.json.side_effect = ValueError('invalid JSON')
        mock_get.return_value = response

        with self.assertRaisesRegex(
            GeocodingServiceError,
            'invalid JSON',
        ):
            OpenMeteoGeocodingService().geocode('Dallas')
