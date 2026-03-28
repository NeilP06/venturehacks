import os
import logging
import requests
from pathlib import Path
from typing import Tuple, Optional, Dict
from urllib.parse import urlencode
from dotenv import load_dotenv
from supabase import create_client

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

load_dotenv()

# Google Maps Static API endpoint
GOOGLE_MAPS_STATIC_API_URL = "https://maps.googleapis.com/maps/api/staticmap"
GOOGLE_MAPS_API_KEY = os.getenv("GOOGLE_MAPS_API_KEY")

# Supabase configuration
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

logger.info(f"SUPABASE_URL: {SUPABASE_URL}")
logger.info(f"SUPABASE_KEY exists: {'Yes' if SUPABASE_KEY else 'No'}")

# Initialize Supabase client
supabase_client = None
if SUPABASE_URL and SUPABASE_KEY:
    try:
        logger.info("Initializing Supabase client...")
        supabase_client = create_client(SUPABASE_URL, SUPABASE_KEY)
        logger.info("✓ Supabase client initialized successfully")
    except Exception as e:
        logger.error(f"✗ Failed to initialize Supabase client: {e}")
        logger.error(f"Error type: {type(e).__name__}")
        import traceback
        logger.error(traceback.format_exc())
else:
    logger.error(f"✗ Missing Supabase credentials - URL: {bool(SUPABASE_URL)}, KEY: {bool(SUPABASE_KEY)}")

if not GOOGLE_MAPS_API_KEY:
    logger.warning("GOOGLE_MAPS_API_KEY not found in environment variables")

if not SUPABASE_URL or not SUPABASE_KEY:
    logger.warning("Supabase credentials not found in environment variables")


def fetch_satellite_image(
    center: str,
    zoom: int = 19,
    size: str = "640x640",
    scale: int = 2,
    maptype: str = "satellite",
    api_key: Optional[str] = None
) -> bytes:
    """
    Fetch a satellite image from Google Maps Static API.
    
    Args:
        center: Location as "lat,lng" or address string
        zoom: Zoom level (0-21), default 19 for close-up view
        size: Image size "widthxheight" (max 640x640 for normal requests)
        scale: Resolution scale (1 or 2), default 2 for 1280x1280 output
        maptype: Map type - "satellite", "hybrid", "terrain", or "roadmap"
        api_key: Google Maps API key (uses env variable if not provided)
    
    Returns:
        bytes: Image data
        
    Raises:
        Exception: If API request fails
    """
    if not api_key:
        api_key = GOOGLE_MAPS_API_KEY
    
    if not api_key:
        raise ValueError("Google Maps API key is not configured")
    
    try:
        logger.info(f"Fetching satellite image for location: {center}")
        
        # Build request parameters
        params = {
            "center": center,
            "zoom": zoom,
            "size": size,
            "scale": scale,
            "maptype": maptype,
            "key": api_key
        }
        
        # Make request to Google Maps Static API
        response = requests.get(GOOGLE_MAPS_STATIC_API_URL, params=params)
        response.raise_for_status()
        
        logger.info(f"Successfully fetched satellite image ({len(response.content)} bytes)")
        return response.content
        
    except requests.exceptions.RequestException as e:
        logger.error(f"Failed to fetch satellite image: {e}")
        raise
    except Exception as e:
        logger.error(f"Unexpected error fetching image: {e}")
        raise


def save_satellite_image(
    image_data: bytes,
    filename: str,
    output_dir: str = "./downloaded_imagery"
) -> str:
    """
    Save satellite image to disk.
    
    Args:
        image_data: Binary image data
        filename: Output filename (without extension)
        output_dir: Directory to save image
        
    Returns:
        str: Full path to saved image
    """
    try:
        # Create output directory if it doesn't exist
        Path(output_dir).mkdir(parents=True, exist_ok=True)
        
        # Add .png extension if not present
        if not filename.endswith((".png", ".jpg", ".jpeg")):
            filename += ".png"
        
        filepath = Path(output_dir) / filename
        
        # Save image
        with open(filepath, "wb") as f:
            f.write(image_data)
        
        logger.info(f"Satellite image saved to {filepath}")
        return str(filepath)
        
    except Exception as e:
        logger.error(f"Failed to save image: {e}")
        raise


