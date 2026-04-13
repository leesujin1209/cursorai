# AI Media Detector

이미지/영상 파일이 AI 생성물일 가능성을 간단한 신호 기반으로 판별하는 Python CLI 프로그램입니다.

## 주의사항

- 이 도구는 **100% 정확한 판별기**가 아닙니다.
- 메타데이터와 시각적 패턴을 기반으로 점수를 계산합니다.
- 결과는 참고용이며, 법적/공식 검증 용도로는 별도 포렌식 도구가 필요합니다.

## 기능

- 이미지(`.jpg`, `.jpeg`, `.png`, `.webp`, `.bmp`, `.tif`, `.tiff`) 분석
- 영상(`.mp4`, `.mov`, `.avi`, `.mkv`, `.webm`, `.m4v`) 분석
- 영상은 프레임 샘플링 후 평균 신호를 계산
- CLI 결과 출력 + JSON 출력(`--json`)

## 설치

```bash
cd AIMediaDetector
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## 실행

```bash
python main.py "C:\path\to\file.jpg"
```

JSON 출력:

```bash
python main.py "C:\path\to\file.mp4" --json
```

## 웹사이트로 실행

```bash
cd AIMediaDetector
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python webapp.py
```

브라우저에서 아래 주소 접속:

- http://127.0.0.1:5000

업로드 후 `분석하기` 버튼을 누르면 결과가 화면에 표시됩니다.

## 출력 예시

```text
=== AI Media Detection Result ===
File: C:\data\sample.png
Type: image
AI Probability: 63.0%
Verdict: Possibly AI-generated

Signals:
- metadata_ai_tool_keyword: +0.37 (Detected keywords: stable diffusion)
- no_camera_exif: +0.10 (No camera-oriented EXIF fields found)
```

## 확장 아이디어

- 외부 AI 감지 모델(HuggingFace/자체 모델) 연동
- C2PA 서명 검증
- GUI(드래그 앤 드롭) 추가
