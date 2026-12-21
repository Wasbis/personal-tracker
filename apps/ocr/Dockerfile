# OCR service. Memory budget 1.5 GB (docs/03 section 13), one image at a time.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv
COPY pyproject.toml ./
# Add ".[paddle]" or ".[tesseract]" here after W3-02 picks the engine.
RUN pip install --no-cache-dir .
COPY app ./app

RUN useradd --system --no-create-home ocr
USER ocr
EXPOSE 8001
# Bind on all interfaces inside the container; compose must not publish this port to the host network.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
