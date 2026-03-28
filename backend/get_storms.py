#!/usr/bin/env python3
"""
get_storms.py — Get recent storm events within 100 miles of any location.

Usage:
    python3 get_storms.py "Carnegie Mellon University, Pittsburgh, PA"
    python3 get_storms.py "Houston, Texas"
    python3 get_storms.py "77494"
"""

import sys
import os
import json
import math
import requests
from datetime import datetime, timedelta


def location_to_coords(location: str):
    """Convert any location string to lat/lon coordinates."""
    res = requests.get(
        "https://nominatim.openstreetmap.org/search",
        params={"q": location, "format": "json"},
        headers={"User-Agent": "Chasr/1.0"}
    ).json()

    if not res:
        raise Exception(f"Location '{location}' not found")

    lat = float(res[0]["lat"])
    lon = float(res[0]["lon"])
    print(f"Center coordinates for '{location}': {lat}, {lon}")
    return lat, lon


def coords_to_bbox(lat: float, lon: float, radius_miles: float = 100):
    """
    Convert a center point and radius to a bounding box.
    1 degree latitude ≈ 69 miles
    1 degree longitude ≈ 69 miles * cos(latitude)
    """
    lat_delta = radius_miles / 69.0
    lon_delta = radius_miles / (69.0 * math.cos(math.radians(lat)))

    return {
        "min_lat": lat - lat_delta,
        "max_lat": lat + lat_delta,
        "min_lon": lon - lon_delta,
        "max_lon": lon + lon_delta,
    }


def haversine_distance(lat1, lon1, lat2, lon2):
    """Calculate distance in miles between two coordinates."""
    R = 3958.8
    lat1, lon1, lat2, lon2 = map(math.radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = math.sin(dlat/2)**2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon/2)**2
    return R * 2 * math.asin(math.sqrt(a))


def get_storm_events(bbox: dict, days_back: int = 30):
    """
    Fetch storm events from NOAA Storm Events API.
    Returns hail, tornado, thunderstorm wind, and flash flood events.
    """
    end_date = datetime.now()
    start_date = end_date - timedelta(days=days_back)

    print(f"Fetching storm events from last {days_back} days...")

    url = "https://www.ncei.noaa.gov/stormevents/csv"
    params = {
        "eventType": "(Z) ALL",
        "beginDate_mm": start_date.strftime("%m"),
        "beginDate_dd": start_date.strftime("%d"),
        "beginDate_yyyy": start_date.strftime("%Y"),
        "endDate_mm": end_date.strftime("%m"),
        "endDate_dd": end_date.strftime("%d"),
        "endDate_yyyy": end_date.strftime("%Y"),
        "county": "ALL",
        "state": "ALL",
        "type": "csv",
        "statetype": "C",
        "tab": "1",
    }

    try:
        res = requests.get(url, params=params, timeout=30)
        res.raise_for_status()
    except Exception as e:
        print(f"NOAA CSV endpoint failed: {e}")
        print("Falling back to Iowa State Mesonet...")
        return get_storm_events_mesonet(bbox, days_back)

    import csv
    import io

    reader = csv.DictReader(io.StringIO(res.text))
    events = []

    for row in reader:
        try:
            event_lat = float(row.get("BEGIN_LAT") or 0)
            event_lon = float(row.get("BEGIN_LON") or 0)

            if event_lat == 0 or event_lon == 0:
                continue

            if not (bbox["min_lat"] <= event_lat <= bbox["max_lat"] and
                    bbox["min_lon"] <= event_lon <= bbox["max_lon"]):
                continue

            event_type = row.get("EVENT_TYPE", "").strip()

            relevant_types = [
                "Hail", "Tornado", "Thunderstorm Wind",
                "Flash Flood", "High Wind", "Hurricane"
            ]
            if not any(t.lower() in event_type.lower() for t in relevant_types):
                continue

            hail_size = None
            if "Hail" in event_type:
                try:
                    hail_size = float(row.get("MAGNITUDE") or 0)
                except Exception:
                    hail_size = None

            events.append({
                "event_type": event_type,
                "date": row.get("BEGIN_DATE_TIME", ""),
                "lat": event_lat,
                "lon": event_lon,
                "state": row.get("STATE", ""),
                "county": row.get("CZ_NAME", ""),
                "hail_size_inches": hail_size,
                "narrative": row.get("EVENT_NARRATIVE", "")[:200],
                "high_value": hail_size is not None and hail_size >= 1.0,
            })

        except (ValueError, KeyError):
            continue

    return events