def download_satellite_image(
    center: str,
    zoom: int = 19,
    size: str = "640x640",
    scale: int = 2,
    maptype: str = "satellite",
    filename: Optional[str] = None,
    output_dir: str = "./downloaded_imagery"
) -> Dict:
    """
    Download and save a satellite image from Google Maps.
    
    Args:
        center: Location as "lat,lng" or address string
        zoom: Zoom level (0-21)
        size: Image size "widthxheight"
        scale: Resolution scale (1 or 2)
        maptype: Map type ("satellite", "hybrid", "terrain", "roadmap")
        filename: Custom output filename
        output_dir: Directory to save image
        
    Returns:
        dict: Metadata about the downloaded image
    """
    try:
        logger.info(f"Starting satellite image download for {center}")
        
        # Fetch image from API
        image_data = fetch_satellite_image(
            center=center,
            zoom=zoom,
            size=size,
            scale=scale,
            maptype=maptype
        )
        
        # Generate filename if not provided
        if not filename:
            # Parse center to create filename
            if "," in center:
                lat, lng = center.split(",")
                filename = f"satellite_{lat.strip()}_{lng.strip()}_z{zoom}"
            else:
                filename = f"satellite_{center.replace(' ', '_')}_z{zoom}"
        
        # Save image
        filepath = save_satellite_image(image_data, filename, output_dir)
        
        # Calculate actual image resolution
        width, height = map(int, size.split("x"))
        actual_width = width * scale
        actual_height = height * scale
        
        return {
            "success": True,
            "filepath": filepath,
            "filename": Path(filepath).name,
            "location": center,
            "zoom": zoom,
            "maptype": maptype,
            "image_size": f"{actual_width}x{actual_height}",
            "file_size_bytes": len(image_data)
        }
        
    except Exception as e:
        logger.error(f"Download failed: {e}")
        return {
            "success": False,
            "error": str(e)
        }


def reverse_geocode(lat: float, lng: float, api_key: Optional[str] = None) -> Optional[Dict]:
    """
    Reverse geocode coordinates to get street address.
    
    Args:
        lat: Latitude coordinate
        lng: Longitude coordinate
        api_key: Google Maps API key (uses env variable if not provided)
        
    Returns:
        dict: Address information including street address and other details
              Returns None if geocoding fails
    """
    if not api_key:
        api_key = GOOGLE_MAPS_API_KEY
    
    if not api_key:
        logger.error("Google Maps API key is not configured")
        return None
    
    try:
        GEOCODING_API_URL = "https://maps.googleapis.com/maps/api/geocode/json"
        
        params = {
            "latlng": f"{lat},{lng}",
            "key": api_key
        }
        
        response = requests.get(GEOCODING_API_URL, params=params)
        response.raise_for_status()
        
        data = response.json()
        
        if data.get("results") and len(data["results"]) > 0:
            result = data["results"][0]
            
            return {
                "success": True,
                "street_address": result.get("formatted_address", "Unknown address"),
                "address_components": result.get("address_components", []),
                "geometry": result.get("geometry", {})
            }
        else:
            logger.warning(f"No address found for coordinates {lat},{lng}")
            return {
                "success": False,
                "street_address": "Address not found",
                "coordinates": f"{lat},{lng}"
            }
            
    except Exception as e:
        logger.error(f"Reverse geocoding failed for {lat},{lng}: {e}")
        return {
            "success": False,
            "error": str(e),
            "coordinates": f"{lat},{lng}"
        }


def extract_coordinates_from_filename(filename: str) -> Optional[Tuple[float, float]]:
    """
    Extract latitude and longitude from satellite image filename.
    
    Expected format: satellite_LAT_LNG.png
    Example: satellite_40.451717_-79.939615.png
    
    Args:
        filename: Image filename
        
    Returns:
        tuple: (latitude, longitude) or None if extraction fails
    """
    try:
        # Remove extension
        name_without_ext = filename.rsplit(".", 1)[0]
        
        # Split by underscore
        parts = name_without_ext.split("_")
        
        # satellite_LAT_LNG -> expect at least 4 parts (satellite, lat, lng, ...)
        if len(parts) >= 3:
            # Handle negative longitudes (they have a minus sign)
            lat_str = parts[1]
            lng_str = "_".join(parts[2:])  # Rejoin in case lng has underscore
            
            lat = float(lat_str)
            lng = float(lng_str)
            
            return (lat, lng)
    except Exception as e:
        logger.error(f"Failed to extract coordinates from {filename}: {e}")
    
    return None


def parse_address_components(address_components: list) -> Dict:
    """
    Parse Google's address_components array into individual fields.
    
    Args:
        address_components: List from Google Geocoding API response
        
    Returns:
        dict: Parsed address components
    """
    parsed = {
        "street_number": None,
        "street_name": None,
        "neighborhood": None,
        "city": None,
        "county": None,
        "state": None,
        "postal_code": None,
        "country": None
    }
    
    if not address_components:
        return parsed
    
    for component in address_components:
        types = component.get("types", [])
        long_name = component.get("long_name")
        
        if "street_number" in types:
            parsed["street_number"] = long_name
        elif "route" in types:
            parsed["street_name"] = long_name
        elif "neighborhood" in types:
            parsed["neighborhood"] = long_name
        elif "locality" in types:
            parsed["city"] = long_name
        elif "administrative_area_level_2" in types:
            parsed["county"] = long_name
        elif "administrative_area_level_1" in types:
            parsed["state"] = long_name
        elif "postal_code" in types:
            parsed["postal_code"] = long_name
        elif "country" in types:
            parsed["country"] = long_name
    
    return parsed


