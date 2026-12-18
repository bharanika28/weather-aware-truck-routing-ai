from unittest.mock import patch

from django.test import override_settings
from rest_framework.test import APITestCase

from routes.services.geocoding_service import GeocodingServiceError
from routes.services.routing_service import RoutingServiceError
from routes.services.weather_service import WeatherServiceError


@override_settings(ALLOWED_HOSTS=['testserver'])
class RouteAnalysisAPITests(APITestCase):
    def setUp(self):
        self.url = '/api/routes/analyze/'
        self.valid_payload = {
            'origin': 'Dallas',
            'destination': 'Austin',
            'departure_datetime': '2026-12-17T10:00:00',
            'load_weight_lbs': 45000,
            'checkpoint_interval_miles': 25,
        }

    def route_data(self):
        return [{
            'geometry': {
                'type': 'LineString',
                'coordinates': [
                    [-96.7970, 32.7767],
                    [-97.7431, 30.2672],
                ],
            },
            'distance_miles': 195.0,
            'duration_hours': 3.0,
            'summary': 'I-35 South',
        }]

    def forecast_data(self):
        return [
            {
                'timestamp': '2026-12-17T10:00',
                'temperature_c': 20,
                'precipitation_inches': 0.05,
                'snowfall_inches': 0,
                'wind_speed_mph': 20,
            },
            {
                'timestamp': '2026-12-17T11:00',
                'temperature_c': 21,
                'precipitation_inches': 0.15,
                'snowfall_inches': 0,
                'wind_speed_mph': 30,
            },
            {
                'timestamp': '2026-12-17T12:00',
                'temperature_c': 22,
                'precipitation_inches': 0.30,
                'snowfall_inches': 0,
                'wind_speed_mph': 40,
            },
            {
                'timestamp': '2026-12-17T13:00',
                'temperature_c': 23,
                'precipitation_inches': 0.60,
                'snowfall_inches': 0,
                'wind_speed_mph': 50,
            },
        ]

    @patch(
        'routes.views.OpenMeteoWeatherService.get_hourly_forecast'
    )
    @patch('routes.views.get_osrm_routes')
    @patch('routes.views.geocode_place')
    def test_successful_route_analysis(
        self,
        mock_geocode,
        mock_osrm,
        mock_weather,
    ):
        mock_geocode.side_effect = [
            {
                'name': 'Dallas',
                'country': 'United States',
                'latitude': 32.7767,
                'longitude': -96.7970,
            },
            {
                'name': 'Austin',
                'country': 'United States',
                'latitude': 30.2672,
                'longitude': -97.7431,
            },
        ]
        mock_osrm.return_value = self.route_data()
        mock_weather.return_value = self.forecast_data()

        response = self.client.post(
            self.url,
            self.valid_payload,
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body['status'], 'success')
        self.assertEqual(body['origin']['name'], 'Dallas')
        self.assertEqual(body['destination']['name'], 'Austin')
        self.assertIn('recommended_route', body)
        self.assertTrue(body['ranked_routes'])
        route = body['ranked_routes'][0]
        self.assertEqual(route['geometry']['type'], 'LineString')
        self.assertTrue(route['checkpoints'])
        self.assertIn('severe_risk_miles', route)
        self.assertIn('high_risk_miles', route)
        self.assertIn('average_risk_score', route)

    def test_invalid_request_fields_return_400(self):
        payload = dict(self.valid_payload)
        payload['checkpoint_interval_miles'] = 20

        response = self.client.post(
            self.url,
            payload,
            format='json',
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()['status'], 'error')
        self.assertIn(
            'checkpoint_interval_miles',
            response.json()['message'],
        )

    @patch('routes.views.geocode_place')
    def test_geocoding_failure_returns_502(self, mock_geocode):
        mock_geocode.side_effect = GeocodingServiceError(
            'No locations'
        )

        response = self.client.post(
            self.url,
            self.valid_payload,
            format='json',
        )

        self.assertEqual(response.status_code, 502)
        self.assertIn('Unable to geocode', response.json()['message'])

    @patch('routes.views.get_osrm_routes')
    @patch('routes.views.geocode_place')
    def test_routing_failure_returns_502(
        self,
        mock_geocode,
        mock_osrm,
    ):
        mock_geocode.side_effect = [
            {'name': 'Dallas', 'country': 'US', 'latitude': 32, 'longitude': -96},
            {'name': 'Austin', 'country': 'US', 'latitude': 30, 'longitude': -97},
        ]
        mock_osrm.side_effect = RoutingServiceError(
            'OSRM unavailable'
        )

        response = self.client.post(
            self.url,
            self.valid_payload,
            format='json',
        )

        self.assertEqual(response.status_code, 502)
        self.assertIn('Unable to calculate routes', response.json()['message'])

    @patch(
        'routes.views.OpenMeteoWeatherService.get_hourly_forecast'
    )
    @patch('routes.views.get_osrm_routes')
    @patch('routes.views.geocode_place')
    def test_missing_forecast_hour_does_not_substitute_current_weather(
        self,
        mock_geocode,
        mock_osrm,
        mock_weather,
    ):
        mock_geocode.side_effect = [
            {'name': 'Dallas', 'country': 'US', 'latitude': 32.7767, 'longitude': -96.7970},
            {'name': 'Austin', 'country': 'US', 'latitude': 30.2672, 'longitude': -97.7431},
        ]
        mock_osrm.return_value = [{
            'geometry': {
                'type': 'LineString',
                'coordinates': [
                    [-96.7970, 32.7767],
                    [-96.652072, 32.7767],
                ],
            },
            'distance_miles': 10.0,
            'duration_hours': 2,
            'summary': 'Short route',
        }]
        mock_weather.return_value = [
            {
                'timestamp': '2026-12-17T10:00',
                'temperature_c': 20,
                'precipitation_inches': 0,
                'snowfall_inches': 0,
                'wind_speed_mph': 10,
            }
        ]

        response = self.client.post(
            self.url,
            self.valid_payload,
            format='json',
        )

        self.assertEqual(response.status_code, 200)
        checkpoint = response.json()['recommended_route']['checkpoints'][-1]
        self.assertIsNone(checkpoint['weather'])
        self.assertEqual(checkpoint['overall_risk'], 'Unknown')
