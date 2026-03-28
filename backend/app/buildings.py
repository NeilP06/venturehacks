"""
buildings.py — Query Overture Maps for residential building centroids.

Refactored from get_buildings.py into an importable module for the FastAPI pipeline.
"""

import logging
from typing import List, Dict, Tuple

import requests
import duckdb

logger = logging.getLogger(__name__)

OVERTURE_PARQUET_URL = (
    "s3://overturemaps-us-west-2/release/2026-03-18.0"
    "/theme=buildings/type=building/*.parquet"
)


def location_to_bbox(
    location: str, buffer_deg: float = 0.003
) -> Tuple[float, float, float, float]:
    """
    Geocode a location string to a bounding box via Nominatim.

    Args:
        location: Zip code, neighborhood, street, or city name.
        buffer_deg: Padding in degrees (~0.003 = 300 m).

    Returns:
        (min_lon, min_lat, max_lon, max_lat)
    """
    res = requests.get(
        "https://nominatim.openstreetmap.org/search",
        params={"q": location, "format": "json"},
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

    logger.info(
        "Bounding box for '%s': %s,%s -> %s,%s",
        location, min_lon, min_lat, max_lon, max_lat,
    )
    return min_lon, min_lat, max_lon, max_lat


def get_buildings(
    min_lon: float,
    min_lat: float,
    max_lon: float,
    max_lat: float,
    limit: int = 50,
) -> List[Dict]:
    """
    Query Overture Maps S3 parquet for residential buildings inside a bbox.

    Returns list of dicts with keys: id, lon, lat, subtype, area_sqm.
    """
    logger.info("Querying Overture Maps for buildings (limit %d)...", limit)

    conn = duckdb.connect()
    conn.execute("INSTALL spatial; LOAD spatial;")
    conn.execute("INSTALL httpfs; LOAD httpfs;")
    conn.execute("SET s3_region='us-west-2';")

    rows = conn.execute(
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
        WHERE bbox.xmin BETWEEN {min_lon} AND {max_lon}
          AND bbox.ymin BETWEEN {min_lat} AND {max_lat}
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

    conn.close()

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
