import base64
import binascii
import os
import tempfile
from threading import Lock
from pathlib import Path

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from inference_sdk import InferenceHTTPClient
from dotenv import load_dotenv

load_dotenv()

API_URL = "https://serverless.roboflow.com"
MODEL_ID = os.getenv("ROBOFLOW_MODEL_ID", "rfdetr-base")
MAX_IMAGE_BYTES = 10 * 1024 * 1024
ALLOWED_MIME_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
}

app = FastAPI(title="ONEBAG Roboflow Inference")
_api_key_offset = 0
_api_key_lock = Lock()


class InferenceRequest(BaseModel):
    image: str


def get_api_keys() -> list[str]:
    return [
        key.strip()
        for key in os.getenv("ROBOFLOW_API_KEYS", "").split(",")
        if key.strip()
    ]


def rotate_api_keys(api_keys: list[str]) -> list[str]:
    global _api_key_offset
    with _api_key_lock:
        start = _api_key_offset % len(api_keys)
        _api_key_offset += 1
    return api_keys[start:] + api_keys[:start]


def decode_image(data_url: str) -> tuple[bytes, str]:
    try:
        header, encoded = data_url.split(",", 1)
        mime_type = header.removeprefix("data:").removesuffix(";base64")
        extension = ALLOWED_MIME_TYPES.get(mime_type)
        if not header.endswith(";base64") or extension is None:
            raise ValueError("unsupported image type")
        image_bytes = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error):
        raise HTTPException(
            status_code=400, detail="Upload a valid PNG, JPG, or WebP image."
        ) from None

    if not image_bytes:
        raise HTTPException(status_code=400, detail="The uploaded image is empty.")
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image must be smaller than 10 MB.")
    return image_bytes, extension


def is_auth_error(error: Exception) -> bool:
    message = str(error).lower()
    return any(
        marker in message
        for marker in ("401", "403", "unauthorized", "invalid api key", "authentication")
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "ONEBAG Roboflow Inference"}


@app.post("/infer/blood-bag")
def infer_blood_bag(request: InferenceRequest) -> dict:
    api_keys = get_api_keys()
    if not api_keys:
        raise HTTPException(
            status_code=503,
            detail="Set ROBOFLOW_API_KEYS in the inference service environment.",
        )

    image_bytes, extension = decode_image(request.image)
    errors: list[Exception] = []
    with tempfile.NamedTemporaryFile(suffix=extension, delete=False) as image_file:
        image_file.write(image_bytes)
        image_path = Path(image_file.name)

    try:
        for api_key in rotate_api_keys(api_keys):
            client = InferenceHTTPClient(api_url=API_URL, api_key=api_key)
            try:
                return client.infer(str(image_path), model_id=MODEL_ID)
            except Exception as error:
                errors.append(error)
                if not is_auth_error(error):
                    raise HTTPException(
                        status_code=502,
                        detail="Roboflow inference failed. Check the model ID and image.",
                    ) from error

        raise HTTPException(
            status_code=502,
            detail="Roboflow rejected all configured API keys.",
        ) from errors[-1]
    finally:
        image_path.unlink(missing_ok=True)
