
import logging
import os
import time

import requests


GEOAPIFY_PLACES_URL = "https://api.geoapify.com/v2/places"
GEOAPIFY_TIMEOUT_SECONDS = 45
GEOAPIFY_MAX_RETRIES = 2
GEOAPIFY_RETRY_BACKOFF_SECONDS = 0.5
GEOAPIFY_LIMIT = 200
FACILITY_BUFFER_METERS = 2500
MAX_SAMPLE_POINTS_PER_ROUTE = 6
MAX_ROUTE_SAMPLE_POINTS = 8

logger = logging.getLogger(__name__)


class FacilityServiceError(Exception):
    """Raised when nearby facility data cannot be retrieved."""


def _sample_route(path):
    if not isinstance(path, list) or not path:
        return []

    valid = []

    for point in path:
        if (
            not isinstance(point, (list, tuple))
            or len(point) < 2
        ):
            continue

        lat, lon = point[0], point[1]

        try:
            lat, lon = float(lat), float(lon)
        except (TypeError, ValueError):
            continue

        if -90 <= lat <= 90 and -180 <= lon <= 180:
            valid.append((lat, lon))

    if len(valid) <= MAX_SAMPLE_POINTS_PER_ROUTE:
        return valid

    step = (
        len(valid) - 1
    ) / (MAX_SAMPLE_POINTS_PER_ROUTE - 1)

    return [
        valid[round(i * step)]
        for i in range(MAX_SAMPLE_POINTS_PER_ROUTE)
    ]


def _format_address(properties):
    def text(key):
        value = properties.get(key, "")
        return str(value).strip() if value is not None else ""

    formatted = text("formatted")
    if formatted:
        return formatted

    street = text("street")
    house_number = text("housenumber")

    if house_number and street:
        street = f"{house_number} {street}"

    return ", ".join(filter(None, [
        street,
        text("postcode"),
        text("city"),
        text("state"),
        text("country"),
    ]))


def _deduplicate_nearby_points(points):
    unique = []
    seen = set()

    for lat, lon in points:
        key = (round(lat, 2), round(lon, 2))

        if key in seen:
            continue

        seen.add(key)
        unique.append((lat, lon))

        if len(unique) >= MAX_ROUTE_SAMPLE_POINTS:
            break

    return unique


def _classify_facility(properties):
    categories = properties.get("categories", [])

    if not isinstance(categories, list):
        categories = []

    normalized_categories = [
        str(category).lower()
        for category in categories
    ]
    name = str(
        properties.get("name")
        or properties.get("address_line1")
        or ""
    ).lower()

    category_text = " ".join(normalized_categories)

    if (
        "rest_area" in category_text
        or "rest area" in name
        or "roadside rest" in name
    ):
        return "rest_area"

    if (
        "truck_stop" in category_text
        or "truck stop" in name
        or "truck plaza" in name
        or "trucking service" in name
        or str(properties.get("hgv", "")).lower() == "yes"
        or str(properties.get("truck", "")).lower() == "yes"
    ):
        return "truck_stop"

    if any(
        category.startswith("service.vehicle.fuel")
        for category in normalized_categories
    ):
        return "fuel"

    if any(
        category == "parking"
        or category.startswith("parking.")
        for category in normalized_categories
    ):
        return "parking"

    return None


def _normalize_feature(feature):
    if not isinstance(feature, dict):
        return None

    properties = feature.get("properties")

    if not isinstance(properties, dict):
        properties = {}

    facility_type = _classify_facility(properties)

    if facility_type is None:
        return None

    geometry = feature.get("geometry")
    position = (
        geometry.get("coordinates")
        if isinstance(geometry, dict)
        else None
    )

    if (
        not isinstance(position, (list, tuple))
        or len(position) < 2
    ):
        return None

    try:
        lon = float(position[0])
        lat = float(position[1])
    except (TypeError, ValueError):
        return None

    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None

    place_id = (
        properties.get("place_id")
        or feature.get("id")
        or f"{facility_type}-{lat:.6f}-{lon:.6f}"
    )

    name = (
        properties.get("name")
        or properties.get("address_line1")
        or {
            "fuel": "Fuel Station",
            "truck_stop": "Truck Stop",
            "rest_area": "Rest Area",
            "parking": "Parking Facility",
        }[facility_type]
    )

    return {
        "id": f"geoapify-{place_id}",
        "type": facility_type,
        "name": str(name),
        "lat": lat,
        "lon": lon,
        "address": _format_address(properties),
        "brand": str(properties.get("brand") or ""),
        "opening_hours": str(
            properties.get("opening_hours")
            or properties.get("opening_hours:covid19")
            or ""
        ),
    }


