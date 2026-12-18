import math
from numbers import Real

import requests


OPEN_METEO_GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search'


class GeocodingServiceError(Exception):
    """Raised when a location cannot be retrieved or parsed."""


class InvalidLocationError(ValueError):
    """Raised when a place name is invalid."""


class OpenMeteoGeocodingService:
    def __init__(
        self,
        base_url=OPEN_METEO_GEOCODING_URL,
        timeout=10,
    ):
        self.base_url = base_url
        self.timeout = timeout

    def geocode(self, place_name):
        if not isinstance(place_name, str) or not place_name.strip():
            raise InvalidLocationError(
                'Place name must be a non-empty string.'
            )

        try:
            response = requests.get(
                self.base_url,
                params={
                    'name': place_name.strip(),
                    'count': 1,
                    'language': 'en',
                    'format': 'json',
                },
                timeout=self.timeout,
            )
            response.raise_for_status()
        except requests.Timeout as exc:
            raise GeocodingServiceError(
                'The geocoding API timed out.'
            ) from exc
        except requests.HTTPError as exc:
            raise GeocodingServiceError(
                f'The geocoding API returned an HTTP error: {exc}'
            ) from exc
        except requests.RequestException as exc:
            raise GeocodingServiceError(
                f'Unable to reach the geocoding API: {exc}'
            ) from exc

        try:
            payload = response.json()
        except (requests.exceptions.JSONDecodeError, ValueError) as exc:
            raise GeocodingServiceError(
                'The geocoding API returned invalid JSON.'
            ) from exc

        if not isinstance(payload, dict):
            raise GeocodingServiceError(
                'The geocoding API returned an invalid response.'
            )

        results = payload.get('results')
        if not isinstance(results, list) or not results:
            raise GeocodingServiceError(
                'No locations were found for the requested place.'
            )

        location = results[0]
        if not isinstance(location, dict):
            raise GeocodingServiceError(
                'The geocoding API returned an invalid location.'
            )

        name = location.get('name')
        country = location.get('country')
        latitude = location.get('latitude')
        longitude = location.get('longitude')

        if not isinstance(name, str) or not name.strip():
            raise GeocodingServiceError(
                'The geocoding API returned no location name.'
            )
        if not isinstance(country, str):
            country = ''

        valid_coordinates = (
            isinstance(latitude, Real)
            and not isinstance(latitude, bool)
            and isinstance(longitude, Real)
            and not isinstance(longitude, bool)
            and math.isfinite(latitude)
            and math.isfinite(longitude)
            and -90 <= latitude <= 90
            and -180 <= longitude <= 180
        )
        if not valid_coordinates:
            raise GeocodingServiceError(
                'The geocoding API returned invalid coordinates.'
            )

        return {
            'name': name.strip(),
            'country': country.strip(),
            'latitude': float(latitude),
            'longitude': float(longitude),
        }


def geocode_place(place_name, timeout=10):
    return OpenMeteoGeocodingService(timeout=timeout).geocode(place_name)
