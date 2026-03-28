"""
roof_analyzer.py — Analyze satellite imagery for roof condition using Moondream VLM.

Uses the Moondream cloud API (api.moondream.ai) to:
  - detect: find roof bounding boxes
  - query: assess each roof's condition, material, and damage
  - caption: generate an overall scene description
"""

import os
import json
import logging
from pathlib import Path
from typing import Dict, List, Optional

from PIL import Image
from dotenv import load_dotenv
import moondream as md

load_dotenv()

logger = logging.getLogger(__name__)

MOONDREAM_API_KEY = os.getenv("MOONDREAM_API_KEY")

CONDITION_QUESTION = """\
Look at the roof closest to the center of this satellite image. \
Assess its condition and respond with ONLY valid JSON (no markdown, no fences):
{
  "condition": "good" or "fair" or "poor" or "damaged",
  "confidence": <float 0.0-1.0>,
  "material": "asphalt_shingle" or "metal" or "tile" or "flat_membrane" or "slate" or "unknown",
  "damage_indicators": [],
  "description": "<1-2 sentence summary>"
}

damage_indicators can include: missing_shingles, debris, discoloration, sagging, \
ponding, tarp_covered, moss_growth, exposed_underlayment, structural_damage, tree_damage.

If the roof is obscured by trees, set condition to "unknown" with low confidence.\
"""

OVERALL_QUESTION = """\
This is a satellite image of a residential area. \
How many rooftops are visible? Briefly describe the overall roof conditions \
you can see (good, fair, poor, damaged). Respond in 1-3 sentences.\
"""


def _get_client(api_key: Optional[str] = None) -> md.CloudVL:
    key = api_key or MOONDREAM_API_KEY
    if not key:
        raise ValueError("MOONDREAM_API_KEY not configured")
    return md.vl(api_key=key)


def _load_image(image_path: str) -> Image.Image:
    return Image.open(image_path).convert("RGB")


def _parse_json_answer(text: str) -> Optional[Dict]:
    """Best-effort extraction of JSON from a VLM answer string."""
    text = text.strip()
    # Strip markdown fences
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else text[3:]
    if text.endswith("```"):
        text = text.rsplit("```", 1)[0]
    text = text.strip()

    # Try direct parse first
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Try to find JSON object in the text
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(text[start:end + 1])
        except json.JSONDecodeError:
            pass

    return None


def analyze_roof(image_path: str, api_key: Optional[str] = None) -> Dict:
    """
    Analyze a satellite image for roof condition using Moondream.

    Steps:
      1. Detect all roofs (bounding boxes)
      2. Query for primary roof condition (structured JSON)
      3. Get overall scene assessment

    Args:
        image_path: Path to satellite image file.
        api_key: Moondream API key (falls back to env var).

    Returns:
        dict with detection results, condition assessment, and overall summary.
    """
    if not Path(image_path).exists():
        return {"success": False, "error": f"Image not found: {image_path}"}

    try:
        client = _get_client(api_key)
    except ValueError as e:
        return {"success": False, "error": str(e)}

    try:
        img = _load_image(image_path)
        logger.info("Analyzing roof in %s via Moondream...", image_path)

        # Step 1: Detect roofs — returns bounding boxes
        detect_result = client.detect(img, object="roof")
        roofs = detect_result.get("objects", [])
        logger.info("Detected %d roofs in %s", len(roofs), image_path)

        # Step 2: Query for primary roof condition
        condition_result = client.query(img, question=CONDITION_QUESTION)
        answer_text = condition_result.get("answer", "")
        primary_roof = _parse_json_answer(answer_text)

        if primary_roof is None:
            # Fallback: store raw answer
            primary_roof = {
                "condition": "unknown",
                "confidence": 0.0,
                "material": "unknown",
                "damage_indicators": [],
                "description": answer_text[:300],
            }

        # Step 3: Overall scene assessment
        overall_result = client.query(img, question=OVERALL_QUESTION)
        overall_assessment = overall_result.get("answer", "")

        # Build roof bounding box list
        roof_boxes = []
        for r in roofs:
            if isinstance(r, dict):
                roof_boxes.append(r)
            else:
                roof_boxes.append({
                    "x_min": r.x_min,
                    "y_min": r.y_min,
                    "x_max": r.x_max,
                    "y_max": r.y_max,
                })

        result = {
            "success": True,
            "image": Path(image_path).name,
            "roofs_detected": len(roofs),
            "roof_boxes": roof_boxes,
            "primary_roof": primary_roof,
            "overall_assessment": overall_assessment,
        }

        logger.info(
            "Roof analysis complete for %s — %d roofs, condition: %s",
            image_path, len(roofs), primary_roof.get("condition", "unknown"),
        )
        return result

    except Exception as e:
        logger.exception("Roof analysis failed for %s", image_path)
        return {"success": False, "error": str(e), "image": Path(image_path).name}


def analyze_roof_batch(image_paths: List[str], api_key: Optional[str] = None) -> List[Dict]:
    """Analyze multiple images sequentially. Returns list of analysis dicts."""
    return [analyze_roof(path, api_key=api_key) for path in image_paths]
