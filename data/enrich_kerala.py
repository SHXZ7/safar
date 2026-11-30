#!/usr/bin/env python3
"""
Clean and enrich data/kerala_places.json.

What it does
  1. Keeps ALL places. Entries not in KEEP below (junk, duplicates, obscure)
     are left as they were, flagged "Needs review" in notes, and stay
     curated=false so the agent will not recommend them.
  2. For the KEEP entries: fixes names and categories, fills area_hint,
     visit_minutes, best_season, price_tier and tags.
  3. Fills entry_cost_inr ONLY where it is known (free public spots, or a fee
     found in several sources). Everything else stays null.
  4. Sets curated=true only if every field the agent needs is filled.

IMPORTANT: visit_minutes, best_season and price_tier are ESTIMATES. Entry fees
change; re-check them before relying on them. Places with a null fee are
listed at the end so you can fix them in batches.

Usage:
    python data/enrich_kerala.py \
        --in data/kerala_places.json --out data/kerala_places.enriched.json
"""
import argparse
import json
import sys

ESTIMATE_NOTE = "Visit time, season and tier are estimates; verify."
FEE_NOTE = " Entry fee not verified."


def K(name, category, area, visit, season, tier, tags, fee=None, closed=None, note=""):
    return {
        "name": name, "category": category, "area_hint": area,
        "visit_minutes": visit, "best_season": season, "price_tier": tier,
        "tags": tags, "entry_cost_inr": fee, "closed_days": closed or [],
        "note": note,
    }


OSM = "osm_node_"
KEEP = {
    # Kozhikode
    OSM + "289607576": K("Mittayi Theruvu (S M Street)", "attraction", "Kozhikode", 60, ["year-round"], "budget", ["food", "street", "city"], fee=0),
    OSM + "289607903": K("Sarovaram Boating", "attraction", "Kozhikode", 90, ["oct-mar"], "budget", ["boating", "family"]),
    # Thiruvananthapuram / Kovalam
    OSM + "312999730": K("Samudra Beach", "beach", "Kovalam", 90, ["oct-mar"], "budget", ["beach", "sunset"], fee=0),
    # Thekkady
    OSM + "335686794": K("Periyar Wildlife Sanctuary (Entrance)", "wildlife", "Thekkady", 240, ["oct-mar"], "mid", ["wildlife", "boating", "nature"]),
    OSM + "460435829": K("Spice Garden, Thekkady", "attraction", "Thekkady", 90, ["year-round"], "mid", ["spices", "plantation"]),
    # Munnar / Idukki
    OSM + "354073879": K("Periya Canal Waterfall", "waterfall", "Munnar", 30, ["jun-nov"], "budget", ["waterfall", "roadside"]),
    OSM + "353422005": K("Anayirankal Dam Viewpoint", "viewpoint", "Munnar", 45, ["sep-mar"], "budget", ["dam", "views", "tea"]),
    OSM + "649248791": K("Meesapulimala", "viewpoint", "Munnar", 360, ["oct-mar"], "mid", ["trek", "views"], note=" Trek; check permit/booking rules."),
    OSM + "560839880": K("Cheeyappara Waterfalls", "waterfall", "Idukki (Kochi-Munnar road)", 30, ["jun-oct"], "budget", ["waterfall", "roadside"]),
    # Thrissur / Athirappilly
    OSM + "2013145760": K("Athirappilly Falls", "waterfall", "Athirappilly", 120, ["sep-jan"], "budget", ["waterfall", "family", "photography"], fee=50,
                            note=" Fee Rs 50 for Indian adults per several 2026 sources (children 10, foreigners 200); one ticket also covers Vazhachal. Verify."),
    OSM + "582568263": K("Vazhachal Falls", "waterfall", "Athirappilly", 60, ["sep-jan"], "budget", ["waterfall", "forest"], fee=0,
                          note=" Covered by the Athirappilly ticket (same day)."),
    OSM + "2013145764": K("Charpa Waterfall", "waterfall", "Athirappilly", 30, ["jun-sep"], "budget", ["waterfall", "roadside"], fee=0,
                           note=" No ticket needed per travel sources; verify."),
    OSM + "1124400517": K("Nattika Beach", "beach", "Thrissur", 90, ["oct-mar"], "budget", ["beach", "sunset"], fee=0),
    OSM + "1734227401": K("Punnathur Kotta Elephant Sanctuary", "attraction", "Guruvayur", 60, ["year-round"], "budget", ["elephants", "heritage"]),
    OSM + "1677868770": K("Vallathol Museum", "museum", "Cheruthuruthy", 60, ["year-round"], "budget", ["museum", "art"]),
    OSM + "2013991044": K("Cranganore Fort", "heritage", "Kodungallur", 45, ["oct-mar"], "budget", ["fort", "history"]),
    # Kochi
    OSM + "600348684": K("Indo-Portuguese Museum", "museum", "Fort Kochi", 60, ["oct-mar"], "budget", ["museum", "history"], closed=["monday"],
                          note=" Closed Monday per OpenStreetMap hours (Tu-Su 09:00-18:00 with a break)."),
    OSM + "600348698": K("Fort Immanuel", "heritage", "Fort Kochi", 30, ["oct-mar"], "budget", ["fort", "history", "waterfront"]),
    OSM + "600348749": K("Vasco da Gama Square", "attraction", "Fort Kochi", 45, ["oct-mar"], "budget", ["promenade", "street food"], fee=0),
    OSM + "1474339860": K("Kerala Museum", "museum", "Kochi", 90, ["year-round"], "budget", ["museum", "art"]),
    OSM + "2996408685": K("Areekkal Waterfalls", "waterfall", "Ernakulam (Piravom)", 60, ["jun-oct"], "budget", ["waterfall"]),
    # Kottayam / Alappuzha
    OSM + "1668600636": K("Kumarakom Bird Sanctuary", "wildlife", "Kumarakom", 120, ["nov-feb"], "mid", ["birds", "backwaters"]),
    OSM + "648149870": K("Drift Wood Museum", "museum", "Kumarakom", 45, ["year-round"], "budget", ["museum", "art"]),
    OSM + "1470573322": K("Nehru Trophy Boat Race Finishing Point", "attraction", "Alappuzha", 60, ["aug"], "budget", ["boat race", "backwaters"],
                           note=" Race is usually in August; check the date."),
    # Palakkad / Nelliyampathy
    OSM + "1093529350": K("Sithargundu Viewpoint", "viewpoint", "Nelliyampathy", 60, ["sep-feb"], "budget", ["views", "hills"]),
    OSM + "3010474549": K("Pothundy Dam Viewpoint", "attraction", "Nelliyampathy", 60, ["jun-feb"], "budget", ["dam", "views"]),
    OSM + "1142484949": K("Karappara Falls", "waterfall", "Thrissur-Palakkad border", 90, ["jun-nov"], "budget", ["waterfall"]),
    # Wayanad / Kannur / Kozhikode hills
    OSM + "604968570": K("Edakkal Caves", "heritage", "Wayanad", 150, ["oct-mar"], "budget", ["caves", "trek", "history"]),
    OSM + "1028617514": K("Banasura Sagar Dam", "attraction", "Wayanad", 90, ["oct-mar"], "budget", ["dam", "boating"]),
    OSM + "2641052916": K("Karalad Lake", "attraction", "Wayanad", 90, ["oct-mar"], "budget", ["lake", "boating"]),
    OSM + "3029306446": K("Lakkidi Viewpoint", "viewpoint", "Wayanad", 30, ["jun-feb"], "budget", ["views", "ghat road"]),
    OSM + "582059330": K("Vellarimala", "viewpoint", "Wayanad", 300, ["oct-mar"], "mid", ["trek", "views"]),
    OSM + "585132473": K("Vismaya Water and Amusement Park", "attraction", "Kannur", 300, ["year-round"], "mid", ["theme park", "family"]),
    OSM + "2586403629": K("Arakkal Museum", "museum", "Kannur", 60, ["year-round"], "budget", ["museum", "history"]),
    OSM + "1668662467": K("Overbury's Folly", "heritage", "Thalassery", 45, ["oct-mar"], "budget", ["history", "views"]),
    # Kollam
    OSM + "980053782": K("Kumbavurutty Falls", "waterfall", "Achankovil, Kollam", 90, ["jun-nov"], "budget", ["waterfall", "forest"]),
    OSM + "2587538327": K("Thenmala Ecotourism - Adventure Zone", "attraction", "Thenmala, Kollam", 240, ["oct-mar"], "mid", ["ecotourism", "adventure"]),
}