def get_storm_events_mesonet(bbox: dict, days_back: int = 30):
    """
    Fallback: fetch hail reports from Iowa State Mesonet LSR feed.
    More reliable for recent events.
    """
    print("Fetching from Iowa State Mesonet LSR feed...")

    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days_back)

    # Fetch all LSR types and filter client-side — the `type` param is unreliable
    url = "https://mesonet.agron.iastate.edu/geojson/lsr.php"
    params = {
        "sts": start_date.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "ets": end_date.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }

    try:
        res = requests.get(url, params=params, timeout=120).json()
    except Exception as e:
        print(f"Mesonet also failed: {e}")
        return []

    # Type codes relevant to roof damage
    relevant_types = {"H", "T", "W", "G", "F"}  # Hail, Tornado, High Wind, Wind Gust, Flash Flood
    type_labels = {
        "H": "Hail", "T": "Tornado", "W": "High Wind",
        "G": "Wind Gust", "F": "Flash Flood",
    }

    events = []
    for feature in res.get("features", []):
        props = feature.get("properties", {})
        geometry = feature.get("geometry") or {}
        coords = geometry.get("coordinates", [])

        if not coords or len(coords) < 2:
            continue

        event_lon, event_lat = coords[0], coords[1]
        event_type_code = props.get("type", "").upper()

        if event_type_code not in relevant_types:
            continue

        if not (bbox["min_lat"] <= event_lat <= bbox["max_lat"] and
                bbox["min_lon"] <= event_lon <= bbox["max_lon"]):
            continue

        # magf is the float version; magnitude is the string version
        try:
            mag = float(props.get("magf") or props.get("magnitude") or 0)
        except Exception:
            mag = 0

        is_hail = event_type_code == "H"
        hail_size = mag if is_hail else None

        events.append({
            "event_type": type_labels.get(event_type_code, props.get("typetext", event_type_code)),
            "date": props.get("valid", ""),
            "lat": event_lat,
            "lon": event_lon,
            "state": props.get("st", ""),
            "county": props.get("county", ""),
            "city": props.get("city", ""),
            "hail_size_inches": hail_size,
            "narrative": props.get("remark", "")[:200],
            "high_value": is_hail and mag >= 1.0,
        })

    return events


def reverse_geocode(lat: float, lon: float):
    """Convert lat/lon to a human readable address."""
    try:
        res = requests.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={"lat": lat, "lon": lon, "format": "json"},
            headers={"User-Agent": "Chasr/1.0"},
            timeout=10
        ).json()

        address = res.get("address", {})
        parts = []

        if address.get("road"):
            parts.append(address["road"])
        if address.get("city") or address.get("town") or address.get("village"):
            parts.append(address.get("city") or address.get("town") or address.get("village"))
        if address.get("state"):
            parts.append(address["state"])
        if address.get("postcode"):
            parts.append(address["postcode"])

        return ", ".join(parts) if parts else f"{lat}, {lon}"

    except Exception:
        return f"{lat}, {lon}"


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(
        description="Get storm events within a radius of any location."
    )
    parser.add_argument(
        "location",
        help="Any location: 'Carnegie Mellon University, Pittsburgh, PA', 'Houston, Texas', '77494'"
    )
    parser.add_argument(
        "--radius",
        type=float,
        default=100,
        help="Search radius in miles (default 100)"
    )
    parser.add_argument(
        "--days",
        type=int,
        default=30,
        help="How many days back to search (default 30)"
    )
    args = parser.parse_args()

    print(f"\nSearching for storms within {args.radius} miles of: {args.location}")
    print(f"Looking back {args.days} days\n")

    try:
        center_lat, center_lon = location_to_coords(args.location)

        bbox = coords_to_bbox(center_lat, center_lon, args.radius)
        print(f"Search bbox: {bbox}\n")

        events = get_storm_events(bbox, args.days)

        if not events:
            print("No storm events found in this area and time range.")
            sys.exit(0)

        print(f"\nFound {len(events)} storm events. Reverse geocoding addresses...\n")

        for event in events:
            event["distance_miles"] = round(
                haversine_distance(center_lat, center_lon, event["lat"], event["lon"]), 1
            )
            event["address"] = reverse_geocode(event["lat"], event["lon"])

        events.sort(key=lambda x: x["distance_miles"])

        for e in events:
            hail_info = f" | Hail: {e['hail_size_inches']}\"" if e["hail_size_inches"] else ""
            high_value = " *** HIGH VALUE ***" if e["high_value"] else ""
            print(f"{e['event_type']}{hail_info} | {e['date']}")
            print(f"  Address: {e['address']}")
            print(f"  Distance: {e['distance_miles']} miles from {args.location}")
            print(f"  Coordinates: {e['lat']}, {e['lon']}{high_value}")
            if e["narrative"]:
                print(f"  Notes: {e['narrative']}")
            print()

        os.makedirs("data", exist_ok=True)
        filename = args.location.replace(" ", "_").replace(",", "").lower()
        output_path = f"data/storms_{filename}.json"
        with open(output_path, "w") as f:
            json.dump(events, f, indent=2)
        print(f"Saved to {output_path}")

    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"Error: {e}")
        sys.exit(1)
