import argparse
import json
import os
from dataclasses import dataclass, asdict
from typing import Dict, List, Tuple

import cv2
import numpy as np
from PIL import ExifTags, Image


AI_TOOL_KEYWORDS = [
    "midjourney",
    "stable diffusion",
    "automatic1111",
    "dall-e",
    "firefly",
    "runway",
    "pika",
    "kling",
    "sora",
    "comfyui",
    "invokeai",
    "leonardo",
    "flux",
    "dreamstudio",
]


@dataclass
class Signal:
    name: str
    score: float
    detail: str


@dataclass
class DetectionResult:
    file_path: str
    media_type: str
    ai_probability: float
    verdict: str
    signals: List[Signal]


def build_exif_map(img: Image.Image) -> Dict[str, str]:
    raw_exif = img.getexif()
    exif_data: Dict[str, str] = {}
    for key, value in raw_exif.items():
        name = ExifTags.TAGS.get(key, str(key))
        exif_data[name] = str(value)
    return exif_data


def keyword_score_from_text(text: str) -> Tuple[float, List[str]]:
    lowered = text.lower()
    matched = [kw for kw in AI_TOOL_KEYWORDS if kw in lowered]
    if not matched:
        return 0.0, []
    score = min(0.75, 0.22 + 0.15 * len(matched))
    return score, matched


def analyze_image(path: str) -> DetectionResult:
    signals: List[Signal] = []
    img = Image.open(path)
    exif_data = build_exif_map(img)

    metadata_blob = " ".join(
        [
            exif_data.get("Software", ""),
            exif_data.get("ImageDescription", ""),
            exif_data.get("UserComment", ""),
            exif_data.get("XPComment", ""),
            exif_data.get("MakerNote", ""),
        ]
    )
    meta_score, meta_matches = keyword_score_from_text(metadata_blob)
    if meta_score > 0:
        signals.append(
            Signal(
                name="metadata_ai_tool_keyword",
                score=meta_score,
                detail=f"Detected keywords: {', '.join(meta_matches)}",
            )
        )

    np_img = np.array(img.convert("RGB"))
    gray = cv2.cvtColor(np_img, cv2.COLOR_RGB2GRAY)

    # Over-smoothed textures can be a weak indicator of generated images.
    lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    if lap_var < 75:
        signals.append(
            Signal(
                name="low_texture_variance",
                score=0.18,
                detail=f"Laplacian variance is low ({lap_var:.2f})",
            )
        )

    # Repeated edge patterns are sometimes stronger in generated content.
    edges = cv2.Canny(gray, 120, 220)
    edge_ratio = float((edges > 0).mean())
    if edge_ratio < 0.045:
        signals.append(
            Signal(
                name="low_edge_ratio",
                score=0.12,
                detail=f"Edge ratio is low ({edge_ratio:.4f})",
            )
        )

    # Missing EXIF can be normal, but many generated exports strip camera info.
    camera_fields = [
        exif_data.get("Make", ""),
        exif_data.get("Model", ""),
        exif_data.get("DateTimeOriginal", ""),
    ]
    if not any(camera_fields):
        signals.append(
            Signal(
                name="no_camera_exif",
                score=0.10,
                detail="No camera-oriented EXIF fields found",
            )
        )

    ai_probability = min(0.99, sum(s.score for s in signals))
    verdict = (
        "Likely AI-generated"
        if ai_probability >= 0.65
        else "Possibly AI-generated"
        if ai_probability >= 0.35
        else "Likely human-captured/edited"
    )

    return DetectionResult(
        file_path=path,
        media_type="image",
        ai_probability=ai_probability,
        verdict=verdict,
        signals=signals,
    )


def sample_video_frames(path: str, frame_count: int = 6) -> List[np.ndarray]:
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise RuntimeError("Cannot open video file.")

    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if total <= 0:
        total = frame_count

    positions = np.linspace(0, max(0, total - 1), frame_count).astype(int)
    frames: List[np.ndarray] = []

    for pos in positions:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(pos))
        ok, frame = cap.read()
        if ok and frame is not None:
            frames.append(frame)

    cap.release()
    return frames


def analyze_video(path: str) -> DetectionResult:
    signals: List[Signal] = []
    frames = sample_video_frames(path, frame_count=6)
    if not frames:
        raise RuntimeError("No frames extracted from video.")

    frame_scores = []
    for frame in frames:
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        edges = cv2.Canny(gray, 120, 220)
        edge_ratio = float((edges > 0).mean())

        score = 0.0
        if lap_var < 70:
            score += 0.15
        if edge_ratio < 0.04:
            score += 0.10
        frame_scores.append(score)

    mean_frame_score = float(np.mean(frame_scores))
    if mean_frame_score > 0:
        signals.append(
            Signal(
                name="frame_visual_pattern",
                score=min(0.55, mean_frame_score * 2.2),
                detail=f"Average frame signal score: {mean_frame_score:.3f}",
            )
        )

    file_name_score, matches = keyword_score_from_text(os.path.basename(path))
    if file_name_score > 0:
        signals.append(
            Signal(
                name="filename_ai_tool_keyword",
                score=min(0.25, file_name_score * 0.4),
                detail=f"Detected keywords in filename: {', '.join(matches)}",
            )
        )

    ai_probability = min(0.99, sum(s.score for s in signals))
    verdict = (
        "Likely AI-generated"
        if ai_probability >= 0.65
        else "Possibly AI-generated"
        if ai_probability >= 0.35
        else "Likely human-captured/edited"
    )

    return DetectionResult(
        file_path=path,
        media_type="video",
        ai_probability=ai_probability,
        verdict=verdict,
        signals=signals,
    )


def detect_media(path: str) -> DetectionResult:
    ext = os.path.splitext(path)[1].lower()
    image_ext = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"}
    video_ext = {".mp4", ".mov", ".avi", ".mkv", ".webm", ".m4v"}

    if ext in image_ext:
        return analyze_image(path)
    if ext in video_ext:
        return analyze_video(path)
    raise ValueError(f"Unsupported file type: {ext}")


def print_result(result: DetectionResult) -> None:
    print("\n=== AI Media Detection Result ===")
    print(f"File: {result.file_path}")
    print(f"Type: {result.media_type}")
    print(f"AI Probability: {result.ai_probability * 100:.1f}%")
    print(f"Verdict: {result.verdict}")

    if result.signals:
        print("\nSignals:")
        for sig in result.signals:
            print(f"- {sig.name}: +{sig.score:.2f} ({sig.detail})")
    else:
        print("\nSignals: none")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Detect whether an image/video may be AI-generated."
    )
    parser.add_argument("file", help="Path to image/video file")
    parser.add_argument(
        "--json",
        action="store_true",
        help="Output in JSON format",
    )
    args = parser.parse_args()

    path = os.path.abspath(args.file)
    if not os.path.exists(path):
        raise FileNotFoundError(f"File not found: {path}")

    result = detect_media(path)
    if args.json:
        payload = asdict(result)
        payload["signals"] = [asdict(s) for s in result.signals]
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return

    print_result(result)


if __name__ == "__main__":
    main()
