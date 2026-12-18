import math
from numbers import Real


RISK_SCORES = {
    'Low': 1,
    'Moderate': 2,
    'High': 3,
    'Severe': 4,
    'No Travel': 5,
}


class RecommendationDataError(ValueError):
    pass


class RouteRecommendationService:
    @staticmethod
    def compare_routes(routes):
        if not isinstance(routes, (list, tuple)):
            raise RecommendationDataError(
                'Routes must be provided as a list.'
            )
        if not routes:
            raise RecommendationDataError(
                'At least one route is required.'
            )

        analyzed = []
        for index, route in enumerate(routes):
            if not isinstance(route, dict):
                raise RecommendationDataError(
                    f'Route at index {index} is invalid.'
                )

            severe_miles = RouteRecommendationService._finite_metric(
                route.get('severe_risk_miles'),
                default=None,
            )
            high_miles = RouteRecommendationService._finite_metric(
                route.get('high_risk_miles'),
                default=None,
            )
            duration_hours = RouteRecommendationService._duration_metric(route)
            average_risk_score = RouteRecommendationService._average_risk_score(route)

            entry = dict(route)
            entry['severe_risk_miles'] = severe_miles
            entry['high_risk_miles'] = high_miles
            entry['duration_hours'] = duration_hours
            entry['average_risk_score'] = average_risk_score
            entry['_input_index'] = index
            analyzed.append(entry)

        ranked = sorted(
            analyzed,
            key=RouteRecommendationService._ranking_key,
        )

        recommended = dict(ranked[0])
        recommended.pop('_input_index', None)
        recommendation_reason = (
            'Recommended by the strict priority: fewest Severe-risk miles, '
            'then fewest High-risk miles, then lowest weighted average risk '
            'score, then shortest travel duration.'
        )

        comparison = []
        for rank, route in enumerate(ranked, start=1):
            comparison_entry = dict(route)
            comparison_entry['rank'] = rank
            comparison_entry.pop('_input_index', None)
            comparison.append(comparison_entry)

        return {
            'recommended_route': recommended,
            'reason': recommendation_reason,
            'ranked_routes': comparison,
        }

    @staticmethod
    def _ranking_key(route):
        severe_miles = route['severe_risk_miles']
        if severe_miles is None:
            severe_miles = float('inf')

        high_miles = route['high_risk_miles']
        if high_miles is None:
            high_miles = float('inf')

        average_score = route['average_risk_score']
        if average_score is None:
            average_score = float('inf')

        duration = route['duration_hours']
        if duration is None:
            duration = float('inf')

        return (
            severe_miles,
            high_miles,
            average_score,
            duration,
            route['_input_index'],
        )

    @staticmethod
    def _finite_metric(value, default=None):
        if (
            isinstance(value, Real)
            and not isinstance(value, bool)
            and math.isfinite(value)
            and value >= 0
        ):
            return float(value)
        return default

    @staticmethod
    def _duration_metric(route):
        for key in ('duration_hours', 'duration'):
            value = route.get(key)
            if (
                isinstance(value, Real)
                and not isinstance(value, bool)
                and math.isfinite(value)
                and value >= 0
            ):
                return float(value)
        return None

    @staticmethod
    def _average_risk_score(route):
        segments = (
            route.get('risk_distance_data')
            or route.get('risk_segments')
            or route.get('segments')
        )
        if isinstance(segments, list):
            weighted_score = 0.0
            weighted_distance = 0.0
            for segment in segments:
                if not isinstance(segment, dict):
                    continue

                risk = (
                    segment.get('risk')
                    or segment.get('overall_risk')
                    or segment.get('risk_level')
                )
                score = RISK_SCORES.get(risk)

                distance = (
                    segment.get('distance_miles')
                    or segment.get('distance')
                )
                distance = RouteRecommendationService._finite_metric(distance)
                if score is not None and distance is not None and distance > 0:
                    weighted_score += score * distance
                    weighted_distance += distance

            if weighted_distance > 0:
                return round(weighted_score / weighted_distance, 6)

        checkpoints = route.get('checkpoints')
        if not isinstance(checkpoints, list) or len(checkpoints) < 1:
            return None

        weighted_score = 0.0
        weighted_distance = 0.0
        previous_distance = 0.0

        for checkpoint in checkpoints:
            if not isinstance(checkpoint, dict):
                continue

            distance = (
                checkpoint.get('distance_from_start_miles')
                or checkpoint.get('distance_miles')
            )
            distance = RouteRecommendationService._finite_metric(distance)

            risk = (
                checkpoint.get('risk')
                or checkpoint.get('overall_risk')
                or checkpoint.get('risk_level')
            )
            score = RISK_SCORES.get(risk)

            if (
                distance is not None
                and score is not None
                and distance >= previous_distance
            ):
                segment_distance = distance - previous_distance
                if segment_distance > 0:
                    weighted_score += score * segment_distance
                    weighted_distance += segment_distance
                previous_distance = distance

        if weighted_distance > 0:
            return round(weighted_score / weighted_distance, 6)
        return None
