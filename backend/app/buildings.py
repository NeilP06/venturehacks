"""
buildings.py — Query Overture Maps for residential building centroids.

Persistent DuckDB connection (extensions loaded once) + result caching
so repeated queries for the same location are instant.
"""

import logging
import hashlib
import json
from typing import List, Dict, Tuple

import requests
import duckdb

logger = logging.getLogger(__name__)

OVERTURE_PARQUET_URL = (
    "s3://overturemaps-us-west-2/release/2026-03-18.0"
    "/theme=buildings/type=building/*.parquet"
)

# ── Persistent DuckDB connection ────────────────────────────────────
# Extensions are installed/loaded once at import time, not per query.
_conn = duckdb.connect()
_conn.execute("INSTALL spatial; LOAD spatial;")
_conn.execute("INSTALL httpfs; LOAD httpfs;")
_conn.execute("SET s3_region='us-west-2';")
logger.info("DuckDB connection initialized with spatial + httpfs extensions")

# ── Caches ──────────────────────────────────────────────────────────
_bbox_cache: Dict[str, Tuple[float, float, float, float]] = {}   # location -> bbox
_building_cache: Dict[str, List[Dict]] = {}                       # cache_key -> buildings


def _building_cache_key(min_lon, min_lat, max_lon, max_lat, limit) -> str:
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
        "Bounding box for '%s': %s,%s -> %s,%s",
        location, min_lon, min_lat, max_lon, max_lat,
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
    Query Overture Maps S3 parquet for residential buildings inside a bbox.
    Results are cached so the same bbox+limit returns instantly on repeat calls.
    """
    key = _building_cache_key(min_lon, min_lat, max_lon, max_lat, limit)
    if key in _building_cache:
        cached = _building_cache[key]
        logger.info("Building cache hit (%d buildings)", len(cached))
        return cached

    logger.info("Querying Overture Maps for buildings (limit %d)...", limit)

    rows = _conn.execute(
        f"""
        SELECT
            id,
            ST_X(ST_Centroid(geometry)) AS lon,
            ST_Y(ST_Centroid(geometry)) AS lat,
            subtype,
            ROUND(ST_Area(geometry) * 111320 * 111320, 1) AS area_sqm
        FROM read_parquet(
            '{OVERTURE_PARQUET_URL}',
            filename=true,
            hive_partitioning=1
        )
        WHERE bbox.xmin > {min_lon} AND bbox.xmax < {max_lon}
          AND bbox.ymin > {min_lat} AND bbox.ymax < {max_lat}
          AND subtype NOT IN (
              'commercial', 'industrial', 'retail', 'office',
              'warehouse', 'garage', 'shed', 'barn', 'greenhouse',
              'stadium', 'hospital', 'school', 'university',
              'government', 'religious', 'military', 'transportation',
              'service', 'storage', 'parking'
          )
          AND ST_Area(geometry) * 111320 * 111320 BETWEEN 40 AND 1000
        LIMIT {limit}
        """
    ).fetchall()

    buildings = [
        {
            "id": r[0],
            "lon": r[1],
            "lat": r[2],
            "subtype": r[3],
            "area_sqm": r[4],
        }
        for r in rows
        if r[1] is not None and r[2] is not None
    ]

    _building_cache[key] = buildings
    logger.info("Found %d residential buildings (cached)", len(buildings))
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
