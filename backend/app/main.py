from fastapi import FastAPI, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from pydantic import BaseModel
from typing import Optional
import os

# Import modules
from . import imagery
from . import geocoding_helper

# Load environment variables
load_dotenv()

app = FastAPI(
    title="VH Backend API",
    description="FastAPI backend with Supabase integration and Google Maps satellite imagery",
    version="1.0.0"
)

# CORS middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],  # React dev servers
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============ Pydantic Models ============

class SatelliteImageRequest(BaseModel):
    """Request model for fetching a satellite image."""
    center: str  # "lat,lng" or address
    zoom: Optional[int] = 19
    size: Optional[str] = "640x640"
    scale: Optional[int] = 2
    maptype: Optional[str] = "satellite"  # satellite, hybrid, terrain, roadmap
    filename: Optional[str] = None
    output_dir: Optional[str] = "./downloaded_imagery"

class SatelliteGridRequest(BaseModel):
    """Request model for downloading a grid of satellite images."""
    center: str  # "lat,lng" - ONLY REQUIRED PARAMETER
    zoom: Optional[int] = 20
    grid_size: Optional[int] = 3
    maptype: Optional[str] = "satellite"
    scale: Optional[int] = 2
    size: Optional[str] = "640x640"
    output_dir: Optional[str] = "./downloaded_imagery"

# ============ Basic Endpoints ============

@app.get("/")
async def root():
    return {"message": "Welcome to VH Backend API with Google Maps Satellite Imagery"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

# ============ Satellite Imagery Endpoints ============

@app.post("/imagery/satellite")
async def get_satellite_image(request: SatelliteImageRequest):
    """
    Fetch and download a satellite image from a location.
    
    Parameters:
    - center: "lat,lng" format or full address (e.g., "40.7128,-74.0060")
    - zoom: Zoom level 0-21 (default 19 for close-up)
    - size: Image size "widthxheight" (max 640x640, default 640x640)
    - scale: 1 or 2 for higher resolution (default 2 = 1280x1280 output)
    - maptype: "satellite", "hybrid", "terrain", or "roadmap" (default satellite)
    - filename: Custom output filename
    - output_dir: Directory to save image (default ./downloaded_imagery)
    """
    try:
        result = imagery.download_satellite_image(
            center=request.center,
            zoom=request.zoom,
            size=request.size,
            scale=request.scale,
            maptype=request.maptype,
            filename=request.filename,
            output_dir=request.output_dir
        )
        return {"success": result.get("success"), "data": result}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.post("/imagery/satellite/grid")
async def get_satellite_grid(request: SatelliteGridRequest):
    """
    Download multiple satellite images in a grid pattern.
    
    Useful for covering a larger area with multiple tiles.
    
    Required Parameters:
    - center: Center location as "lat,lng"
    
    Optional Parameters (have sensible defaults):
    - zoom: Zoom level (default 21 for maximum detail)
    - grid_size: Number of tiles per side (default 3 = 3x3 grid)
    - maptype: "satellite", "hybrid", "terrain", or "roadmap" (default satellite)
    - scale: Resolution scale 1 or 2 (default 2 for 1280x1280 output)
    - size: Image size "widthxheight" (default 640x640)
    - output_dir: Directory to save images (default ./downloaded_imagery)
    """
    try:
        result = imagery.get_satellite_images_grid(
            center=request.center,
            zoom=request.zoom,
            grid_size=request.grid_size,
            maptype=request.maptype,
            size=request.size,
            scale=request.scale,
            output_dir=request.output_dir
        )
        return {"success": result.get("success"), "data": result}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.get("/imagery/maps-url")
async def get_maps_static_url(
    center: str,
    zoom: int = 19,
    size: str = "640x640",
    scale: int = 2,
    maptype: str = "satellite"
):
    """
    Generate a Google Maps Static API URL without downloading the image.
    
    Returns a URL that can be embedded directly in web pages or used for debugging.
    
    Parameters:
    - center: "lat,lng" format
    - zoom: Zoom level
    - size: Image size
    - scale: Resolution scale
    - maptype: Map type
    """
    try:
        url = imagery.generate_maps_url(
            center=center,
            zoom=zoom,
            size=size,
            scale=scale,
            maptype=maptype
        )
        return {"success": True, "url": url}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.post("/imagery/fetch-raw")
async def fetch_raw_image(request: SatelliteImageRequest, background_tasks: BackgroundTasks):
    """
    Fetch a satellite image and run the download in the background.
    
    Useful for large requests. Returns immediately and processes in background.
    """
    try:
        background_tasks.add_task(
            imagery.download_satellite_image,
            center=request.center,
            zoom=request.zoom,
            size=request.size,
            scale=request.scale,
            maptype=request.maptype,
            filename=request.filename,
            output_dir=request.output_dir
        )
        
        return {
            "success": True,
            "message": "Satellite image fetch started in background",
            "location": request.center
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.post("/imagery/addresses")
async def get_grid_addresses(request: SatelliteGridRequest):
    """
    Download satellite grid, extract addresses, and save to Supabase database.
    
    Returns:
    - Satellite images with their locations
    - Street address for each satellite tile
    - Saves all addresses to Supabase database
    """
    try:
        # Download satellite grid with address geocoding
        grid_result = imagery.get_satellite_images_grid(
            center=request.center,
            zoom=request.zoom,
            grid_size=request.grid_size,
            maptype=request.maptype,
            size=request.size,
            scale=request.scale,
            output_dir=request.output_dir
        )
        
        if not grid_result.get("success"):
            return {"success": False, "error": "Failed to download satellite grid"}
        
        # Extract addresses from grid results
        saved_addresses = []
        failed_addresses = []
        
        if grid_result.get("images"):
            for image in grid_result["images"]:
                if image.get("address") and image["address"].get("success"):
                    addr_info = image["address"]
                    
                    # Extract coordinates from image location
                    location_parts = image.get("location", "").split(",")
                    latitude = float(location_parts[0]) if len(location_parts) > 0 else None
                    longitude = float(location_parts[1]) if len(location_parts) > 1 else None
                    
                    # Save to Supabase
                    save_result = imagery.save_address_to_supabase(
                        street_address=addr_info.get("street_address"),
                        latitude=latitude,
                        longitude=longitude,
                        address_components=addr_info.get("address_components"),
                        satellite_image_filename=image.get("filename"),
                        grid_request_id=None,
                        accuracy=addr_info.get("geometry", {}).get("location_type", "ROOFTOP")
                    )
                    
                    if save_result.get("success"):
                        saved_addresses.append({
                            "street_address": addr_info.get("street_address"),
                            "latitude": latitude,
                            "longitude": longitude,
                            "image_file": image.get("filename")
                        })
                    else:
                        failed_addresses.append({
                            "street_address": addr_info.get("street_address"),
                            "error": save_result.get("error")
                        })
        
        # Generate full report
        report = geocoding_helper.generate_grid_addresses_report(grid_result)
        
        return {
            "success": True,
            "grid_info": {
                "grid_size": grid_result.get("grid_size"),
                "center": grid_result.get("center"),
                "zoom": grid_result.get("zoom"),
                "tiles_downloaded": grid_result.get("tiles_downloaded")
            },
            "addresses_saved": len(saved_addresses),
            "addresses_failed": len(failed_addresses),
            "saved_addresses": saved_addresses,
            "failed_addresses": failed_addresses,
            "report": report
        }
    except Exception as e:
        return {"success": False, "error": str(e)}