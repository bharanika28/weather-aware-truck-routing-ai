from django.test import SimpleTestCase

from routes.services.checkpoint_service import (
    CheckpointService,
    CheckpointServiceError,
    InvalidCheckpointIntervalError,
    InvalidRouteGeometryError,
)


class CheckpointServiceTests(SimpleTestCase):
    def test_10_mile_interval_always_includes_start_and_end(self):
        geometry = {
            'type': 'LineString',
            'coordinates': [[0.0, 0.0], [0.25, 0.0]],
        }

        checkpoints = CheckpointService.generate_checkpoints(
            geometry,
            10,
        )

        self.assertEqual(checkpoints[0]['sequence'], 1)
        self.assertEqual(checkpoints[0]['distance_from_start_miles'], 0.0)
        self.assertEqual(checkpoints[0]['latitude'], 0.0)
        self.assertEqual(checkpoints[0]['longitude'], 0.0)
        self.assertEqual(checkpoints[-1]['sequence'], len(checkpoints))
        self.assertEqual(
            checkpoints[-1]['longitude'],
            0.25,
        )

    def test_25_mile_and_50_mile_interpolation(self):
        geometry = {
            'type': 'LineString',
            'coordinates': [
                [-96.7970, 32.7767],
                [-96.7970, 33.4916],
            ],
        }

        checkpoints_25 = CheckpointService.generate_checkpoints(
            geometry,
            25,
        )
        checkpoints_50 = CheckpointService.generate_checkpoints(
            geometry,
            50,
        )

        self.assertGreater(len(checkpoints_25), len(checkpoints_50))
        self.assertEqual(
            checkpoints_25[0]['distance_from_start_miles'],
            0.0,
        )
        self.assertEqual(
            checkpoints_25[-1]['latitude'],
            33.4916,
        )
        self.assertEqual(
            checkpoints_50[-1]['longitude'],
            -96.7970,
        )

    def test_end_is_not_added_twice_when_exactly_on_interval(self):
        geometry = {
            'type': 'LineString',
            'coordinates': [[0.0, 0.0], [0.144927536, 0.0]],
        }

        checkpoints = CheckpointService.generate_checkpoints(
            geometry,
            10,
        )
        end_distance = checkpoints[-1]['distance_from_start_miles']
        computed_length = sum(
            1 for checkpoint in checkpoints
            if checkpoint['distance_from_start_miles'] == end_distance
        )

        self.assertEqual(computed_length, 1)
        self.assertLessEqual(
            abs(checkpoints[-1]['longitude'] - 0.144927536),
            0.000001,
        )

    def test_invalid_geometry_is_rejected(self):
        with self.assertRaises(InvalidRouteGeometryError):
            CheckpointService.generate_checkpoints(
                {'type': 'Point', 'coordinates': [0, 0]},
                10,
            )

    def test_invalid_interval_is_rejected(self):
        geometry = {
            'type': 'LineString',
            'coordinates': [[0, 0], [0.1, 0]],
        }
        with self.assertRaises(InvalidCheckpointIntervalError):
            CheckpointService.generate_checkpoints(geometry, 20)

    def test_zero_length_route_is_rejected(self):
        geometry = {
            'type': 'LineString',
            'coordinates': [[0, 0], [0, 0]],
        }
        with self.assertRaisesRegex(
            CheckpointServiceError,
            'zero-length route',
        ):
            CheckpointService.generate_checkpoints(geometry, 10)
