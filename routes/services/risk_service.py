import math
from numbers import Real


RISK_LEVELS = (
    'Unknown',
    'Low',
    'Moderate',
    'High',
    'Severe',
    'No Travel',
)


class RiskCalculator:
    @staticmethod
    def calculate(checkpoint_weather, truck_load_lbs):
        if not isinstance(checkpoint_weather, dict):
            checkpoint_weather = {}

        wind_risk = RiskCalculator.calculate_wind_risk(
            checkpoint_weather.get('wind_speed_mph')
        )
        precipitation_risk = RiskCalculator.calculate_precipitation_risk(
            checkpoint_weather.get('precipitation_inches')
        )
        snowfall_risk = RiskCalculator.calculate_snowfall_risk(
            checkpoint_weather.get('snowfall_inches')
        )

        wind_speed = checkpoint_weather.get('wind_speed_mph')
        if RiskCalculator._is_valid_number(wind_speed):
            wind_risk = RiskCalculator.apply_truck_load_rules(
                wind_speed,
                truck_load_lbs,
            )

        risks = (
            wind_risk,
            precipitation_risk,
            snowfall_risk,
        )
        known_risks = [
            risk for risk in risks
            if risk in RISK_LEVELS[1:]
        ]
        overall_risk = (
            max(known_risks, key=RISK_LEVELS.index)
            if known_risks
            else 'Unknown'
        )

        return {
            'wind_risk': wind_risk,
            'precipitation_risk': precipitation_risk,
            'snowfall_risk': snowfall_risk,
            'overall_risk': overall_risk,
        }

    @staticmethod
    def calculate_wind_risk(wind_mph):
        if not RiskCalculator._is_valid_number(wind_mph):
            return 'Unknown'
        if wind_mph < 0:
            return 'Unknown'
        if wind_mph >= 55:
            return 'No Travel'
        if wind_mph >= 45:
            return 'Severe'
        if wind_mph >= 35:
            return 'High'
        if wind_mph >= 25:
            return 'Moderate'
        return 'Low'

    @staticmethod
    def calculate_precipitation_risk(precipitation_inches):
        if not RiskCalculator._is_valid_number(precipitation_inches):
            return 'Unknown'
        if precipitation_inches < 0:
            return 'Unknown'
        if precipitation_inches > 1.00:
            return 'No Travel'
        if precipitation_inches >= 0.50:
            return 'Severe'
        if precipitation_inches >= 0.25:
            return 'High'
        if precipitation_inches >= 0.10:
            return 'Moderate'
        return 'Low'

    @staticmethod
    def calculate_snowfall_risk(snowfall_inches):
        if not RiskCalculator._is_valid_number(snowfall_inches):
            return 'Unknown'
        if snowfall_inches < 0:
            return 'Unknown'
        if snowfall_inches > 3.0:
            return 'No Travel'
        if snowfall_inches >= 2.0:
            return 'Severe'
        if snowfall_inches >= 1.0:
            return 'High'
        if snowfall_inches >= 0.5:
            return 'Moderate'
        return 'Low'

    @staticmethod
    def apply_truck_load_rules(wind_mph, truck_load_lbs):
        base_risk = RiskCalculator.calculate_wind_risk(wind_mph)

        if not RiskCalculator._is_valid_number(truck_load_lbs):
            return base_risk
        if truck_load_lbs < 0:
            return base_risk

        if wind_mph >= 55:
            return 'No Travel'
        if wind_mph >= 45 and truck_load_lbs > 30000:
            return 'No Travel'
        if wind_mph >= 35 and truck_load_lbs > 40000:
            return 'Severe'
        return base_risk

    @staticmethod
    def _is_valid_number(value):
        return (
            isinstance(value, Real)
            and not isinstance(value, bool)
            and math.isfinite(value)
        )
