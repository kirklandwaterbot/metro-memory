# Airport Memory

A standalone, map-based airport recall game inspired by the geographic challenge mechanics of this repository's Metro Memory project. It has an original aviation-themed interface and no dependencies on Metro Memory's build or authentication stack.

## Run locally

From this directory:

```sh
python -m http.server 8080
```

Open http://localhost:8080. A static web host can deploy this directory directly. No API key or build step is required. An internet connection is needed for the MapLibre GL JS CDN, live airport catalog. The basemap uses OpenFreeMap vector tiles with all labels removed, and falls back to the bundled Natural Earth geography if unavailable. Airport markers are native GL layers that move and zoom with the map. If data downloads fail, import the public OurAirports airports.csv manually using the game controls.

## Gameplay

- Choose worldwide, continent, country/territory, or state/province/subdivision coverage.
- Choose scheduled service (default), large airports, IATA-coded airports, or all active airfields (small, medium, large and seaplane bases; closed airports and heliports excluded).
- Enter airport names or IATA/ICAO/other airport identifiers. Exact normalized names, localized names, transliterations, Pinyin and dataset aliases are accepted. Ambiguous matches require a more specific guess.
- Unknown map markers are gray; correct answers turn teal. Hints reveal the location and municipality. Answers are available for review.
- Progress and elapsed time are stored locally per combination of filters.

## Data

OurAirports public-domain CSV releases: https://ourairports.com/data/ . The app loads airports.csv, countries.csv, and regions.csv from the public OurAirports GitHub dataset, with a direct download fallback. Multilingual airport aliases are drawn from Wikidata (CC0) labels and alternate names, supplemented by OurAirports and curated names; automatic transliteration and Simplified/Traditional Chinese conversion are included. The public GitHub alias shards are loaded by the app. The datasets are community maintained; it may contain outdated identifiers and missing airports. The coverage options reflect source classifications, not a verified list of all current commercial airports. The bundled label-free country boundaries are simplified from Natural Earth 1:110m public-domain vector data (https://www.naturalearthdata.com/). Map attribution is shown in the map interface.

## Tests

```sh
npm test
```
