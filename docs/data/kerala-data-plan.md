# Safar: a larger, more accurate Kerala dataset

Research and plan, 30 November 2026.

## Progress, 30 November 2026

Phase 0 and the open-data part of Phase 1 are built, though not yet checked by hand. The sections below describe the state before this work.

| In the app now | Places |
|---|---|
| Total | 1,956 (was 7) |
| With a photo | 827 |
| With a description | 725 |
| With a Malayalam name | 1,012 |
| With opening hours | 55 |
| With an entry fee | 16 |
| With a visit time (hand estimates) | 37 |

Left out while building: 809 minor entries (unmarked hills and dams, thin Wikidata items), 153 duplicates, 133 unreliable entries (one bulk upload that listed an election, a boat disaster and a person as attractions, and pet shops marked as aquariums), 64 generic or junk names, 49 outside Kerala, 7 others.

Still to do: the 50-place accuracy check (section 6), verified fees and hours (Phase 2), moving the data to Supabase, stays, transport and road distances. How to rebuild: `data/README.md`.

## 1. Why the app knows so little

| Step | Places left |
|---|---|
| Collected from OpenStreetMap (`data/kerala_places.json`) | 100 |
| Filled in by hand in `data/enrich_kerala.py` (area, visit time, season, tier) | 37 |
| Also have an entry fee, so the app can show them | **7** |

Four causes:

1. **The collection looks capped at 100.** There are exactly 100 records, all map points, in ascending ID order, and the build script has a `--max` option. Places drawn as areas (most beaches, museums, temples) never got in.
2. **The query skips relations**, which hold 30 of Kerala's 51 protected areas.
3. **One missing fact hides a whole place.** `destination-service.ts` requires visit time, entry fee, season and price tier.
4. **Quality was never filtered.** Records include "Attraction", "Tea", "Mercy junction", a PWD guest house and duplicates. Visit time, season and price tier are hand estimates.

The trip editor also hard-codes town centres for only six destinations (`edit-place-catalog.ts`), so other towns match on area name alone.

## 2. What is available for Kerala

Counted on 30 November 2026. Counts are raw, before removing duplicates and junk.

| OpenStreetMap | Count |
|---|---|
| Named sights (attractions, viewpoints, museums, historic sites, beaches, waterfalls and similar) | 1,049 |
| …with a Wikidata link | 115 |
| …with a Malayalam name | 141 |
| …with opening hours | 67 |
| …saying whether there is a fee | 48 |
| …with an actual price | 10 |
| Named places to stay | 5,726 |

Including unnamed ones: 472 attractions, 326 viewpoints, 149 museums and galleries, 77 waterfalls, 234 beaches, 191 historic sites, 393 places of worship with a Wikidata link, 51 protected areas.

| Other source | Count |
|---|---|
| Wikidata items in Kerala (sights, including temples and churches) | 1,535 |
| …with coordinates / a photo / an English Wikipedia article / an official website | 1,297 / 814 / 743 / 141 |
| Wikivoyage "see" and "do" entries on 17 Kerala pages (a sample) | 261 |
| …with coordinates / opening hours / a price | 136 / 26 / 24 |

**Conclusion:** names and locations are plentiful and free. Fees and timings are the scarce part, and need official pages plus checking by a person.

## 3. Sources and how to use them

| Source | Gives | Licence and limits | Use it for |
|---|---|---|---|
| OpenStreetMap | Names, location, type, some hours and fees | ODbL: credit it; a database derived from it may have to be shared under ODbL | Base list |
| Wikidata | IDs, names in several languages, coordinates, links | CC0, free to reuse | Matching and merging |
| Wikimedia Commons | Photos | Licence per file; credit each (the app already does) | Photos |
| Wikipedia | Descriptions; page views | Text is CC BY-SA (share alike, credit) | Short descriptions, ranking by popularity |
| Wikivoyage | Some prices and hours | CC BY-SA; do not merge into the OpenStreetMap-based table | Leads to verify |
| Overture Maps Places | Businesses with an existence confidence score | CDLA Permissive 2.0 / Apache 2.0 by record; India quality not checked | Stays and food, later |
| Foursquare OS Places | Businesses | Apache 2.0, access needs approval | Skip unless Overture falls short |
| Kerala Forest ecotourism booking site | Current fees for forest sites (e.g. Soochipara adult ₹150) | No reuse terms found; fee tables are inconsistent | Fee checks, linked to the page |
| DTPC district sites, ASI | Fees, timings | No combined official list found | Fee checks |
| Kerala Tourism | Destinations, photos | Terms conflict ("free to use" and "all rights reserved"); ask in writing (info@keralatourism.org) | Only after permission |
| data.gov.in | — | No Kerala places dataset found | — |
| Kochi Metro open data | Metro timetable and fares (GTFS) | Published open data; check its terms and age | Transport |
| openrouteservice or own OSRM | Road distance and time | Free tier needs a key and has daily limits; OSRM's demo server is not for heavy use | Replace straight-line distance |
| Open-Meteo | Weather and climate | Free tier is non-commercial only | Season advice |
| Google Places | Rich, current details | Paid; storing results is not allowed beyond place IDs | Live lookup only, never to build the dataset |

