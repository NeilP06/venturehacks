"""
Helper module for identifying homes and addresses in satellite imagery regions.
"""

import logging
import json
from pathlib import Path
from typing import List, Dict, Optional

logger = logging.getLogger(__name__)


def generate_grid_addresses_report(grid_results: Dict, output_path: Optional[str] = None) -> Dict:
    """
    Generate a report of all addresses found in the satellite image grid.
    
    Args:
        grid_results: Results from get_satellite_images_grid() containing images with addresses
        output_path: Optional path to save the report as JSON
        
    Returns:
        dict: Report containing all addresses and their coordinates
    """
    report = {
        "grid_info": {
            "grid_size": grid_results.get("grid_size"),
            "center": grid_results.get("center"),
            "zoom": grid_results.get("zoom"),
            "tiles_downloaded": grid_results.get("tiles_downloaded")
        },
        "addresses": []
    }
    
    if grid_results.get("images"):
        for image in grid_results["images"]:
            if image.get("address"):
                address_info = {
                    "coordinates": {
                        "latitude": image.get("location", "").split(",")[0] if "," in image.get("location", "") else None,
                        "longitude": image.get("location", "").split(",")[1] if "," in image.get("location", "") else None
                    },
                    "image_file": image.get("filename"),
                    "address": image.get("address")
                }
                report["addresses"].append(address_info)
    
    # Save report if path provided
    if output_path:
        try:
            Path(output_path).parent.mkdir(parents=True, exist_ok=True)
            with open(output_path, "w") as f:
                json.dump(report, f, indent=2)
            logger.info(f"Address report saved to {output_path}")
        except Exception as e:
            logger.error(f"Failed to save report: {e}")
    
    return report


def extract_addresses_from_grid(grid_results: Dict) -> List[Dict]:
    """
    Extract just the addresses from grid results.
    
    Args:
        grid_results: Results from get_satellite_images_grid()
        
    Returns:
        list: List of address dictionaries with coordinates and street addresses
    """
    addresses = []
    
    if grid_results.get("images"):
        for image in grid_results["images"]:
            if image.get("address"):
                addr = image["address"]
                if addr.get("success"):
                    addresses.append({
                        "street_address": addr.get("street_address"),
                        "coordinates": f"{image.get('location')}",
                        "image_file": image.get("filename")
                    })
    
    return addresses


def filter_addresses_by_keyword(addresses: List[Dict], keywords: List[str]) -> List[Dict]:
    """
    Filter addresses by keywords (e.g., "street", "avenue", "house").
    
    Args:
        addresses: List of address dictionaries
        keywords: Keywords to search for in address strings
        
    Returns:
        list: Filtered addresses matching any of the keywords
    """
    filtered = []
    
    for addr in addresses:
        street_addr = addr.get("street_address", "").lower()
        if any(keyword.lower() in street_addr for keyword in keywords):
            filtered.append(addr)
    
    return filtered
