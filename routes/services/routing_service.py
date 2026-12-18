
import math
from numbers import Real
from concurrent.futures import ThreadPoolExecutor

import requests


OSRM_BASE_URL = 'https://router.project-osrm.org'
METERS_PER_MILE = 1609.344
SECONDS_PER_HOUR = 3600
MAX_ROUTES = 3


class RoutingServiceError(Exception):
    """Raised when routing data cannot be retrieved or parsed."""


class InvalidCoordinateError(ValueError):
    """Raised when a longitude or latitude coordinate is invalid."""


def _validate_coordinate(coordinate, name):
    if not isinstance(coordinate, (tuple, list)) or len(coordinate) != 2:
        raise InvalidCoordinateError(
            f'{name} must contain longitude and latitude.'
        )

    longitude, latitude = coordinate

    if (
        not isinstance(longitude, Real)
        or isinstance(longitude, bool)
        or not isinstance(latitude, Real)
        or isinstance(latitude, bool)
        or not math.isfinite(longitude)
        or not math.isfinite(latitude)
    ):
        raise InvalidCoordinateError(
            f'{name} longitude and latitude must be finite numbers.'
        )

    if not -180 <= longitude <= 180:
        raise InvalidCoordinateError(
            f'{name} longitude must be between -180 and 180.'
        )

    if not -90 <= latitude <= 90:
        raise InvalidCoordinateError(
            f'{name} latitude must be between -90 and 90.'
        )

    return float(longitude), float(latitude)


class OSRMRoutingService:

    def __init__(self, base_url=OSRM_BASE_URL, timeout=10):
        self.base_url = base_url.rstrip('/')
        self.timeout = timeout

    def _parse_routes(self, payload):
        if not isinstance(payload, dict):
            return []

        if payload.get('code') != 'Ok':
            return []

        routes = payload.get('routes')

        if not isinstance(routes, list):
            return []

        parsed_routes = []

        for route_number, route in enumerate(routes, start=1):
            if not isinstance(route, dict):
                continue

            geometry = route.get('geometry')
            distance = route.get('distance')
            duration = route.get('duration')

            if (
                not isinstance(geometry, dict)
                or geometry.get('type') != 'LineString'
                or not isinstance(geometry.get('coordinates'), list)
                or len(geometry['coordinates']) < 2
            ):
                continue

            if (
                not isinstance(distance, Real)
                or isinstance(distance, bool)
                or not math.isfinite(distance)
                or distance <= 0
                or not isinstance(duration, Real)
                or isinstance(duration, bool)
                or not math.isfinite(duration)
                or duration <= 0
            ):
                continue

            legs = route.get('legs')
            summary_parts = []

            if isinstance(legs, list):
                for leg in legs:
                    if isinstance(leg, dict):
                        summary = leg.get('summary')

                        if isinstance(summary, str) and summary.strip():
                            summary_parts.append(summary.strip())

            summary = (
                '; '.join(dict.fromkeys(summary_parts))
                if summary_parts
                else f'OSRM route {route_number}'
            )

            parsed_routes.append({
                'geometry': geometry,
                'distance_miles': round(
                    float(distance) / METERS_PER_MILE, 2
                ),
                'duration_hours': round(
                    float(duration) / SECONDS_PER_HOUR, 2
                ),
                'summary': summary,
            })

        return parsed_routes

    def _request_routes(self, coordinates, alternatives='false'):
        url = f'{self.base_url}/route/v1/driving/{coordinates}'

        response = requests.get(
            url,
            params={
                'alternatives': alternatives,
                'geometries': 'geojson',
                'overview': 'full',
            },
            timeout=self.timeout,
        )

        response.raise_for_status()
        return self._parse_routes(response.json())

    def _geometry_signature(self, route):
        coordinates = route['geometry']['coordinates']

        return tuple(
            (round(point[0], 4), round(point[1], 4))
            for point in coordinates
            if (
                isinstance(point, (list, tuple))
                and len(point) >= 2
            )
        )

    def _get_waypoints(self, origin, destination):
        lon1, lat1 = origin
        lon2, lat2 = destination

        mid_lat = (lat1 + lat2) / 2
        mid_lon = (lon1 + lon2) / 2

        cos_lat = max(abs(math.cos(math.radians(mid_lat))), 0.1)

        dx = (lon2 - lon1) * cos_lat
        dy = lat2 - lat1

        length = math.hypot(dx, dy)

        if length < 0.01:
            return []

        perpendicular_x = -dy / length
        perpendicular_y = dx / length

        waypoints = []

        # Try different offsets on both sides of the direct line.
        for offset_miles in (25, 50):
            for direction in (1, -1):
                offset = offset_miles * direction

                waypoint_lon = (
                    mid_lon
                    + (perpendicular_x * offset / (69 * cos_lat))
                )

                waypoint_lat = (
                    mid_lat
                    + (perpendicular_y * offset / 69)
                )

                if (
                    -180 <= waypoint_lon <= 180
                    and -90 <= waypoint_lat <= 90
                ):
                    waypoints.append(
                        (waypoint_lon, waypoint_lat)
                    )

        return waypoints

    def get_routes(self, origin, destination):

        origin = _validate_coordinate(origin, 'origin')
        destination = _validate_coordinate(destination, 'destination')

        coordinates = (
            f'{origin[0]},{origin[1]};'
            f'{destination[0]},{destination[1]}'
        )

        # First request: get normal OSRM alternatives.
        try:
            routes = self._request_routes(
                coordinates,
                alternatives='3',
            )

        except requests.Timeout as exc:
            raise RoutingServiceError(
                'The OSRM routing API timed out.'
            ) from exc

        except requests.RequestException as exc:
            raise RoutingServiceError(
                f'Unable to reach the OSRM routing API: {exc}'
            ) from exc

        except ValueError as exc:
            raise RoutingServiceError(
                'The OSRM routing API returned invalid JSON.'
            ) from exc

        if not routes:
            raise RoutingServiceError(
                'The OSRM routing API returned no valid routes.'
            )

        # Remove duplicate routes from the initial response.
        unique_routes = []
        signatures = set()

        for route in routes:
            signature = self._geometry_signature(route)

            if signature and signature not in signatures:
                signatures.add(signature)
                unique_routes.append(route)

        if len(unique_routes) >= MAX_ROUTES:
            return unique_routes[:MAX_ROUTES]

        # Fallback: calculate routes through different waypoints.
        waypoints = self._get_waypoints(origin, destination)

        def fetch_waypoint_route(waypoint):
            waypoint_coordinates = (
                f'{origin[0]},{origin[1]};'
                f'{waypoint[0]},{waypoint[1]};'
                f'{destination[0]},{destination[1]}'
            )

            try:
                return self._request_routes(
                    waypoint_coordinates,
                    alternatives='false',
                )
            except (requests.RequestException, ValueError):
                return []

        # Run fallback requests concurrently to reduce waiting time.
        with ThreadPoolExecutor(max_workers=4) as executor:
            fallback_results = list(
                executor.map(fetch_waypoint_route, waypoints)
            )

        for candidate_routes in fallback_results:
            for route in candidate_routes:
                signature = self._geometry_signature(route)

                if not signature or signature in signatures:
                    continue

                signatures.add(signature)
                unique_routes.append(route)

                if len(unique_routes) >= MAX_ROUTES:
                    return unique_routes[:MAX_ROUTES]

        # Return only real routes; never fabricate a third route.
        return unique_routes[:MAX_ROUTES]


def get_osrm_routes(origin, destination, timeout=10):
    return OSRMRoutingService(timeout=timeout).get_routes(
        origin,
        destination,
    )