def save_address_to_supabase(
    street_address: str,
    latitude: float,
    longitude: float,
    address_components: Optional[list] = None,
    satellite_image_filename: Optional[str] = None,
    grid_request_id: Optional[str] = None,
    accuracy: str = "ROOFTOP"
) -> Dict:
    """
    Save an address to Supabase database.
    
    Args:
        street_address: Full formatted address
        latitude: Latitude coordinate
        longitude: Longitude coordinate
        address_components: Google's address_components array
        satellite_image_filename: Name of the satellite image file
        grid_request_id: ID of the grid request for tracking
        accuracy: Geocoding accuracy level
        
    Returns:
        dict: Success status and saved record ID
    """
    try:
        if not supabase_client:
            logger.error("Supabase client not initialized")
            return {"success": False, "error": "Supabase client not initialized"}
        
        # Parse address components
        parsed = parse_address_components(address_components or [])
        
        # Build record
        record = {
            "street_address": street_address,
            "street_number": parsed["street_number"],
            "street_name": parsed["street_name"],
            "neighborhood": parsed["neighborhood"],
            "city": parsed["city"],
            "county": parsed["county"],
            "state": parsed["state"],
            "postal_code": parsed["postal_code"],
            "country": parsed["country"],
            "latitude": latitude,
            "longitude": longitude,
            "satellite_image_filename": satellite_image_filename,
            "accuracy": accuracy,
            "grid_request_id": grid_request_id,
            "data_source": "google_maps_reverse_geocoding"
        }
        
        # Insert into Supabase
        response = supabase_client.table("addresses").insert([record]).execute()
        
        logger.info(f"Address saved to Supabase: {street_address}")
        
        return {
            "success": True,
            "street_address": street_address,
            "latitude": latitude,
            "longitude": longitude
        }
        
    except Exception as e:
        logger.error(f"Failed to save address to Supabase: {str(e)}")
        return {
            "success": False,
            "error": str(e)
        }


def get_satellite_images_grid(
    center: str,
    zoom: int = 19,
    grid_size: int = 2,
    overlap: float = 0.1,
    maptype: str = "satellite",
    size: str = "640x640",
    scale: int = 2,
    output_dir: str = "./downloaded_imagery"
) -> Dict:
    """
    Download multiple satellite images in a grid pattern around a center point.
    
    Args:
        center: Center location as "lat,lng"
        zoom: Zoom level
        grid_size: Number of tiles per side (2x2, 3x3, etc.)
        overlap: Overlap percentage between tiles (0.0-0.5)
        maptype: Map type
        size: Image size "widthxheight"
        scale: Resolution scale (1 or 2)
        output_dir: Directory to save images
        
    Returns:
        dict: Metadata for all downloaded images
    """
    try:
        logger.info(f"Downloading {grid_size}x{grid_size} satellite image grid")
        
        center_lat, center_lng = map(float, center.split(","))
        
        # Calculate tile size in degrees (approximate)
        # This is a simplified calculation; for production, use proper mercator projection
        degrees_per_tile = 360 / (256 * (2 ** zoom))
        tile_width_degrees = degrees_per_tile * 640
        
        results = []
        
        for row in range(grid_size):
            for col in range(grid_size):
                # Calculate offset from center
                row_offset = (row - (grid_size - 1) / 2) * tile_width_degrees * (1 - overlap)
                col_offset = (col - (grid_size - 1) / 2) * tile_width_degrees * (1 - overlap)
                
                tile_lat = center_lat + row_offset
                tile_lng = center_lng + col_offset
                tile_center = f"{tile_lat},{tile_lng}"
                
                # Download tile with coordinates in filename
                filename = f"satellite_{tile_lat:.6f}_{tile_lng:.6f}"
                result = download_satellite_image(
                    center=tile_center,
                    zoom=zoom,
                    size=size,
                    scale=scale,
                    maptype=maptype,
                    filename=filename,
                    output_dir=output_dir
                )
                
                if result["success"]:
                    # Reverse geocode to get street address
                    geocode_result = reverse_geocode(tile_lat, tile_lng)
                    result["address"] = geocode_result
                    results.append(result)
                else:
                    logger.error(f"Failed to download tile ({row}, {col}): {result.get('error')}")
        
        return {
            "success": len(results) == (grid_size * grid_size),
            "grid_size": f"{grid_size}x{grid_size}",
            "tiles_downloaded": len(results),
            "center": center,
            "zoom": zoom,
            "maptype": maptype,
            "images": results
        }
        
    except Exception as e:
        logger.error(f"Grid download failed: {e}")
        return {
            "success": False,
            "error": str(e)
        }


def generate_maps_url(
    center: str,
    zoom: int = 19,
    size: str = "640x640",
    scale: int = 2,
    maptype: str = "satellite",
    api_key: Optional[str] = None
) -> str:
    """
    Generate a Google Maps Static API URL without fetching the image.
    
    Useful for embedding images in web pages or debugging.
    
    Args:
        center: Location as "lat,lng" or address
        zoom: Zoom level
        size: Image size
        scale: Resolution scale
        maptype: Map type
        api_key: Google Maps API key
        
    Returns:
        str: Full Google Maps Static API URL
    """
    if not api_key:
        api_key = GOOGLE_MAPS_API_KEY
    
    params = {
        "center": center,
        "zoom": zoom,
        "size": size,
        "scale": scale,
        "maptype": maptype,
        "key": api_key
    }
    
    return f"{GOOGLE_MAPS_STATIC_API_URL}?{urlencode(params)}"
