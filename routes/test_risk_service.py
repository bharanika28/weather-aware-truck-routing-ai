from django.test import SimpleTestCase

from routes.services.risk_service import RiskCalculator


class RiskCalculatorTests(SimpleTestCase):
    def test_wind_threshold_boundaries(self):
        cases = {
            24.999: 'Low',
            25: 'Moderate',
            34.999: 'Moderate',
            35: 'High',
            44.999: 'High',
            45: 'Severe',
            54.999: 'Severe',
            55: 'No Travel',
        }
        for wind, expected in cases.items():
            with self.subTest(wind=wind):
                self.assertEqual(
                    RiskCalculator.calculate_wind_risk(wind),
                    expected,
                )

    def test_precipitation_threshold_boundaries(self):
        cases = {
            0.099: 'Low',
            0.10: 'Moderate',
            0.249: 'Moderate',
            0.25: 'High',
            0.499: 'High',
            0.50: 'Severe',
            1.00: 'Severe',
            1.001: 'No Travel',
        }
        for precipitation, expected in cases.items():
            with self.subTest(precipitation=precipitation):
                self.assertEqual(
                    RiskCalculator.calculate_precipitation_risk(
                        precipitation
                    ),
                    expected,
                )

    def test_snowfall_threshold_boundaries(self):
        cases = {
            0.499: 'Low',
            0.5: 'Moderate',
            0.999: 'Moderate',
            1.0: 'High',
            1.999: 'High',
            2.0: 'Severe',
            3.0: 'Severe',
            3.001: 'No Travel',
        }
        for snowfall, expected in cases.items():
            with self.subTest(snowfall=snowfall):
                self.assertEqual(
                    RiskCalculator.calculate_snowfall_risk(snowfall),
                    expected,
                )

    def test_wind_no_travel_rule_applies_to_every_load(self):
        for load in (10000, 30000, 40000, 80000):
            with self.subTest(load=load):
                self.assertEqual(
                    RiskCalculator.apply_truck_load_rules(55, load),
                    'No Travel',
                )

    def test_wind_45_to_54_rule_requires_load_above_30000(self):
        self.assertEqual(
            RiskCalculator.apply_truck_load_rules(45, 30000),
            'Severe',
        )
        self.assertEqual(
            RiskCalculator.apply_truck_load_rules(45, 30001),
            'No Travel',
        )
        self.assertEqual(
            RiskCalculator.apply_truck_load_rules(54, 80000),
            'No Travel',
        )

    def test_wind_35_to_44_rule_requires_load_above_40000(self):
        self.assertEqual(
            RiskCalculator.apply_truck_load_rules(35, 40000),
            'High',
        )
        self.assertEqual(
            RiskCalculator.apply_truck_load_rules(35, 40001),
            'Severe',
        )
        self.assertEqual(
            RiskCalculator.apply_truck_load_rules(44, 80000),
            'Severe',
        )

    def test_checkpoint_returns_individual_and_overall_risks(self):
        result = RiskCalculator.calculate(
            {
                'wind_speed_mph': 44,
                'precipitation_inches': 0.75,
                'snowfall_inches': 1.5,
            },
            45000,
        )

        self.assertEqual(result['wind_risk'], 'Severe')
        self.assertEqual(result['precipitation_risk'], 'Severe')
        self.assertEqual(result['snowfall_risk'], 'High')
        self.assertEqual(result['overall_risk'], 'Severe')

    def test_missing_or_invalid_values_return_unknown(self):
        for missing_value in (None, 'bad', float('nan'), float('inf'), -1):
            with self.subTest(missing_value=missing_value):
                result = RiskCalculator.calculate(
                    {
                        'wind_speed_mph': missing_value,
                        'precipitation_inches': missing_value,
                        'snowfall_inches': missing_value,
                    },
                    40000,
                )
                self.assertEqual(result['wind_risk'], 'Unknown')
                self.assertEqual(
                    result['precipitation_risk'],
                    'Unknown',
                )
                self.assertEqual(result['snowfall_risk'], 'Unknown')
                self.assertEqual(result['overall_risk'], 'Unknown')

    def test_known_risk_is_not_downgraded_by_unknown_value(self):
        result = RiskCalculator.calculate(
            {
                'wind_speed_mph': None,
                'precipitation_inches': 1.5,
                'snowfall_inches': None,
            },
            40000,
        )

        self.assertEqual(result['wind_risk'], 'Unknown')
        self.assertEqual(result['precipitation_risk'], 'No Travel')
        self.assertEqual(result['snowfall_risk'], 'Unknown')
        self.assertEqual(result['overall_risk'], 'No Travel')
