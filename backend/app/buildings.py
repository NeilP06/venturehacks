"""
buildings.py — Find residential building centroids via Overpass API (OpenStreetMap).

Overpass has proper spatial indexing so queries return in 1-2 seconds
instead of 15-20s from scanning remote S3 parquet files.
Results are cached in memory.
"""

import logging
import hashlib
from typing import List, Dict, Tuple

import requests

logger = logging.getLogger(__name__)

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

EXCLUDED_BUILDING_TYPES = {
    "commercial", "industrial", "retail", "office",
    "warehouse", "garage", "garages", "shed", "barn", "greenhouse",
    "stadium", "hospital", "school", "university", "college",
    "church", "government", "military", "transportation",
    "service", "storage", "parking", "roof", "ruins",
    "construction", "bridge", "bunker", "train_station",
    "grandstand", "hangar", "hut", "kiosk", "toilets", "pavilion",
}

# ── Caches ──────────────────────────────────────────────────────────
_bbox_cache: Dict[str, Tuple[float, float, float, float]] = {}
_building_cache: Dict[str, List[Dict]] = {}


def _cache_key(min_lon, min_lat, max_lon, max_lat, limit) -> str:
    raw = f"{min_lon:.6f},{min_lat:.6f},{max_lon:.6f},{max_lat:.6f},{limit}"
    return hashlib.md5(raw.encode()).hexdigest()


def location_to_bbox(
    location: str, buffer_deg: float = 0.003
) -> Tuple[float, float, float, float]:
    """
    Geocode a location string to a bounding box via Nominatim (US only).
    Results are cached in memory.
    """
    cache_key = f"{location.strip().lower()}|{buffer_deg}"
    if cache_key in _bbox_cache:
        logger.info("Bbox cache hit for '%s'", location)
        return _bbox_cache[cache_key]

    logger.info("Geocoding '%s' via Nominatim...", location)
    res = requests.get(
        "https://nominatim.openstreetmap.org/search",
        params={"q": location, "format": "json", "countrycodes": "us"},
        headers={"User-Agent": "Chasr/1.0"},
        timeout=10,
    ).json()

    if not res:
        raise ValueError(f"Location '{location}' not found via Nominatim")

    bbox = res[0]["boundingbox"]  # [min_lat, max_lat, min_lon, max_lon]
    min_lat = float(bbox[0]) - buffer_deg
    max_lat = float(bbox[1]) + buffer_deg
    min_lon = float(bbox[2]) - buffer_deg
    max_lon = float(bbox[3]) + buffer_deg

    result = (min_lon, min_lat, max_lon, max_lat)
    _bbox_cache[cache_key] = result

    logger.info(
        "Bounding box for '%s': lon [%.4f, %.4f] lat [%.4f, %.4f]",
        location, min_lon, max_lon, min_lat, max_lat,
    )
    return result


def get_buildings(
    min_lon: float,
    min_lat: float,
    max_lon: float,
    max_lat: float,
    limit: int = 3,
) -> List[Dict]:
    """
    Query Overpass API for residential buildings inside a bbox.
    Returns in ~1-2 seconds. Results are cached.
    """
    key = _cache_key(min_lon, min_lat, max_lon, max_lat, limit)
    if key in _building_cache:
        cached = _building_cache[key]
        logger.info("Building cache hit (%d buildings)", len(cached))
        return cached

    logger.info("Querying Overpass API for buildings (limit %d)...", limit)

    # If the bbox is too large, clamp to ~0.02° (~2 km) around the center
    # so we don't overwhelm the Overpass server
    MAX_SPAN = 0.02
    center_lon = (min_lon + max_lon) / 2
    center_lat = (min_lat + max_lat) / 2
    if (max_lon - min_lon) > MAX_SPAN or (max_lat - min_lat) > MAX_SPAN:
        half = MAX_SPAN / 2
        min_lon = center_lon - half
        max_lon = center_lon + half
        min_lat = center_lat - half
        max_lat = center_lat + half
        logger.info("  Bbox clamped to ~2km around center (%.4f, %.4f)", center_lat, center_lon)

    # Overpass bbox format: south, west, north, east
    bbox_str = f"{min_lat},{min_lon},{max_lat},{max_lon}"

    # Only ask for residential-ish buildings in the query itself to reduce payload
    query = f"""
[out:json][timeout:10];
(
  way["building"~"^(yes|residential|house|detached|semidetached_house|apartments|terrace)$"]({bbox_str});
);
out center qt {max(limit * 3, 15)};
"""

    # Try each endpoint until one works
    elements = None
    for endpoint in OVERPASS_ENDPOINTS:
        try:
            logger.info("  Trying %s ...", endpoint.split("//")[1].split("/")[0])
            resp = requests.post(
                endpoint,
                data={"data": query},
                headers={"User-Agent": "Chasr/1.0"},
                timeout=15,
            )
            resp.raise_for_status()
            elements = resp.json().get("elements", [])
            break
        except Exception as e:
            logger.warning("  Overpass endpoint failed: %s", e)

    if elements is None:
        raise RuntimeError("All Overpass API endpoints failed")

    logger.info("Overpass returned %d raw buildings, filtering...", len(elements))

    buildings = []
    for el in elements:
        center = el.get("center")
        if not center:
            continue

        tags = el.get("tags", {})
        btype = tags.get("building", "yes")

        # Skip non-residential
        if btype in EXCLUDED_BUILDING_TYPES:
            continue

        buildings.append({
            "id": f"osm-{el['id']}",
            "lon": center["lon"],
            "lat": center["lat"],
            "subtype": btype if btype != "yes" else "residential",
            "area_sqm": None,
        })

        if len(buildings) >= limit:
            break

    _building_cache[key] = buildings
    logger.info("Found %d residential buildings", len(buildings))
    return buildings


def compute_bounds(buildings: List[Dict]) -> Dict:
    """Return the bounding rectangle that contains every building centroid."""
    if not buildings:
        return {"min_lat": None, "max_lat": None, "min_lon": None, "max_lon": None}

    lats = [b["lat"] for b in buildings]
    lons = [b["lon"] for b in buildings]
    return {
        "min_lat": min(lats),
        "max_lat": max(lats),
        "min_lon": min(lons),
        "max_lon": max(lons),
    }
