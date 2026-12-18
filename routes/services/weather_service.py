import math
from numbers import Real

import requests


OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
KM_PER_HOUR_TO_MPH = 1.609344
MM_TO_INCHES = 25.4
CM_TO_INCHES = 2.54


class WeatherServiceError(Exception):
    """Raised when forecast data cannot be retrieved or parsed."""


class InvalidWeatherCoordinateError(ValueError):
    """Raised when a latitude or longitude coordinate is invalid."""


class OpenMeteoWeatherService:
    def __init__(
        self,
        base_url=OPEN_METEO_FORECAST_URL,
        timeout=10,
    ):
        self.base_url = base_url
        self.timeout = timeout

    def get_hourly_forecast(self, latitude, longitude):
        self._validate_coordinates(latitude, longitude)

        try:
            response = requests.get(
                self.base_url,
                params={
                    'latitude': latitude,
                    'longitude': longitude,
                    'hourly': (
                        'temperature_2m,precipitation,snowfall,'
                        'wind_speed_10m'
                    ),
                    'forecast_days': 2,
                    'timezone': 'auto',
                },
                timeout=self.timeout,
            )
            response.raise_for_status()
        except requests.Timeout as exc:
            raise WeatherServiceError(
                'The Open-Meteo weather API timed out.'
            ) from exc
        except requests.HTTPError as exc:
            raise WeatherServiceError(
                f'The Open-Meteo weather API returned an HTTP error: {exc}'
            ) from exc
        except requests.RequestException as exc:
            raise WeatherServiceError(
                f'Unable to reach the Open-Meteo weather API: {exc}'
            ) from exc

        try:
            payload = response.json()
        except (requests.exceptions.JSONDecodeError, ValueError) as exc:
            raise WeatherServiceError(
                'The Open-Meteo weather API returned invalid JSON.'
            ) from exc

        if not isinstance(payload, dict):
            raise WeatherServiceError(
                'The Open-Meteo weather API returned an invalid response.'
            )

        hourly = payload.get('hourly')
        if not isinstance(hourly, dict):
            raise WeatherServiceError(
                'The weather API response is missing hourly forecast data.'
            )

        required_fields = (
            'time',
            'temperature_2m',
            'precipitation',
            'snowfall',
            'wind_speed_10m',
        )
        missing_fields = [
            field for field in required_fields
            if not isinstance(hourly.get(field), list)
        ]
        if missing_fields:
            raise WeatherServiceError(
                'The weather API response is missing forecast fields: '
                + ', '.join(missing_fields)
            )

        timestamps = hourly['time']
        temperatures = hourly['temperature_2m']
        precipitation = hourly['precipitation']
        snowfall = hourly['snowfall']
        wind_speed = hourly['wind_speed_10m']

        lengths = {
            len(timestamps),
            len(temperatures),
            len(precipitation),
            len(snowfall),
            len(wind_speed),
        }
        if len(lengths) != 1:
            raise WeatherServiceError(
                'The weather API returned forecast fields with mismatched lengths.'
            )
        if not timestamps:
            raise WeatherServiceError(
                'The weather API returned no forecast timestamps.'
            )

        forecasts = []
        for index, timestamp in enumerate(timestamps):
            if not isinstance(timestamp, str) or not timestamp:
                raise WeatherServiceError(
                    'The weather API returned an invalid forecast timestamp.'
                )

            values = (
                temperatures[index],
                precipitation[index],
                snowfall[index],
                wind_speed[index],
            )
            if any(
                value is None
                or not isinstance(value, Real)
                or isinstance(value, bool)
                or not math.isfinite(value)
                for value in values
            ):
                raise WeatherServiceError(
                    'The weather API returned missing or invalid forecast values.'
                )

            forecasts.append({
                'timestamp': timestamp,
                'temperature_c': float(temperatures[index]),
                'precipitation_inches': round(
                    float(precipitation[index]) / MM_TO_INCHES,
                    3,
                ),
                'snowfall_inches': round(
                    float(snowfall[index]) / CM_TO_INCHES,
                    3,
                ),
                'wind_speed_mph': round(
                    float(wind_speed[index]) / KM_PER_HOUR_TO_MPH,
                    2,
                ),
            })

        return forecasts[:48]

    @staticmethod
    def _validate_coordinates(latitude, longitude):
        if (
            not isinstance(latitude, Real)
            or isinstance(latitude, bool)
            or not isinstance(longitude, Real)
            or isinstance(longitude, bool)
            or not math.isfinite(latitude)
            or not math.isfinite(longitude)
        ):
            raise InvalidWeatherCoordinateError(
                'Latitude and longitude must be finite numbers.'
            )
        if not -90 <= latitude <= 90:
            raise InvalidWeatherCoordinateError(
                'Latitude must be between -90 and 90.'
            )
        if not -180 <= longitude <= 180:
            raise InvalidWeatherCoordinateError(
                'Longitude must be between -180 and 180.'
            )
