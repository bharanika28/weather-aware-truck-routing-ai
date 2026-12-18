import math
from numbers import Real


EARTH_RADIUS_MILES = 3958.7613
SUPPORTED_INTERVALS_MILES = (10, 25, 50)


class CheckpointServiceError(Exception):
    """Raised when route checkpoints cannot be generated."""


class InvalidRouteGeometryError(CheckpointServiceError):
    """Raised when a route geometry is invalid."""


class InvalidCheckpointIntervalError(CheckpointServiceError):
    """Raised when a checkpoint interval is invalid."""


class CheckpointService:
    @staticmethod
    def generate_checkpoints(route_geometry, interval_miles):
        if (
            not isinstance(interval_miles, Real)
            or isinstance(interval_miles, bool)
            or interval_miles not in SUPPORTED_INTERVALS_MILES
        ):
            raise InvalidCheckpointIntervalError(
                'Checkpoint interval must be 10, 25 or 50 miles.'
            )

        if not isinstance(route_geometry, dict):
            raise InvalidRouteGeometryError(
                'Route geometry must be a GeoJSON object.'
            )
        if route_geometry.get('type') != 'LineString':
            raise InvalidRouteGeometryError(
                'Route geometry must be a GeoJSON LineString.'
            )

        coordinates = route_geometry.get('coordinates')
        if not isinstance(coordinates, list) or len(coordinates) < 2:
            raise InvalidRouteGeometryError(
                'Route LineString must contain at least two coordinates.'
            )

        validated = []
        for point in coordinates:
            if not isinstance(point, (list, tuple)) or len(point) < 2:
                raise InvalidRouteGeometryError(
                    'Each route coordinate must contain longitude and latitude.'
                )

            longitude, latitude = point[0], point[1]
            if (
                not isinstance(longitude, Real)
                or isinstance(longitude, bool)
                or not isinstance(latitude, Real)
                or isinstance(latitude, bool)
                or not math.isfinite(longitude)
                or not math.isfinite(latitude)
                or longitude < -180
                or longitude > 180
                or latitude < -90
                or latitude > 90
            ):
                raise InvalidRouteGeometryError(
                    'Route coordinates contain invalid longitude or latitude values.'
                )
            validated.append((float(longitude), float(latitude)))

        cumulative_miles = [0.0]
        for start, end in zip(validated, validated[1:]):
            segment_miles = CheckpointService._haversine_miles(start, end)
            cumulative_miles.append(
                cumulative_miles[-1] + segment_miles
            )

        total_miles = cumulative_miles[-1]
        if total_miles <= 0:
            raise CheckpointServiceError(
                'Cannot generate checkpoints for a zero-length route.'
            )

        checkpoints = [
            CheckpointService._checkpoint(
                sequence=1,
                distance=0.0,
                longitude=validated[0][0],
                latitude=validated[0][1],
            )
        ]

        target_miles = float(interval_miles)
        segment_index = 0
        while target_miles < total_miles:
            while (
                segment_index < len(validated) - 1
                and cumulative_miles[segment_index + 1] < target_miles
            ):
                segment_index += 1

            segment_start_distance = cumulative_miles[segment_index]
            segment_end_distance = cumulative_miles[segment_index + 1]
            segment_length = segment_end_distance - segment_start_distance

            if segment_length <= 0:
                raise CheckpointServiceError(
                    'Cannot interpolate across a zero-length route segment.'
                )

            fraction = (
                (target_miles - segment_start_distance)
                / segment_length
            )
            start_longitude, start_latitude = validated[segment_index]
            end_longitude, end_latitude = validated[segment_index + 1]
            longitude = start_longitude + (
                (end_longitude - start_longitude) * fraction
            )
            latitude = start_latitude + (
                (end_latitude - start_latitude) * fraction
            )

            checkpoints.append(
                CheckpointService._checkpoint(
                    sequence=len(checkpoints) + 1,
                    distance=target_miles,
                    longitude=longitude,
                    latitude=latitude,
                )
            )
            target_miles += float(interval_miles)

        if (
            abs(checkpoints[-1]['distance_from_start_miles'] - total_miles)
            > 1e-9
        ):
            checkpoints.append(
                CheckpointService._checkpoint(
                    sequence=len(checkpoints) + 1,
                    distance=total_miles,
                    longitude=validated[-1][0],
                    latitude=validated[-1][1],
                )
            )

        return checkpoints

    @staticmethod
    def _checkpoint(sequence, distance, longitude, latitude):
        return {
            'sequence': sequence,
            'distance_from_start_miles': round(distance, 6),
            'latitude': round(latitude, 6),
            'longitude': round(longitude, 6),
        }

    @staticmethod
    def _haversine_miles(start, end):
        start_longitude, start_latitude = start
        end_longitude, end_latitude = end

        latitude_1 = math.radians(start_latitude)
        latitude_2 = math.radians(end_latitude)
        latitude_delta = math.radians(end_latitude - start_latitude)
        longitude_delta = math.radians(
            end_longitude - start_longitude
        )

        haversine = (
            math.sin(latitude_delta / 2) ** 2
            + math.cos(latitude_1)
            * math.cos(latitude_2)
            * math.sin(longitude_delta / 2) ** 2
        )
        central_angle = 2 * math.atan2(
            math.sqrt(haversine),
            math.sqrt(max(0.0, 1 - haversine)),
        )
        return EARTH_RADIUS_MILES * central_angle
