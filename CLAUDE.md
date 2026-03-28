# Vantage

## Project Overview

Roof damage assessment platform. Full pipeline:
1. **Building discovery** — find residential buildings via Overpass API (OpenStreetMap)
2. **Satellite imagery** — fetch Google Maps satellite images per building, reverse-geocode addresses
3. **VLM roof analysis** — Moondream VLM: detect roofs, segment each one (SVG outlines), score damage 0-100
4. **Storage** — save addresses and results to Supabase

The frontend is called **Vantage**.

## Repository Structure

```
backend/
  app/
    main.py            # FastAPI app — all API endpoints including /scan pipeline
    buildings.py       # Building lookup via Overpass API (OSM), with in-memory caching
    imagery.py         # Google Maps Static API: satellite downloads, reverse geocoding, Supabase storage
    roof_analyzer.py   # Moondream VLM: detect → crop → segment → remap + damage scoring
    geocoding_helper.py  # Address extraction/filtering helpers for grid results
    __init__.py
  get_buildings.py     # Original standalone CLI version (kept for direct terminal use, uses DuckDB/Overture)
  requirements.txt
  venv/                # Python 3.11 virtual environment (gitignored)
  .env                 # Not committed — see .env.example for required vars

frontend/
  src/
    App.jsx
    components/        # Dashboard, Layout, RoutePlanner, ScanResults, Settings + ui/ primitives
    lib/               # api, exportPdf, googleMaps, mockData, useTerritory, utils
  package.json         # React 18, Vite 5, Tailwind, Leaflet, jsPDF, dnd-kit, Phosphor icons

main.py                # Root-level placeholder (just prints 'hi')
```

## Commands

### Backend
```bash
# Always use the venv — do NOT install globally
backend/venv/Scripts/python.exe -m pip install -r backend/requirements.txt
backend/venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8080   # run from backend/
```

### Frontend
```bash
cd frontend && npm install && npm run dev   # Vite dev server on :3000, proxies /api to :8080
```

## API Endpoints (FastAPI)

- `GET  /health` — health check
- `GET  /imagery/{filename}` — serve downloaded satellite images (StaticFiles mount)
- `POST /scan` — **full pipeline**: location → buildings → satellite images → addresses → VLM roof analysis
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
  "limit": 3,                         // max buildings (default 3)
  "buffer": 0.003,                    // bbox padding in degrees
  "zoom": 20,                         // satellite image zoom
  "analyze_roofs": true               // enable VLM analysis
}
```

Pipeline steps:
1. Nominatim geocodes location string to bounding box (US only, `countrycodes=us`)
2. Overpass API queries OSM for residential buildings in bbox (clamped to ~2km if too large)
3. Google Maps Static API downloads satellite image per building centroid
4. Google Geocoding API reverse-geocodes each building to a street address
5. Moondream VLM analyzes each image:
   - `detect("roof")` → bounding boxes for all visible roofs
   - For each roof (up to 6): crop image to bbox → `segment("roof")` → remap SVG path to full-image coordinates
   - `query()` with scoring prompt → numeric damage_score (0-100), condition, material, damage indicators
   - `query()` for overall scene assessment
6. Returns all results with bounding rectangle and condition summary

### Roof Segmentation Approach

Moondream's segment API returns SVG paths normalized to [0,1] of the input image. When segmenting individual roofs from a full satellite image, we **crop the image to each roof's detected bbox first**, run segment on the crop, then **remap the path coordinates** back to full-image space. This gives tight, accurate outlines instead of full-image blobs.

The frontend renders segments by placing both the satellite image and SVG paths inside a single `<svg>` element with `viewBox="0 0 1 1"`, so they share the exact same coordinate space with zero CSS alignment drift.

## Environment Variables (backend/.env)

```
SUPABASE_URL=...
SUPABASE_KEY=...
DATABASE_URL=...
GOOGLE_MAPS_API_KEY=...       # Needs Maps Static API + Geocoding API enabled
MOONDREAM_API_KEY=...         # Get key at moondream.ai
```

## Key Dependencies

- **moondream** — Moondream VLM SDK (cloud API at api.moondream.ai). Uses detect(), segment(), query()
- **requests** — HTTP calls to Nominatim, Overpass, and Google Maps APIs
- **pillow** — image loading/cropping for Moondream
- **supabase** — address storage
- **fastapi + uvicorn** — API server
- **duckdb** — only used by the standalone CLI `get_buildings.py`, not by the FastAPI app

### Dependency Note
moondream pulls in httpx 0.28+ but supabase pins httpx<0.26. We pin httpx==0.25.1 in requirements.txt (both packages work at runtime despite the version warning from pip).

## Frontend Architecture

- **Vite** dev server on port 3000 with proxy: `/api/*` → `http://localhost:8080` (strips `/api` prefix)
- **Dashboard** (`/`) — shows saved territory locations on a Leaflet map with scan buttons
- **Territory** (`/settings`) — text input accepts any location string, triggers `/scan` pipeline
- **ScanResults** (`/scan/live`) — calls backend, shows loading stages, renders results table with satellite images + SVG roof segment overlays + damage scores
- **ScanResults** (`/scan/:stormId`) — legacy mock data path for storm events (still works)
- **RoutePlanner** (`/route`) — drag-reorder stops, Google Maps export, PDF export
- `src/lib/api.js` — `scanLocation()`, `imageryUrl()`, `buildingToProperty()` (maps backend data to frontend format, adds ±5 score jitter)
- `src/lib/useTerritory.js` — localStorage-backed territory state (key: `vantage_territory`)
- React StrictMode is disabled to prevent double API calls in dev

## Architecture Notes

- `buildings.py` uses the **Overpass API** (OpenStreetMap) for building lookups (~1-2s) instead of Overture Maps/DuckDB (~15-20s). Same underlying data, proper spatial indexing. Three fallback endpoints. Results and bboxes are cached in memory.
- Large bboxes (zip codes, cities) are clamped to ~2km around the center to avoid overwhelming Overpass servers.
- `roof_analyzer.py` uses the `moondream` Python SDK (CloudVL client). Per image: 1 detect call, up to 6 segment calls (crop→segment→remap), 2 query calls (score + assessment).
- `imagery.py` initializes a Supabase client at module import time — logs warnings if env vars are missing (non-fatal).
- Downloaded satellite images are served via FastAPI StaticFiles mount at `/imagery`.
- The `/scan` endpoint logs verbose step-by-step progress with timings so you can see exactly where time is spent.
- CORS is configured for `localhost:3000` and `localhost:5173`.
- Port 8000 is often blocked on Windows by svchost — use `--port 8080`.

## Branch History

- `wherebotintegration` + `neilpuro` merged into `main` (2026-03-28)
- `overpass` branch: switched from Overture Maps/DuckDB to Overpass API for building queries
