import math


def distance_metres(
    latitude: float,
    longitude: float,
    workplace_latitude: float,
    workplace_longitude: float,
) -> float:
    earth_radius_m = 6_371_000
    lat1 = math.radians(latitude)
    lat2 = math.radians(workplace_latitude)
    delta_lat = lat2 - lat1
    delta_lng = math.radians(workplace_longitude - longitude)
    haversine = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin(delta_lng / 2) ** 2
    )
    haversine = min(1.0, max(0.0, haversine))
    return round(
        earth_radius_m * 2 * math.atan2(math.sqrt(haversine), math.sqrt(1 - haversine)),
        1,
    )
