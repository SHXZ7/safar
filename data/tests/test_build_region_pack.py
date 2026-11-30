import sys
from pathlib import Path
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from build_region_pack import (
    categorize_osm_element,
    should_keep_element,
    haversine_meters,
    deduplicate_places,
    process_overpass_elements,
)


def test_haversine_distance():
    # Cochin to Munnar approx 85 km = ~85,000 m
    # Test two points 200m apart
    lat1, lon1 = 10.0000, 76.0000
    lat2, lon2 = 10.0010, 76.0010
    dist = haversine_meters(lat1, lon1, lat2, lon2)
    assert 100 < dist < 250

    # Same point should be 0
    assert haversine_meters(lat1, lon1, lat1, lon1) == 0.0


def test_categorize_osm_element():
    assert categorize_osm_element({"waterway": "waterfall"}) == "waterfall"
    assert categorize_osm_element({"natural": "waterfall"}) == "waterfall"
    assert categorize_osm_element({"natural": "beach"}) == "beach"
    assert categorize_osm_element({"tourism": "viewpoint"}) == "viewpoint"
    assert categorize_osm_element({"leisure": "nature_reserve"}) == "wildlife"
    assert categorize_osm_element({"historic": "fort"}) == "heritage"
    assert categorize_osm_element({"tourism": "museum"}) == "museum"
    assert categorize_osm_element({"amenity": "place_of_worship"}) == "temple_or_worship"
    assert categorize_osm_element({"leisure": "park"}) == "park"
    assert categorize_osm_element({"natural": "water", "water": "lake"}) == "lake"
    assert categorize_osm_element({"tourism": "attraction"}) == "attraction"
    assert categorize_osm_element({"tourism": "theme_park"}) == "attraction"


def test_should_keep_element():
    # Dropped: missing name
    assert not should_keep_element({}, name=None)

    # Dropped: small local shrine without notable tags
    assert not should_keep_element({"amenity": "place_of_worship"}, name="Local Small Shrine")

    # Kept: shrine with wikidata or wikipedia or tourism
    assert should_keep_element(
        {"amenity": "place_of_worship", "wikidata": "Q12345"},
        name="Padmanabhaswamy Temple",
    )
    assert should_keep_element(
        {"amenity": "place_of_worship", "tourism": "attraction"},
        name="Famous Temple",
    )

    # Dropped: generic local park without notable tag
    assert not should_keep_element({"leisure": "park"}, name="Local Corner Park")

    # Kept: park with tourism or wikidata
    assert should_keep_element(
        {"leisure": "park", "wikidata": "Q54321"},
        name="Silent Valley National Park",
    )

    # Kept: waterfall or viewpoint or beach even without wikidata
    assert should_keep_element({"waterway": "waterfall"}, name="Athirappilly Falls")
    assert should_keep_element({"natural": "beach"}, name="Varkala Cliff Beach")


def test_deduplicate_places():
    places = [
        {
            "id": "osm_node_1",
            "name": "Athirappilly Waterfalls",
            "lat": 10.2851,
            "lon": 76.5698,
            "category": "waterfall",
        },
        {
            "id": "osm_node_2",
            # Duplicate: same name within 150m
            "name": "Athirappilly Waterfalls",
            "lat": 10.2860,
            "lon": 76.5705,
            "category": "waterfall",
        },
        {
            "id": "osm_node_3",
            # Distinct: far away (>300m)
            "name": "Vazhachal Waterfalls",
            "lat": 10.3010,
            "lon": 76.5920,
            "category": "waterfall",
        },
    ]

    deduped = deduplicate_places(places, radius_m=300)
    assert len(deduped) == 2
    assert deduped[0]["name"] == "Athirappilly Waterfalls"
    assert deduped[1]["name"] == "Vazhachal Waterfalls"


def test_empty_and_malformed_elements():
    pack = process_overpass_elements([], region="kerala")
    assert pack["places"] == []
    assert pack["schema_version"] == 1

    # Malformed elements with non-numeric coordinates
    malformed = [
        {"type": "node", "id": 999, "lat": "bad", "lon": None, "tags": {"name": "Broken Place"}}
    ]
    pack2 = process_overpass_elements(malformed, region="kerala")
    assert pack2["places"] == []


def test_deduplicate_distance_threshold():
    # 290m apart vs 320m apart
    p_base = {"id": "1", "name": "Varkala Cliff", "lat": 8.7330, "lon": 76.7160, "category": "viewpoint"}
    # Approx ~220m away:
    p_close = {"id": "2", "name": "Varkala Cliff", "lat": 8.7350, "lon": 76.7160, "category": "viewpoint"}
    # Approx ~2.2km away:
    p_far = {"id": "3", "name": "Varkala Cliff", "lat": 8.7530, "lon": 76.7160, "category": "viewpoint"}

    deduped = deduplicate_places([p_base, p_close, p_far], radius_m=300)
    assert len(deduped) == 2
    ids = [p["id"] for p in deduped]
    assert "1" in ids
    assert "3" in ids

    raw_elements = [
        {
            "type": "node",
            "id": 101,
            "lat": 10.2851,
            "lon": 76.5698,
            "tags": {
                "name": "Athirappilly Falls",
                "waterway": "waterfall",
                "wikidata": "Q2869032",
                "website": "https://athirappilly.kerala.gov.in",
                "opening_hours": "08:00-17:00",
            },
        },
        {
            # Should be skipped: no name
            "type": "node",
            "id": 102,
            "lat": 10.2,
            "lon": 76.5,
            "tags": {"waterway": "waterfall"},
        },
        {
            # Way with center lat/lon
            "type": "way",
            "id": 201,
            "center": {"lat": 9.3900, "lon": 76.3200},
            "tags": {
                "name": "Alappuzha Beach",
                "natural": "beach",
                "tourism": "attraction",
            },
        },
    ]

    pack = process_overpass_elements(raw_elements, region="kerala")

    assert pack["region"] == "kerala"
    assert pack["schema_version"] == 1
    assert "OpenStreetMap" in pack["attribution"]
    assert len(pack["places"]) == 2

    p1 = pack["places"][0]
    assert p1["id"] == "osm_node_101"
    assert p1["name"] == "Athirappilly Falls"
    assert p1["category"] == "waterfall"
    assert p1["lat"] == 10.2851
    assert p1["lon"] == 76.5698
    assert p1["osm"] == "https://www.openstreetmap.org/node/101"
    assert p1["wikidata"] == "Q2869032"
    assert p1["website"] == "https://athirappilly.kerala.gov.in"
    assert p1["opening_hours_osm"] == "08:00-17:00"
    assert p1["curated"] is False
    assert p1["visit_minutes"] is None
    assert p1["entry_cost_inr"] is None
    assert p1["best_season"] is None
    assert p1["price_tier"] is None
    assert p1["closed_days"] == []
    assert p1["tags"] == []
