"""
roof_analyzer.py — Analyze satellite imagery for roof condition using Moondream VLM.

Uses the Moondream cloud API (api.moondream.ai) to:
  - detect: find roof bounding boxes
  - segment: generate SVG path outline of the primary roof
  - query: assess condition with a numeric damage score (0-100)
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

SCORE_QUESTION = """\
Examine the roof closest to the center of this satellite image.
Rate the roof damage on a scale from 0 to 100 where:
0-20 = excellent condition, no visible issues
20-40 = good condition, minor wear
40-60 = fair condition, moderate wear or minor damage
60-80 = poor condition, significant damage visible
80-100 = severe damage, major structural issues

Respond with ONLY valid JSON (no markdown fences):
{"damage_score": <int 0-100>, "condition": "good" or "fair" or "poor" or "damaged", "confidence": <float 0-1>, "material": "asphalt_shingle" or "metal" or "tile" or "flat" or "unknown", "damage_indicators": [], "description": "<1-2 sentences>"}\
"""

OVERALL_QUESTION = """\
This is a satellite image of a residential area. \
How many rooftops are visible? Briefly describe the overall roof conditions \
you can see. Respond in 1-3 sentences.\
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
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else text[3:]
    if text.endswith("```"):
        text = text.rsplit("```", 1)[0]
    text = text.strip()

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(text[start:end + 1])
        except json.JSONDecodeError:
            pass

    return None


def _bbox_to_dict(b) -> Dict:
    if isinstance(b, dict):
        return b
    return {"x_min": b.x_min, "y_min": b.y_min, "x_max": b.x_max, "y_max": b.y_max}


def analyze_roof(image_path: str, api_key: Optional[str] = None) -> Dict:
    """
    Analyze a satellite image for roof condition using Moondream.

    Steps:
      1. Detect all roofs (bounding boxes)
      2. Segment the primary roof (SVG path outline)
      3. Query for damage score (0-100), condition, material, indicators
      4. Get overall scene assessment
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

        # Step 1: Detect roofs
        detect_result = client.detect(img, object="roof")
        roofs = detect_result.get("objects", [])
        logger.info("  Detected %d roofs", len(roofs))

        roof_boxes = [_bbox_to_dict(r) for r in roofs]

        # Step 2: Segment the primary roof
        segment_path = None
        segment_bbox = None
        try:
            logger.info("  Segmenting primary roof...")
            seg = client.segment(img, object="roof")
            segment_path = seg.get("path") if isinstance(seg, dict) else getattr(seg, "path", None)
            seg_bbox = seg.get("bbox") if isinstance(seg, dict) else getattr(seg, "bbox", None)
            if seg_bbox:
                segment_bbox = _bbox_to_dict(seg_bbox)
            logger.info("  Segment path: %d chars", len(segment_path) if segment_path else 0)
        except Exception as e:
            logger.warning("  Segmentation failed: %s", e)

        # Step 3: Query for damage score + condition
        logger.info("  Querying damage score...")
        score_result = client.query(img, question=SCORE_QUESTION)
        answer_text = score_result.get("answer", "")
        primary_roof = _parse_json_answer(answer_text)

        if primary_roof is None:
            primary_roof = {
                "damage_score": 30,
                "condition": "unknown",
                "confidence": 0.0,
                "material": "unknown",
                "damage_indicators": [],
                "description": answer_text[:300],
            }

        # Ensure damage_score is present
        if "damage_score" not in primary_roof:
            cond = primary_roof.get("condition", "unknown")
            primary_roof["damage_score"] = {
                "good": 15, "fair": 45, "poor": 70, "damaged": 90
            }.get(cond, 30)

        # Step 4: Overall assessment
        logger.info("  Querying overall assessment...")
        overall_result = client.query(img, question=OVERALL_QUESTION)
        overall_assessment = overall_result.get("answer", "")

        result = {
            "success": True,
            "image": Path(image_path).name,
            "roofs_detected": len(roofs),
            "roof_boxes": roof_boxes,
            "segment_path": segment_path,
            "segment_bbox": segment_bbox,
            "primary_roof": primary_roof,
            "overall_assessment": overall_assessment,
        }

        logger.info(
            "  Done — score=%s, condition=%s",
            primary_roof.get("damage_score"), primary_roof.get("condition"),
        )
        return result

    except Exception as e:
        logger.exception("Roof analysis failed for %s", image_path)
        return {"success": False, "error": str(e), "image": Path(image_path).name}


def analyze_roof_batch(image_paths: List[str], api_key: Optional[str] = None) -> List[Dict]:
    """Analyze multiple images sequentially. Returns list of analysis dicts."""
    return [analyze_roof(path, api_key=api_key) for path in image_paths]