Do not copy from Google Maps or scrape review sites into the dataset.

This is a reading of published terms, not legal advice. Have the licensing checked before a commercial launch.

## 4. How "accurate" will work

Every fact keeps its own evidence:

```json
{ "field": "entry_fee_adult_inr", "value": 50, "source_url": "https://…", "source_type": "official | community | estimate", "checked_on": "2026-12-05" }
```

- A missing fact stays missing and the app says "Verify locally". The place page already does this for fees.
- Estimates are labelled as estimates.
- Official beats community; newer beats older; disagreements go to a review list.
- Fees and hours older than 12 months are shown as unconfirmed.

Pipeline:

```
collect (OSM, Wikidata, Commons)  →  keep raw copies
→  match (Wikidata ID, then similar name within 300 m)
→  clean (inside Kerala, district, category, junk and duplicate removal)
→  verify facts (official pages, a person checks)
→  publish to Supabase  →  app asks by district, category and search
```

## 5. Phases

Effort figures are rough estimates.

| Phase | Work | Done when | Effort |
|---|---|---|---|
| **0. Show what exists** | Remove the cap, include relations, filter junk and duplicates, add district, make fee/time/season optional, show "Verify locally" | Hundreds of places in the app (up to about 1,400 candidates before cleaning, counting notable places of worship); the 50-place sample passes | 2–3 days |
| **1. Enrich** | Merge Wikidata, add photos with credits, Malayalam names, descriptions, popularity ranking; move data into Supabase with sources | Top 150 places each have a photo or an honest placeholder, a description and a source | 4–6 days |
| **2. Verify** | Check fees, hours, closed days and season for the top 150 against official pages | Each has a source and date, or is marked unknown | About 25–40 hours of checking |
| **3. Extend** | Stays and food, Kochi Metro, road distances, weather; remove hard-coded town centres | The planner uses road times and nearby stays | 1–2 weeks |
| **4. Keep fresh** | Weekly map refresh, fee re-checks every quarter, "Report wrong info" in the app | Changes are reviewed, not applied blindly | Ongoing |

## 6. Measuring accuracy

Before each release, check 50 random places by hand:

| Measure | Target |
|---|---|
| Real, open place that a traveller would visit | 95% |
| Pin within 200 m (large sites: on the site) | 98% |
| Correct category and district | 95% |
| Shown fee matches the current official one | 95% of those shown as verified |
| Duplicates | under 1% |

## 7. Risks

- Changing the app's "must have a fee" rule touches the trip planner's budget sums: unknown must never count as free.
- OpenStreetMap's share-alike rule affects what you may keep private.
- Official sites change without notice and may not allow automated collection, so Phase 2 is partly manual.
- The current JSON file is loaded whole; a larger set needs paging and search on the server.

## 8. Decisions needed

1. Will Safar be commercial? It affects weather, routing and licensing choices.
2. Are you willing to publish the places database under ODbL?
3. Who checks fees: you, a small team, or only what official pages state?
4. Should places with unverified fees and hours appear? Recommended: yes, clearly labelled.

## Sources

- [Overture Places guide](https://docs.overturemaps.org/guides/places)
- [Foursquare OS Places](https://huggingface.co/datasets/foursquare/fsq-os-places)
- [Google Places API policies](https://developers.google.com/maps/documentation/places/web-service/policies)
- [Google Maps service terms, June 2026](https://cloud.google.com/archive/maps-platform/terms/maps-service-terms-20260610)
- [OSMF Collective Database Guideline](https://osmfoundation.org/wiki/Community_Guidelines/Collective_Database_Guideline_Guideline)
- [OSMF attribution](https://osmfoundation.org/wiki/Attribution)
- [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing)
- [Wikivoyage and OpenStreetMap](https://wiki.openstreetmap.org/wiki/Wikivoyage)
- [Kerala Tourism terms](https://www.keralatourism.org/termofuse)
- [Kerala Forest ecotourism](https://ecotourism.forest.kerala.gov.in)
- [Kochi Metro open data](https://kochimetro.org/open-data)
- [OSRM demo server policy](https://github.com/Project-OSRM/osrm-backend/wiki/API%20Usage%20Policy)
- [openrouteservice plans](https://openrouteservice.org/plans/)
- [Open-Meteo terms](https://open-meteo.com/en/terms)
- [Geofabrik India extracts](https://download.geofabrik.de/asia/india.html)

Counts came from the public Overpass, Wikidata and Wikivoyage query services.