def _request_geoapify(api_key, body):
    response = None

    for attempt in range(GEOAPIFY_MAX_RETRIES + 1):
        try:
            response = requests.post(
                GEOAPIFY_PLACES_URL,
                params={"apiKey": api_key},
                json=body,
                headers={"Content-Type": "application/json"},
                timeout=GEOAPIFY_TIMEOUT_SECONDS,
            )
            response.raise_for_status()
            break

        except (requests.exceptions.Timeout,
                requests.exceptions.ConnectionError) as exc:
            logger.warning(
                "Geoapify request failed endpoint=%s status=timeout "
                "exception=%s attempt=%s",
                GEOAPIFY_PLACES_URL,
                type(exc).__name__,
                attempt + 1,
            )

            if attempt >= GEOAPIFY_MAX_RETRIES:
                raise FacilityServiceError(
                    "The facility provider timed out."
                ) from exc

            time.sleep(
                GEOAPIFY_RETRY_BACKOFF_SECONDS * (2 ** attempt)
            )

        except requests.exceptions.HTTPError as exc:
            status_code = getattr(
                getattr(exc, "response", None),
                "status_code",
                None,
            )
            logger.warning(
                "Geoapify request failed endpoint=%s status=%s "
                "exception=%s attempt=%s",
                GEOAPIFY_PLACES_URL,
                status_code or "unknown",
                type(exc).__name__,
                attempt + 1,
            )

            if status_code in (400, 401, 403):
                if status_code in (401, 403):
                    raise FacilityServiceError(
                        "The facility provider rejected the API key."
                    ) from exc

                raise FacilityServiceError(
                    "The Geoapify request was rejected."
                ) from exc

            retryable_status = (
                status_code == 429
                or (
                    isinstance(status_code, int)
                    and 500 <= status_code <= 599
                )
            )

            if not retryable_status or attempt >= GEOAPIFY_MAX_RETRIES:
                if status_code == 429:
                    raise FacilityServiceError(
                        "The facility provider rate limit was exceeded."
                    ) from exc

                raise FacilityServiceError(
                    f"The facility provider returned HTTP "
                    f"{status_code or 'error'}."
                ) from exc

            time.sleep(
                GEOAPIFY_RETRY_BACKOFF_SECONDS * (2 ** attempt)
            )

        except requests.exceptions.RequestException as exc:
            logger.warning(
                "Geoapify request failed endpoint=%s status=unknown "
                "exception=%s attempt=%s",
                GEOAPIFY_PLACES_URL,
                type(exc).__name__,
                attempt + 1,
            )

            if attempt >= GEOAPIFY_MAX_RETRIES:
                raise FacilityServiceError(
                    "Unable to reach the facility provider."
                ) from exc

            time.sleep(
                GEOAPIFY_RETRY_BACKOFF_SECONDS * (2 ** attempt)
            )

    try:
        payload = response.json()
    except (requests.exceptions.JSONDecodeError, ValueError) as exc:
        logger.warning(
            "Geoapify returned invalid JSON endpoint=%s status=%s "
            "content_type=%s exception=%s",
            GEOAPIFY_PLACES_URL,
            response.status_code,
            response.headers.get("Content-Type", "missing"),
            type(exc).__name__,
        )
        raise FacilityServiceError(
            "The facility provider returned invalid data."
        ) from exc

    if (
        not isinstance(payload, dict)
        or payload.get("type") != "FeatureCollection"
        or not isinstance(payload.get("features"), list)
    ):
        raise FacilityServiceError(
            "The facility provider returned invalid data."
        )

    return payload


def get_route_facilities(routes):
    if not isinstance(routes, list) or not routes:
        return []

    points = []

    for route in routes[:3]:
        if not isinstance(route, dict):
            continue

        points.extend(_sample_route(route.get("path", [])))

    points = _deduplicate_nearby_points(points)

    if not points:
        return []

    api_key = os.getenv("GEOAPIFY_API_KEY", "").strip()

    if not api_key:
        raise FacilityServiceError(
            "Facility provider is not configured."
        )

    coordinates = [
        [lon, lat]
        for lat, lon in points
    ]

    categories = [
        "service.vehicle.fuel",
        "parking",
        "parking.cars",
        "parking.surface",
        "service.vehicle",
    ]

    facilities = {}

    for category in categories:
        body = {
            "categories": [category],
            "filter": {
                "type": "polyline",
                "geometry": {
                    "type": "LineString",
                    "coordinates": coordinates,
                },
                "buffer": FACILITY_BUFFER_METERS,
            },
            "limit": GEOAPIFY_LIMIT,
        }
        payload = _request_geoapify(api_key, body)

        for feature in payload["features"]:
            facility = _normalize_feature(feature)

            if facility is None:
                continue

            facilities[facility["id"]] = facility

    return list(facilities.values())