# Known duplicates of a KEEP entry (used only for the review note).
DUPLICATES = {
    OSM + "649308163": "duplicate of Periyar entrance",
    OSM + "1736716312": "duplicate of Athirappilly Falls",
    OSM + "1093529347": "duplicate of Sithargundu Viewpoint",
}

REQUIRED = ("visit_minutes", "entry_cost_inr", "best_season", "price_tier")


def enrich(pack: dict) -> tuple[dict, list[str], list[str]]:
    kept, dropped, missing = [], [], []
    seen = set()
    for p in pack["places"]:
        pid = p["id"]
        k = KEEP.get(pid)
        if k is None:
            reason = DUPLICATES.get(pid, "generic, unclear or obscure; check before enriching")
            p = dict(p)
            p["notes"] = f"Needs review: {reason}."
            p["curated"] = False
            kept.append(p)
            dropped.append(f"{p['name']} ({reason})")
            continue
        seen.add(pid)
        p = dict(p)
        p["name"] = k["name"]
        p["category"] = k["category"]
        p["area_hint"] = k["area_hint"]
        p["visit_minutes"] = k["visit_minutes"]
        p["best_season"] = k["best_season"]
        p["price_tier"] = k["price_tier"]
        p["tags"] = k["tags"]
        p["entry_cost_inr"] = k["entry_cost_inr"]
        p["closed_days"] = k["closed_days"]
        note = ESTIMATE_NOTE + k["note"]
        if k["entry_cost_inr"] is None:
            note += FEE_NOTE
        p["notes"] = note
        p["curated"] = all(p[f] is not None for f in REQUIRED)
        kept.append(p)
    for pid in KEEP:
        if pid not in seen:
            missing.append(pid)
    return {**pack, "places": kept}, dropped, missing


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="inp", default="data/kerala_places.json")
    ap.add_argument("--out", default="data/kerala_places.enriched.json")
    a = ap.parse_args()

    with open(a.inp, encoding="utf-8") as f:
        pack = json.load(f)
    out, dropped, missing = enrich(pack)
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)

    places = out["places"]
    ready = [p for p in places if p["curated"]]
    need_fee = [p["name"] for p in places if p["entry_cost_inr"] is None and p["name"] not in {d.rsplit(" (", 1)[0] for d in dropped}]
    print(f"Total {len(places)}; enriched {len(places) - len(dropped)}, flagged for review {len(dropped)}; ready for the agent: {len(ready)}")
    if missing:
        print("WARNING ids in KEEP but not in input:", missing, file=sys.stderr)
    print(f"\nEnriched but still need an entry-fee check ({len(need_fee)}):")
    for n in need_fee:
        print("  -", n)
    return 0


if __name__ == "__main__":
    sys.exit(main())

