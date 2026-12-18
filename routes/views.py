
import math
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from numbers import Real

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .services.checkpoint_service import (
    CheckpointService,
    CheckpointServiceError,
)
from .services.geocoding_service import (
    GeocodingServiceError,
    InvalidLocationError,
    geocode_place,
)
from .services.facility_service import (
    FacilityServiceError,
    get_route_facilities,
)
from .services.recommendation_service import RouteRecommendationService
from .services.risk_service import RiskCalculator
from .services.routing_service import (
    RoutingServiceError,
    get_osrm_routes,
)
from .services.weather_service import (
    OpenMeteoWeatherService,
    WeatherServiceError,
)


@api_view(['GET'])
def health(request):
    return Response({
        'status': 'success',
        'message': 'WeatherRoute AI Backend is running',
    })


def _parse_departure_datetime(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError('departure_datetime is required.')

    try:
        parsed = datetime.fromisoformat(
            value.strip().replace('Z', '+00:00')
        )
    except ValueError as exc:
        raise ValueError(
            'departure_datetime must be a valid ISO-8601 datetime.'
        ) from exc

    return parsed.replace(tzinfo=None)


def _parse_forecast_datetime(value):
    if not isinstance(value, str) or not value:
        return None

    try:
        parsed = datetime.fromisoformat(
            value.replace('Z', '+00:00')
        )
        return parsed.replace(tzinfo=None)
    except ValueError:
        return None


def _match_forecast(departure, forecasts):
    if not isinstance(forecasts, list):
        return None

    nearest = None
    nearest_difference = None

    for forecast in forecasts:
        if not isinstance(forecast, dict):
            continue

        timestamp = _parse_forecast_datetime(
            forecast.get('timestamp')
        )

        if timestamp is None:
            continue

        difference = abs(
            (timestamp - departure).total_seconds()
        )

        if (
            nearest_difference is None
            or difference < nearest_difference
        ):
            nearest_difference = difference
            nearest = forecast

    if nearest is None or nearest_difference > 30 * 60:
        return None

    return nearest


def _validate_request(data):
    if not isinstance(data, dict):
        raise ValueError('Request body must be a JSON object.')

    origin = data.get('origin')
    destination = data.get('destination')

    if not isinstance(origin, str) or not origin.strip():
        raise ValueError('origin must be a non-empty place name.')

    if not isinstance(destination, str) or not destination.strip():
        raise ValueError('destination must be a non-empty place name.')

    departure = _parse_departure_datetime(
        data.get('departure_datetime')
    )

    load_weight = data.get('load_weight_lbs')

    if (
        not isinstance(load_weight, Real)
        or isinstance(load_weight, bool)
        or not math.isfinite(load_weight)
        or load_weight <= 0
    ):
        raise ValueError(
            'load_weight_lbs must be a positive number.'
        )

    interval = data.get('checkpoint_interval_miles')

    if (
        not isinstance(interval, Real)
        or isinstance(interval, bool)
        or interval not in (10, 25, 50)
    ):
        raise ValueError(
            'checkpoint_interval_miles must be 10, 25 or 50.'
        )

    return {
        'origin': origin.strip(),
        'destination': destination.strip(),
        'departure': departure,
        'load_weight_lbs': float(load_weight),
        'checkpoint_interval_miles': int(interval),
    }


def _load_weather_cache(checkpoints, weather_service):
    """Fetch weather concurrently for unique checkpoint coordinates."""

    locations = {}

    for checkpoint in checkpoints:
        latitude = checkpoint['latitude']
        longitude = checkpoint['longitude']

        key = (
            round(latitude, 5),
            round(longitude, 5),
        )

        locations[key] = (latitude, longitude)

    def fetch_weather(item):
        key, coordinates = item
        latitude, longitude = coordinates

        try:
            forecast = weather_service.get_hourly_forecast(
                latitude,
                longitude,
            )
            return key, forecast

        except WeatherServiceError:
            return key, None

    items = list(locations.items())

    if not items:
        return {}

    with ThreadPoolExecutor(max_workers=8) as executor:
        results = list(executor.map(fetch_weather, items))

    return dict(results)


def _weather_result_for_checkpoint(
    checkpoint,
    departure,
    route_distance_miles,
    route_duration_hours,
    weather_cache,
    load_weight,
):
    latitude = checkpoint['latitude']
    longitude = checkpoint['longitude']

    cache_key = (
        round(latitude, 5),
        round(longitude, 5),
    )

    distance = checkpoint['distance_from_start_miles']

    if route_distance_miles > 0:
        elapsed_hours = (
            route_duration_hours
            * distance
            / route_distance_miles
        )
    else:
        elapsed_hours = 0

    estimated_arrival = departure + timedelta(
        hours=elapsed_hours
    )

    forecasts = weather_cache.get(cache_key)

    weather = _match_forecast(
        estimated_arrival,
        forecasts,
    )

    if weather is None:
        checkpoint_weather = None

        risk_result = {
            'wind_risk': 'Unknown',
            'precipitation_risk': 'Unknown',
            'snowfall_risk': 'Unknown',
            'overall_risk': 'Unknown',
        }

    else:
        checkpoint_weather = dict(weather)

        risk_result = RiskCalculator.calculate(
            checkpoint_weather,
            load_weight,
        )

    return (
        estimated_arrival,
        checkpoint_weather,
        risk_result,
    )


@api_view(['POST'])
def analyze_route(request):

    # 1. Validate request
    try:
        values = _validate_request(request.data)

    except (ValueError, TypeError) as exc:
        return Response(
            {
                'status': 'error',
                'message': str(exc),
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    # 2. Geocode origin and destination concurrently
    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            origin_future = executor.submit(
                geocode_place,
                values['origin'],
            )

            destination_future = executor.submit(
                geocode_place,
                values['destination'],
            )

            origin_location = origin_future.result()
            destination_location = destination_future.result()

    except (InvalidLocationError, GeocodingServiceError) as exc:
        return Response(
            {
                'status': 'error',
                'message': f'Unable to geocode location: {exc}',
            },
            status=status.HTTP_502_BAD_GATEWAY,
        )

    # 3. Get alternative routes from OSRM
    try:
        routes = get_osrm_routes(
            (
                origin_location['longitude'],
                origin_location['latitude'],
            ),
            (
                destination_location['longitude'],
                destination_location['latitude'],
            ),
        )

    except RoutingServiceError as exc:
        return Response(
            {
                'status': 'error',
                'message': f'Unable to calculate routes: {exc}',
            },
            status=status.HTTP_502_BAD_GATEWAY,
        )

    if not routes:
        return Response(
            {
                'status': 'error',
                'message': 'No routes were returned by the routing service.',
            },
            status=status.HTTP_502_BAD_GATEWAY,
        )

    # Process up to 3 actual routes returned by OSRM.
    routes = routes[:3]

    # 4. Generate checkpoints for all routes
    route_data = []
    all_checkpoints = []

    for route in routes:
        try:
            checkpoints = CheckpointService.generate_checkpoints(
                route['geometry'],
                values['checkpoint_interval_miles'],
            )

        except CheckpointServiceError:
            continue

        route_data.append((route, checkpoints))
        all_checkpoints.extend(checkpoints)

    if not route_data:
        return Response(
            {
                'status': 'error',
                'message': 'No usable routes could be analyzed.',
            },
            status=status.HTTP_502_BAD_GATEWAY,
        )

    # 5. Fetch weather once for shared checkpoint locations
    weather_service = OpenMeteoWeatherService()

    weather_cache = _load_weather_cache(
        all_checkpoints,
        weather_service,
    )

    analyzed_routes = []

    # 6. Analyze each route
    for route_index, (route, checkpoints) in enumerate(
        route_data,
        start=1,
    ):
        analyzed_checkpoints = []

        for checkpoint in checkpoints:
            (
                estimated_arrival,
                checkpoint_weather,
                risk_result,
            ) = _weather_result_for_checkpoint(
                checkpoint,
                values['departure'],
                route['distance_miles'],
                route['duration_hours'],
                weather_cache,
                values['load_weight_lbs'],
            )

            analyzed_checkpoint = dict(checkpoint)

            analyzed_checkpoint['estimated_arrival'] = (
                estimated_arrival.isoformat()
            )

            analyzed_checkpoint['weather'] = checkpoint_weather
            analyzed_checkpoint.update(risk_result)

            analyzed_checkpoints.append(analyzed_checkpoint)

        # 7. Calculate risk distances
        risk_segments = []

        severe_miles = 0.0
        high_miles = 0.0

        for index, checkpoint in enumerate(
            analyzed_checkpoints
        ):
            if index + 1 >= len(analyzed_checkpoints):
                continue

            segment_distance = (
                analyzed_checkpoints[index + 1][
                    'distance_from_start_miles'
                ]
                - checkpoint['distance_from_start_miles']
            )

            if segment_distance <= 0:
                continue

            risk = checkpoint['overall_risk']

            if risk == 'Severe':
                severe_miles += segment_distance

            elif risk == 'High':
                high_miles += segment_distance

            risk_segments.append({
                'risk': risk,
                'distance_miles': round(
                    segment_distance,
                    6,
                ),
            })

        # 8. Build analyzed route
        analyzed_route = dict(route)

        analyzed_route.update({
            'id': f'route-{route_index}',
            'checkpoints': analyzed_checkpoints,
            'risk_distance_data': risk_segments,
            'severe_risk_miles': round(
                severe_miles,
                6,
            ),
            'high_risk_miles': round(
                high_miles,
                6,
            ),
        })

        analyzed_routes.append(analyzed_route)

    # 9. Check analyzed routes
    if not analyzed_routes:
        return Response(
            {
                'status': 'error',
                'message': 'No usable routes could be analyzed.',
            },
            status=status.HTTP_502_BAD_GATEWAY,
        )

    # 10. Recommend the safest route
    recommendation = RouteRecommendationService.compare_routes(
        analyzed_routes
    )

    # 11. Return all analyzed routes
    return Response({
        'status': 'success',
        'origin': origin_location,
        'destination': destination_location,
        'departure_datetime': values['departure'].isoformat(),
        'load_weight_lbs': values['load_weight_lbs'],
        'checkpoint_interval_miles': values[
            'checkpoint_interval_miles'
        ],
        'recommended_route': recommendation[
            'recommended_route'
        ],
        'reason': recommendation['reason'],
        'ranked_routes': recommendation['ranked_routes'],
    })


@api_view(['POST'])
def get_facilities(request):
    routes = request.data.get('routes') if isinstance(
        request.data,
        dict,
    ) else None

    if not isinstance(routes, list) or not routes:
        return Response(
            {
                'status': 'error',
                'message': 'routes must be a non-empty list.',
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    has_valid_route = False

    for route in routes[:3]:
        if not isinstance(route, dict):
            continue

        path = route.get('path')

        if not isinstance(path, list):
            continue

        for point in path:
            if not isinstance(point, (list, tuple)) or len(point) < 2:
                continue

            try:
                latitude = float(point[0])
                longitude = float(point[1])
            except (TypeError, ValueError):
                continue

            if (
                math.isfinite(latitude)
                and math.isfinite(longitude)
                and -90 <= latitude <= 90
                and -180 <= longitude <= 180
            ):
                has_valid_route = True
                break

        if has_valid_route:
            break

    if not has_valid_route:
        return Response(
            {
                'status': 'error',
                'message': 'routes must contain valid [lat, lon] paths.',
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        facilities = get_route_facilities(routes)
    except FacilityServiceError as exc:
        return Response(
            {
                'status': 'success',
                'facilities': [],
                'warning': (
                    'Facility data is temporarily unavailable. '
                    'Please try again later.'
                ),
            },
            status=status.HTTP_200_OK,
        )

    return Response({
        'status': 'success',
        'facilities': facilities,
    })
