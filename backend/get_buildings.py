#!/usr/bin/env python3
"""
get_buildings.py — Get residential building centroids for any location.

Usage:
    python3 get_buildings.py "Oakland, Pittsburgh" --limit 100
    python3 get_buildings.py "Katy, Texas" --limit 100
    python3 get_buildings.py "77494" --limit 100
"""

import sys
import os
import json
import requests
import duckdb


def location_to_bbox(location: str, buffer_deg: float = 0.003):
    """
    Convert any location string to a bounding box.
    buffer_deg adds padding around the result — critical for street searches
    where the bbox would otherwise be too narrow to catch buildings.
    0.003 degrees ≈ 300 meters, good for a single street.
    Increase to 0.005 for wider streets or neighborhoods.
    """
    res = requests.get(
        "https://nominatim.openstreetmap.org/search",
        params={
            "q": location,
            "format": "json"
        },
        headers={"User-Agent": "Chasr/1.0"}
    ).json()

    if not res:
        raise Exception(f"Location '{location}' not found")

    bbox = res[0]["boundingbox"]
    min_lat = float(bbox[0]) - buffer_deg
    max_lat = float(bbox[1]) + buffer_deg
    min_lon = float(bbox[2]) - buffer_deg
    max_lon = float(bbox[3]) + buffer_deg

    print(f"Bounding box for '{location}': {min_lon},{min_lat} → {max_lon},{max_lat}")
    return min_lon, min_lat, max_lon, max_lat


def get_buildings(min_lon, min_lat, max_lon, max_lat, limit=50):
    print("Connecting to Overture Maps dataset on S3...")

    conn = duckdb.connect()
    conn.execute("INSTALL spatial; LOAD spatial;")
    conn.execute("INSTALL httpfs; LOAD httpfs;")
    conn.execute("SET s3_region='us-west-2';")

    print("Running query...")

    result = conn.execute(f"""
        SELECT
            id,
            ST_X(ST_Centroid(geometry)) AS lon,
            ST_Y(ST_Centroid(geometry)) AS lat,
            subtype,
            ROUND(ST_Area(geometry) * 111320 * 111320, 1) AS area_sqm
        FROM read_parquet(
            's3://overturemaps-us-west-2/release/2026-03-18.0/theme=buildings/type=building/*.parquet',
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
    """).fetchall()

    buildings = [
        {
            "id": r[0],
            "lon": r[1],
            "lat": r[2],
            "subtype": r[3],
            "area_sqm": r[4]
        }
        for r in result
        if r[1] is not None and r[2] is not None
    ]

    return buildings


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(
        description="Fetch residential building centroids for any location."
    )
    parser.add_argument(
        "location",
        help="Zip code, neighborhood, or city. Examples: '77494', 'Oakland, Pittsburgh', 'Katy, Texas'"
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=50,
        help="Max buildings to return (default 50)"
    )
    parser.add_argument(
        "--buffer",
        type=float,
        default=0.003,
        help="Buffer in degrees around the location (default 0.003 ≈ 300m). Increase for wider areas."
    )
    args = parser.parse_args()

    print(f"Getting residential buildings for: {args.location}")

    try:
        min_lon, min_lat, max_lon, max_lat = location_to_bbox(args.location, buffer_deg=args.buffer)
        buildings = get_buildings(min_lon, min_lat, max_lon, max_lat, args.limit)

        print(f"\nFound {len(buildings)} residential buildings\n")
        print(json.dumps(buildings, indent=2))

        os.makedirs("data", exist_ok=True)
        filename = args.location.replace(" ", "_").replace(",", "").lower()
        output_path = f"data/buildings_{filename}.json"
        with open(output_path, "w") as f:
            json.dump(buildings, f, indent=2)
        print(f"\nSaved to {output_path}")

    except Exception as e:
        print(f"Error: {e}")
        sys.exit(1)
