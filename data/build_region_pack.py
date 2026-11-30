#!/usr/bin/env python3
"""
Safar Region Pack Builder for OpenStreetMap / Overpass API.
Extracts curated tourist places in Kerala (or given state) and generates a standardized region pack JSON.
"""

import argparse
import json
import math
import os
import sys
import time
from typing import Any, Dict, List, Optional, Tuple
import requests

import utils.transport
import utils.session
OVERPASS_MIRRORS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate the great-circle distance between two points on the Earth in meters."""
    r = 6371000.0  # Earth radius in meters
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return r * c


def categorize_osm_element(tags: Dict[str, str]) -> str:
    """
    Map an OSM element to exactly one of the 10 defined categories:
    waterfall, beach, viewpoint, wildlife, heritage, museum, temple_or_worship, park, lake, attraction
    """
    natural = tags.get("natural", "").lower()
    waterway = tags.get("waterway", "").lower()
    tourism = tags.get("tourism", "").lower()
    historic = tags.get("historic", "").lower()
    leisure = tags.get("leisure", "").lower()
    amenity = tags.get("amenity", "").lower()
    water = tags.get("water", "").lower()
    boundary = tags.get("boundary", "").lower()

    # 1. Waterfall
    if waterway == "waterfall" or natural == "waterfall":
        return "waterfall"

    # 2. Beach
    if natural in ("beach", "sand") or leisure == "beach_resort":
        return "beach"

    # 3. Viewpoint
    if tourism == "viewpoint" or natural == "peak":
        return "viewpoint"

    # 4. Wildlife / Protected Areas
    if (
        leisure == "nature_reserve"
        or boundary in ("national_park", "protected_area")
        or tourism in ("zoo", "aquarium")
        or tags.get("protection_title", "").lower() in ("wildlife sanctuary", "national park")
    ):
        return "wildlife"

    # 5. Museum
    if tourism == "museum" or historic == "museum":
        return "museum"

    # 6. Heritage / Forts / Ruins
    if historic in (
        "fort",
        "castle",
        "ruins",
        "archaeological_site",
        "monument",
        "memorial",
        "manor",
        "palace",
        "heritage",
    ):
        return "heritage"

    # 7. Temple or Place of Worship
    if (
        amenity == "place_of_worship"
        or historic == "temple"
        or tags.get("religion", "") != ""
    ):
        return "temple_or_worship"

    # 8. Lake / Water body
    if natural in ("water", "bay") or water in ("lake", "reservoir", "lagoon", "river"):
        return "lake"

    # 9. Park / Botanical garden
    if leisure in ("park", "garden"):
        return "park"

    # 10. Tourist Attraction / Theme Park fallback
    if tourism in ("attraction", "theme_park", "artwork") or historic != "":
        return "attraction"

    return "attraction"


def should_keep_element(tags: Dict[str, str], name: Optional[str]) -> bool:
    """
    Verify if the element should be included:
    - Must have a valid name
    - Skips small local shrines and local parks unless they have a wikidata, wikipedia, or tourism tag
    """
    if not name or not name.strip():
        return False

    amenity = tags.get("amenity", "").lower()
    leisure = tags.get("leisure", "").lower()
    has_notable_badge = bool(
        tags.get("wikidata") or tags.get("wikipedia") or tags.get("tourism")
    )

    # Filter out unnotable neighborhood shrines
    if amenity == "place_of_worship" and not has_notable_badge:
        return False

    # Filter out unnotable neighborhood grass patches / generic parks
    if leisure in ("park", "pitch", "playground") and not has_notable_badge:
        return False

    return True


def deduplicate_places(places: List[Dict[str, Any]], radius_m: float = 300.0) -> List[Dict[str, Any]]:
    """
    Removes duplicates:
    - Same OSM ID
    - Same normalised name within radius_m meters (default 300m)
    """
    seen_ids = set()
    deduped: List[Dict[str, Any]] = []

    for place in places:
        pid = place.get("id")
        if pid in seen_ids:
            continue

        p_name = place["name"].strip().lower()
        p_lat = place["lat"]
        p_lon = place["lon"]

        # Check proximity to already added place with same name
        is_duplicate = False
        for existing in deduped:
            if existing["name"].strip().lower() == p_name:
                dist = haversine_meters(p_lat, p_lon, existing["lat"], existing["lon"])
                if dist <= radius_m:
                    is_duplicate = True
                    break

        if not is_duplicate:
            seen_ids.add(pid)
            deduped.append(place)

    return deduped


def build_overpass_query(state_name: str) -> str:
    """
    Constructs an Overpass QL query to fetch tourist POIs within the given Indian state.
    """
    if state_name.lower() == "kerala":
        area_selector = 'area["ISO3166-2"="IN-KL"]->.searchArea;'
    else:
        area_selector = f'area["name"="{state_name}"]["boundary"="administrative"]->.searchArea;'

    return f"""
    [out:json][timeout:120];
    {area_selector}
    (
      node["tourism"~"attraction|viewpoint|museum|theme_park|zoo"](area.searchArea);
      way["tourism"~"attraction|viewpoint|museum|theme_park|zoo"](area.searchArea);

      node["waterway"="waterfall"](area.searchArea);
      node["natural"~"waterfall|beach|peak"](area.searchArea);
      way["natural"~"waterfall|beach"](area.searchArea);

      node["historic"~"fort|castle|ruins|archaeological_site|monument|palace"](area.searchArea);
      way["historic"~"fort|castle|ruins|archaeological_site|monument|palace"](area.searchArea);

      node["leisure"~"nature_reserve|park|garden"](area.searchArea);
      way["leisure"~"nature_reserve|park|garden"](area.searchArea);

      node["amenity"="place_of_worship"]["wikidata"](area.searchArea);
      way["amenity"="place_of_worship"]["wikidata"](area.searchArea);
      node["amenity"="place_of_worship"]["tourism"](area.searchArea);
      way["amenity"="place_of_worship"]["tourism"](area.searchArea);
    );
    out center tags;
    """


def fetch_overpass_data(state_name: str, max_retries: int = 3, timeout_sec: int = 60) -> List[Dict[str, Any]]:
    """
    Executes Overpass API query across mirrors with retry and exponential backoff.
    """
    query = build_overpass_query(state_name)

    for attempt in range(max_retries):
        for mirror in OVERPASS_MIRRORS:
            try:
                print(f"[Overpass] Attempt {attempt + 1}: Querying {mirror} for '{state_name}'...", flush=True)
                resp = requests.post(
                    mirror,
                    data={"data": query},
                    headers={"User-Agent": "SafarTravelAgent/1.0 (Kerala Region Pack Builder)"},
                    timeout=timeout_sec,
                )
                if resp.status_code == 200:
                    data = resp.json()
                    elements = data.get("elements", [])
                    print(f"[Overpass] Received {len(elements)} raw elements from {mirror}.", flush=True)
                    return elements
                else:
                    print(f"[Overpass] {mirror} returned status code {resp.status_code}", flush=True)
            except Exception as ex:
                print(f"[Overpass] Connection error on {mirror}: {ex}", flush=True)

        time.sleep(2 ** attempt * 2)

    raise RuntimeError(f"Failed to fetch data from any Overpass mirror after {max_retries} attempts.")


def process_overpass_elements(
    elements: List[Dict[str, Any]],
    region: str = "kerala",
    max_count: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Filters, categorizes, extracts coordinates and deduplicates raw Overpass elements.
    """
    raw_places: List[Dict[str, Any]] = []

    for el in elements:
        tags = el.get("tags", {})
        name = tags.get("name") or tags.get("name:en")
        if not should_keep_element(tags, name):
            continue

        # Extract coordinates (node lat/lon or way/relation center)
        lat: Optional[float] = None
        lon: Optional[float] = None

        try:
            if "lat" in el and "lon" in el and el["lat"] is not None and el["lon"] is not None:
                lat = float(el["lat"])
                lon = float(el["lon"])
            elif (
                "center" in el
                and isinstance(el["center"], dict)
                and "lat" in el["center"]
                and "lon" in el["center"]
                and el["center"]["lat"] is not None
                and el["center"]["lon"] is not None
            ):
                lat = float(el["center"]["lat"])
                lon = float(el["center"]["lon"])
        except (ValueError, TypeError):
            continue

        if lat is None or lon is None:
            continue

        el_type = el.get("type", "node")
        el_id = el.get("id")
        unique_id = f"osm_{el_type}_{el_id}"
        osm_url = f"https://www.openstreetmap.org/{el_type}/{el_id}"

        category = categorize_osm_element(tags)

        place_record: Dict[str, Any] = {
            "id": unique_id,
            "name": name.strip(),
            "region": region,
            "category": category,
            "lat": round(lat, 6),
            "lon": round(lon, 6),
            "osm": osm_url,
            "wikidata": tags.get("wikidata") or None,
            "website": tags.get("website") or tags.get("contact:website") or None,
            "opening_hours_osm": tags.get("opening_hours") or None,
            # Placeholders for human curation
            "area_hint": None,
            "visit_minutes": None,
            "entry_cost_inr": None,
            "best_season": None,
            "closed_days": [],
            "price_tier": None,
            "tags": [],
            "notes": None,
            "curated": False,
        }
        raw_places.append(place_record)

    # 300m Spatial and ID Deduplication
    places = deduplicate_places(raw_places, radius_m=300.0)

    if max_count and max_count > 0:
        places = places[:max_count]

    return {
        "region": region,
        "schema_version": 1,
        "attribution": "Data (c) OpenStreetMap contributors, ODbL",
        "places": places,
    }


def main():
    parser = argparse.ArgumentParser(description="Build a Kerala/State region pack from OpenStreetMap Overpass API.")
    parser.add_argument("--state", type=str, default="Kerala", help="State name in OSM (default: Kerala)")
    parser.add_argument("--region", type=str, default="kerala", help="Region identifier (default: kerala)")
    parser.add_argument("--out", type=str, default="data/kerala_places.json", help="Output JSON file path")
    parser.add_argument("--max", type=int, default=None, help="Maximum number of places to keep")

    args = parser.parse_args()

    print(f"=== Safar Region Pack Builder: {args.state} ({args.region}) ===")
    raw_elements = fetch_overpass_data(args.state)

    pack = process_overpass_elements(raw_elements, region=args.region, max_count=args.max)
    print(f"Processed {len(pack['places'])} curated places.")

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(pack, f, indent=2, ensure_ascii=False)

    print(f"Region pack successfully written to: {args.out}")


if __name__ == "__main__":
    main()
