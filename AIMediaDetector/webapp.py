import os
import tempfile

from flask import Flask, render_template, request
from werkzeug.utils import secure_filename

from main import detect_media


ALLOWED_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".bmp",
    ".tif",
    ".tiff",
    ".mp4",
    ".mov",
    ".avi",
    ".mkv",
    ".webm",
    ".m4v",
}


app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 200 * 1024 * 1024  # 200MB


def is_allowed(filename: str) -> bool:
    _, ext = os.path.splitext(filename.lower())
    return ext in ALLOWED_EXTENSIONS


@app.route("/", methods=["GET", "POST"])
def index():
    error = None
    result = None

    if request.method == "POST":
        if "media" not in request.files:
            error = "파일이 전달되지 않았습니다."
            return render_template("index.html", error=error, result=result)

        upload = request.files["media"]
        if upload.filename == "":
            error = "업로드할 파일을 선택해주세요."
            return render_template("index.html", error=error, result=result)

        filename = secure_filename(upload.filename)
        if not is_allowed(filename):
            error = "지원하지 않는 파일 형식입니다."
            return render_template("index.html", error=error, result=result)

        temp_path = None
        try:
            suffix = os.path.splitext(filename)[1]
            with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                temp_path = tmp.name
                upload.save(temp_path)

            detected = detect_media(temp_path)
            result = {
                "filename": filename,
                "media_type": detected.media_type,
                "ai_probability": round(detected.ai_probability * 100, 1),
                "verdict": detected.verdict,
                "signals": [
                    {
                        "name": s.name,
                        "score": round(s.score, 2),
                        "detail": s.detail,
                    }
                    for s in detected.signals
                ],
            }
        except Exception as exc:
            error = f"분석 중 오류가 발생했습니다: {exc}"
        finally:
            if temp_path and os.path.exists(temp_path):
                os.remove(temp_path)

    return render_template("index.html", error=error, result=result)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
