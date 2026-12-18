from unittest.mock import Mock, patch

import requests
from django.test import SimpleTestCase

from routes.services.weather_service import (
    InvalidWeatherCoordinateError,
    OpenMeteoWeatherService,
    WeatherServiceError,
)


class OpenMeteoWeatherServiceTests(SimpleTestCase):
    @patch('routes.services.weather_service.requests.get')
    def test_hourly_forecast_returns_converted_values(self, mock_get):
        response = Mock()
        response.raise_for_status.return_value = None
        response.json.return_value = {
            'hourly': {
                'time': ['2026-12-17T10:00', '2026-12-17T11:00'],
                'temperature_2m': [20.0, 21.0],
                'precipitation': [25.4, 12.7],
                'snowfall': [2.54, 0.0],
                'wind_speed_10m': [16.09344, 32.18688],
            }
        }
        mock_get.return_value = response

        forecasts = OpenMeteoWeatherService().get_hourly_forecast(
            32.7767,
            -96.7970,
        )

        self.assertEqual(len(forecasts), 2)
        self.assertEqual(forecasts[0]['timestamp'], '2026-12-17T10:00')
        self.assertEqual(forecasts[0]['temperature_c'], 20.0)
        self.assertEqual(forecasts[0]['precipitation_inches'], 1.0)
        self.assertEqual(forecasts[0]['snowfall_inches'], 1.0)
        self.assertEqual(forecasts[0]['wind_speed_mph'], 10.0)
        mock_get.assert_called_once()
        self.assertEqual(
            mock_get.call_args.kwargs['params']['forecast_days'],
            2,
        )

    def test_invalid_coordinates_are_rejected(self):
        with self.assertRaises(InvalidWeatherCoordinateError):
            OpenMeteoWeatherService().get_hourly_forecast(91, -96)

    @patch(
        'routes.services.weather_service.requests.get',
        side_effect=requests.Timeout(),
    )
    def test_timeout_is_handled(self, mock_get):
        with self.assertRaisesRegex(
            WeatherServiceError,
            'timed out',
        ):
            OpenMeteoWeatherService().get_hourly_forecast(32.7767, -96.7970)

    @patch('routes.services.weather_service.requests.get')
    def test_http_error_is_handled(self, mock_get):
        response = Mock()
        response.raise_for_status.side_effect = requests.HTTPError(
            '503 Server Error'
        )
        mock_get.return_value = response

        with self.assertRaisesRegex(
            WeatherServiceError,
            'HTTP error',
        ):
            OpenMeteoWeatherService().get_hourly_forecast(32.7767, -96.7970)

    @patch('routes.services.weather_service.requests.get')
    def test_invalid_json_is_handled(self, mock_get):
        response = Mock()
        response.raise_for_status.return_value = None
        response.json.side_effect = ValueError('invalid JSON')
        mock_get.return_value = response

        with self.assertRaisesRegex(
            WeatherServiceError,
            'invalid JSON',
        ):
            OpenMeteoWeatherService().get_hourly_forecast(32.7767, -96.7970)

    @patch('routes.services.weather_service.requests.get')
    def test_missing_hourly_fields_are_handled(self, mock_get):
        response = Mock()
        response.raise_for_status.return_value = None
        response.json.return_value = {'hourly': {'time': ['2026-12-17T10:00']}}
        mock_get.return_value = response

        with self.assertRaisesRegex(
            WeatherServiceError,
            'missing forecast fields',
        ):
            OpenMeteoWeatherService().get_hourly_forecast(32.7767, -96.7970)
