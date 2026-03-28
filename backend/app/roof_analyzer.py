"""
roof_analyzer.py — Analyze satellite imagery for roof condition using Moondream VLM.

Uses the Moondream cloud API (api.moondream.ai) to:
  - detect: find all roof bounding boxes
  - segment: crop each roof, segment it, remap path to full-image coordinates
  - query: assess condition with a numeric damage score (0-100)
"""

import os
import json
import re
import logging
from pathlib import Path
from typing import Dict, List, Optional

from PIL import Image
from dotenv import load_dotenv
import moondream as md

load_dotenv()

logger = logging.getLogger(__name__)

MOONDREAM_API_KEY = os.getenv("MOONDREAM_API_KEY")

MAX_SEGMENTS = 6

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


def _remap_svg_path(svg_path: str, x_min: float, y_min: float, x_max: float, y_max: float) -> str:
    """
    Remap an SVG path from crop-local [0,1] coordinates to full-image [0,1] coordinates.

    The crop corresponds to the region (x_min,y_min)-(x_max,y_max) of the full image.
    Each x coordinate becomes x_min + x * (x_max - x_min), likewise for y.
    """
    bw = x_max - x_min
    bh = y_max - y_min

    tokens = re.split(r'([MmCcLlZzSsQqTtAaHhVv,])', svg_path)
    result = []
    is_x = True
    last_cmd = ""

    for tok in tokens:
        tok = tok.strip()
        if not tok:
            continue
        if tok in "MmCcLlZzSsQqTtAaHhVv":
            result.append(tok)
            last_cmd = tok.upper()
            is_x = True
            continue
        if tok == ",":
            result.append(",")
            continue
        try:
            val = float(tok)
            if last_cmd == "Z":
                result.append(tok)
            elif last_cmd == "H":
                val = x_min + val * bw
            elif last_cmd == "V":
                val = y_min + val * bh
            elif is_x:
                val = x_min + val * bw
            else:
                val = y_min + val * bh
            is_x = not is_x
            result.append(f"{val:.4f}")
        except ValueError:
            result.append(tok)

    return "".join(result)


def analyze_roof(image_path: str, api_key: Optional[str] = None) -> Dict:
    """
    Analyze a satellite image for roof condition using Moondream.

    Steps:
      1. Detect all roofs (bounding boxes)
      2. For each roof: crop to its bbox, segment the crop, remap path to full-image coords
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
        w, h = img.size
        logger.info("Analyzing roof in %s (%dx%d) via Moondream...", image_path, w, h)

        # Step 1: Detect all roofs
        detect_result = client.detect(img, object="roof")
        roofs = detect_result.get("objects", [])
        roof_boxes = [_bbox_to_dict(r) for r in roofs]
        logger.info("  Detected %d roofs", len(roofs))

        # Step 2: Segment each roof by cropping then remapping
        segments = []
        to_segment = roof_boxes[:MAX_SEGMENTS]
        logger.info("  Segmenting %d roofs (crop → segment → remap)...", len(to_segment))

        for i, box in enumerate(to_segment):
            try:
                # Crop image to this roof's bbox
                left = int(box["x_min"] * w)
                top = int(box["y_min"] * h)
                right = int(box["x_max"] * w)
                bottom = int(box["y_max"] * h)
                # Add small padding to avoid cutting edges
                pad = max(int(0.01 * w), 5)
                left = max(0, left - pad)
                top = max(0, top - pad)
                right = min(w, right + pad)
                bottom = min(h, bottom + pad)

                crop = img.crop((left, top, right, bottom))

                # Segment the cropped image
                seg = client.segment(crop, object="roof")
                raw_path = seg.get("path") if isinstance(seg, dict) else getattr(seg, "path", None)

                if raw_path:
                    # Remap from crop-local [0,1] to full-image [0,1]
                    full_path = _remap_svg_path(
                        raw_path,
                        left / w, top / h,
                        right / w, bottom / h,
                    )
                    segments.append({
                        "path": full_path,
                        "bbox": box,
                    })
                    logger.info("    Roof %d/%d segmented (%d chars)",
                                i + 1, len(to_segment), len(full_path))
                else:
                    logger.warning("    Roof %d/%d returned no path", i + 1, len(to_segment))

            except Exception as e:
                logger.warning("    Roof %d/%d segment failed: %s", i + 1, len(to_segment), e)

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
            "segments": segments,
            "primary_roof": primary_roof,
            "overall_assessment": overall_assessment,
        }

        logger.info(
            "  Done — %d segments, score=%s, condition=%s",
            len(segments), primary_roof.get("damage_score"), primary_roof.get("condition"),
        )
        return result

    except Exception as e:
        logger.exception("Roof analysis failed for %s", image_path)
        return {"success": False, "error": str(e), "image": Path(image_path).name}


def analyze_roof_batch(image_paths: List[str], api_key: Optional[str] = None) -> List[Dict]:
    return [analyze_roof(path, api_key=api_key) for path in image_paths]
