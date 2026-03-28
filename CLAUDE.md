# VentureHacks (Chasr / StormSight)

## Project Overview

Storm damage assessment platform. Two core capabilities:
1. **Building discovery** — find residential buildings in a target area using Overture Maps open data
2. **Satellite imagery** — fetch Google Maps satellite images of those buildings, reverse-geocode addresses, store in Supabase

The frontend is a storm intelligence dashboard called **StormSight**.

## Repository Structure

```
backend/
  app/
    main.py          # FastAPI app — all API endpoints
    imagery.py       # Google Maps Static API: satellite downloads, reverse geocoding, Supabase storage
    geocoding_helper.py  # Address extraction/filtering helpers for grid results
    __init__.py
  get_buildings.py   # Standalone CLI script — Overture Maps building lookup via DuckDB
  requirements.txt
  venv/              # Python 3.11 virtual environment (gitignored)
  .env               # Not committed — see .env.example for required vars

frontend/
  src/
    App.jsx
    components/      # Dashboard, Layout, RoutePlanner, ScanResults, Settings + ui/ primitives
    lib/             # exportPdf, googleMaps, mockData, useTerritory, utils
  package.json       # React 18, Vite 5, Tailwind, Leaflet, jsPDF, dnd-kit, Phosphor icons

main.py              # Root-level placeholder (just prints 'hi')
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
- `POST /imagery/satellite` — download one satellite image
- `POST /imagery/satellite/grid` — download NxN grid of satellite images
- `GET  /imagery/maps-url` — generate Google Maps Static URL without downloading
- `POST /imagery/fetch-raw` — background satellite image fetch
- `POST /imagery/addresses` — download grid + reverse-geocode + save addresses to Supabase

## Environment Variables (backend/.env)

```
SUPABASE_URL=...
SUPABASE_KEY=...
DATABASE_URL=...
GOOGLE_MAPS_API_KEY=...    # Needs Maps Static API + Geocoding API enabled
```

## Key Dependencies

- **duckdb** — queries Overture Maps parquet files on S3 (used by get_buildings.py)
- **requests** — HTTP calls to Nominatim (geocoding) and Google Maps APIs
- **supabase** — address storage
- **fastapi + uvicorn** — API server

## Architecture Notes

- `get_buildings.py` is a **standalone CLI script**, not wired into the FastAPI app yet. It queries Overture Maps S3 parquet data directly via DuckDB with spatial extensions.
- `imagery.py` initializes a Supabase client at module import time — will log warnings if env vars are missing (non-fatal).
- The frontend uses **Tailwind CSS** with a custom theme (see `tailwind.config.js`), **Leaflet** for maps, and **jsPDF** for PDF export.
- CORS is configured for `localhost:3000` and `localhost:5173`.

## Branch History

As of 2026-03-28, `wherebotintegration` and `neilpuro` have been merged into `main`:
- `wherebotintegration` brought: get_buildings.py + full StormSight frontend
- `neilpuro` brought: imagery.py, geocoding_helper.py, expanded main.py with API endpoints
- Only conflict was `frontend/package-lock.json` (resolved by keeping wherebotintegration's version with full UI deps)
