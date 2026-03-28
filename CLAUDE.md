# VentureHacks (Chasr / StormSight)

## Project Overview

Storm damage assessment platform. Full pipeline:
1. **Building discovery** — find residential buildings in a target area using Overture Maps open data (DuckDB + S3)
2. **Satellite imagery** — fetch Google Maps satellite images per building, reverse-geocode addresses
3. **VLM roof analysis** — send each satellite image to Moondream VLM for roof detection, segmentation, and condition assessment
4. **Storage** — save addresses and results to Supabase

The frontend is a storm intelligence dashboard called **StormSight**.

## Repository Structure

```
backend/
  app/
    main.py            # FastAPI app — all API endpoints including /scan pipeline
    buildings.py       # Overture Maps building lookup via DuckDB (importable module)
    imagery.py         # Google Maps Static API: satellite downloads, reverse geocoding, Supabase storage
    roof_analyzer.py   # Moondream VLM integration: roof detection + condition assessment
    geocoding_helper.py  # Address extraction/filtering helpers for grid results
    __init__.py
  get_buildings.py     # Original standalone CLI version of buildings.py (kept for direct CLI use)
  requirements.txt
  venv/                # Python 3.11 virtual environment (gitignored)
  .env                 # Not committed — see .env.example for required vars

frontend/
  src/
    App.jsx
    components/        # Dashboard, Layout, RoutePlanner, ScanResults, Settings + ui/ primitives
    lib/               # exportPdf, googleMaps, mockData, useTerritory, utils
  package.json         # React 18, Vite 5, Tailwind, Leaflet, jsPDF, dnd-kit, Phosphor icons

main.py                # Root-level placeholder (just prints 'hi')
```

## Commands

### Backend
```bash
# Always use the venv — do NOT install globally
backend/venv/Scripts/python.exe -m pip install -r backend/requirements.txt
backend/venv/Scripts/python.exe -m uvicorn app.main:app --reload   # run from backend/

# Building lookup (standalone CLI)
backend/venv/Scripts/python.exe backend/get_buildings.py "Katy, Texas" --limit 100
```

### Frontend
```bash
cd frontend && npm install && npm run dev   # Vite dev server on :5173
```

## API Endpoints (FastAPI)

- `GET  /health` — health check
- `POST /scan` — **full pipeline**: location -> buildings -> satellite images -> addresses -> VLM roof analysis
- `POST /imagery/satellite` — download one satellite image
- `POST /imagery/satellite/grid` — download NxN grid of satellite images
- `GET  /imagery/maps-url` — generate Google Maps Static URL without downloading
- `POST /imagery/fetch-raw` — background satellite image fetch
- `POST /imagery/addresses` — download grid + reverse-geocode + save addresses to Supabase

### /scan Pipeline

```
POST /scan
{
  "location": "Oakland, Pittsburgh",  // zip, street, neighborhood, city
  "limit": 50,                        // max buildings
  "buffer": 0.003,                    // bbox padding in degrees
  "zoom": 20,                         // satellite image zoom
  "analyze_roofs": true               // enable VLM analysis
}
```

Pipeline steps:
1. Nominatim geocodes location string to bounding box
2. DuckDB queries Overture Maps S3 parquet for residential buildings (40-1000 sqm, excludes commercial/industrial)
3. Google Maps Static API downloads satellite image per building centroid
4. Google Geocoding API reverse-geocodes each building to a street address
5. Moondream VLM analyzes each image: detect roofs (bounding boxes), query condition (good/fair/poor/damaged), assess material and damage indicators
6. Returns all results with a bounding rectangle and condition summary

## Environment Variables (backend/.env)

```
SUPABASE_URL=...
SUPABASE_KEY=...
DATABASE_URL=...
GOOGLE_MAPS_API_KEY=...       # Needs Maps Static API + Geocoding API enabled
MOONDREAM_API_KEY=...         # Get key at moondream.ai
```

## Key Dependencies

- **moondream** — Moondream VLM SDK (cloud API at api.moondream.ai). Uses detect(), query(), caption() for roof analysis
- **duckdb** — queries Overture Maps parquet files on S3
- **requests** — HTTP calls to Nominatim and Google Maps APIs
- **pillow** — image loading for Moondream
- **supabase** — address storage
- **fastapi + uvicorn** — API server

### Dependency Note
moondream pulls in httpx 0.28+ but supabase pins httpx<0.26. We pin httpx==0.25.1 in requirements.txt (both packages work at runtime despite the version warning from pip).

## Architecture Notes

- `buildings.py` (module) and `get_buildings.py` (CLI) both query the same Overture Maps S3 dataset. The module version is used by the FastAPI `/scan` endpoint; the CLI is kept for direct terminal use.
- `roof_analyzer.py` uses the `moondream` Python SDK (CloudVL client). For each image it makes 2 API calls: `detect("roof")` for bounding boxes, then `query()` with a structured JSON prompt for condition/material/damage assessment.
- The detect API returns normalized coordinates (0-1 range) for bounding boxes.
- `imagery.py` initializes a Supabase client at module import time — will log warnings if env vars are missing (non-fatal).
- The frontend uses **Tailwind CSS** with a custom theme, **Leaflet** for maps, and **jsPDF** for PDF export.
- CORS is configured for `localhost:3000` and `localhost:5173`.

## Branch History

As of 2026-03-28, `wherebotintegration` and `neilpuro` have been merged into `main`:
- `wherebotintegration` brought: get_buildings.py + full StormSight frontend
- `neilpuro` brought: imagery.py, geocoding_helper.py, expanded main.py with API endpoints
- Only conflict was `frontend/package-lock.json` (resolved by keeping wherebotintegration's version with full UI deps)
