import hashlib
import mimetypes
import os
import re
from pathlib import PurePosixPath, PureWindowsPath

from django.conf import settings
from PIL import Image, UnidentifiedImageError
from rest_framework.exceptions import ValidationError

from .models import FileCategory

FORBIDDEN_EXTENSIONS = {
    "exe",
    "bat",
    "cmd",
    "com",
    "msi",
    "scr",
    "pif",
    "dll",
    "sys",
    "drv",
    "cpl",
    "ps1",
    "vbs",
    "vbe",
    "wsf",
    "wsh",
    "hta",
    "jar",
    "app",
    "dmg",
    "deb",
    "rpm",
}

ALLOWED_EXTENSIONS = {
    # Images
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp",
    "svg",
    "bmp",
    "ico",
    # Documents
    "pdf",
    "doc",
    "docx",
    "xls",
    "xlsx",
    "ppt",
    "pptx",
    "odt",
    "ods",
    "odp",
    "rtf",
    # Code & Text
    "txt",
    "md",
    "csv",
    "tsv",
    "json",
    "xml",
    "yaml",
    "yml",
    "log",
    "py",
    "js",
    "ts",
    "tsx",
    "jsx",
    "css",
    "html",
    "sql",
    "env",
    "ini",
    "toml",
    # Audio
    "mp3",
    "wav",
    "ogg",
    "flac",
    "aac",
    "m4a",
    # Video
    "mp4",
    "webm",
    "mov",
    "mkv",
    "avi",
    # Archives
    "zip",
    "tar",
    "gz",
    "tgz",
    "7z",
    "rar",
}

IMAGE_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico"}
RASTER_VERIFY_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp", "bmp"}
DOCUMENT_EXTENSIONS = {"pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods", "odp", "rtf"}
VIDEO_EXTENSIONS = {"mp4", "webm", "mov", "mkv", "avi"}
AUDIO_EXTENSIONS = {"mp3", "wav", "ogg", "flac", "aac", "m4a"}
ARCHIVE_EXTENSIONS = {"zip", "tar", "gz", "tgz", "7z", "rar"}
CODE_EXTENSIONS = {
    "txt",
    "md",
    "csv",
    "tsv",
    "json",
    "xml",
    "yaml",
    "yml",
    "log",
    "py",
    "js",
    "ts",
    "tsx",
    "jsx",
    "css",
    "html",
    "sql",
    "ini",
    "toml",
}


def sanitize_filename(raw_name: str) -> tuple[str, str]:
    """
    Validate and sanitize an uploaded filename, preventing path traversal.
    Returns (display_name, safe_s3_filename).
    """
    if not raw_name or "\x00" in raw_name:
        raise ValidationError("Invalid filename.")

    if ".." in raw_name or "/" in raw_name or "\\" in raw_name:
        # Reject explicit traversal or nested paths rather than silently accepting malicious inputs
        base = PureWindowsPath(PurePosixPath(raw_name).name).name
        if ".." in raw_name or not base:
            raise ValidationError("Filename contains invalid path characters.")
        raw_name = base

    display_name = raw_name.strip()
    if not display_name or display_name in {".", ".."}:
        raise ValidationError("Filename cannot be empty.")
    if len(display_name) > 255:
        raise ValidationError("Filename cannot exceed 255 characters.")

    stem, ext = os.path.splitext(display_name)
    safe_stem = re.sub(r"[^A-Za-z0-9._-]+", "_", stem).strip("._") or "file"
    safe_ext = re.sub(r"[^A-Za-z0-9.]+", "", ext).lower()
    safe_s3_name = f"{safe_stem[:140]}{safe_ext[:20]}"
    return display_name, safe_s3_name


def extract_extension(filename: str) -> str:
    _, ext = os.path.splitext(filename)
    return ext.lstrip(".").lower()


def categorize_file(extension: str, mime_type: str) -> str:
    if extension in IMAGE_EXTENSIONS or mime_type.startswith("image/"):
        return FileCategory.IMAGE
    if extension in DOCUMENT_EXTENSIONS or mime_type == "application/pdf":
        return FileCategory.DOCUMENT
    if extension in VIDEO_EXTENSIONS or mime_type.startswith("video/"):
        return FileCategory.VIDEO
    if extension in AUDIO_EXTENSIONS or mime_type.startswith("audio/"):
        return FileCategory.AUDIO
    if extension in ARCHIVE_EXTENSIONS:
        return FileCategory.ARCHIVE
    if extension in CODE_EXTENSIONS or mime_type.startswith("text/"):
        return FileCategory.CODE
    return FileCategory.OTHER


def resolve_mime_type(filename: str, declared_content_type: str | None) -> str:
    guessed, _ = mimetypes.guess_type(filename)
    if guessed:
        return guessed
    if declared_content_type and declared_content_type != "application/octet-stream":
        return declared_content_type.split(";")[0].strip().lower()[:127]
    return "application/octet-stream"


def validate_uploaded_file(uploaded_file) -> dict:
    """Validate file size, extension, name safety, and optional raster image structure."""
    if uploaded_file is None:
        raise ValidationError("No file was provided.")

    size_bytes = getattr(uploaded_file, "size", 0) or 0
    if size_bytes <= 0:
        raise ValidationError("Uploaded file cannot be empty.")
    if size_bytes > settings.MAX_UPLOAD_SIZE_BYTES:
        max_mb = settings.MAX_UPLOAD_SIZE_BYTES // (1024 * 1024)
        raise ValidationError(f"File exceeds the maximum allowed size of {max_mb} MB.")

    display_name, safe_s3_name = sanitize_filename(uploaded_file.name)
    extension = extract_extension(display_name)

    if extension in FORBIDDEN_EXTENSIONS:
        raise ValidationError(f"Files with '.{extension}' extension are not permitted for security reasons.")
    if extension and extension not in ALLOWED_EXTENSIONS:
        raise ValidationError(f"File type '.{extension}' is not supported.")

    mime_type = resolve_mime_type(display_name, getattr(uploaded_file, "content_type", None))
    category = categorize_file(extension, mime_type)

    # Verify raster images with Pillow to prevent spoofed image uploads
    if extension in RASTER_VERIFY_EXTENSIONS:
        try:
            uploaded_file.seek(0)
            with Image.open(uploaded_file) as img:
                img.verify()
            uploaded_file.seek(0)
        except (UnidentifiedImageError, OSError) as exc:
            raise ValidationError("Uploaded image file appears corrupted or invalid.") from exc

    # Compute SHA-256 checksum
    hasher = hashlib.sha256()
    uploaded_file.seek(0)
    for chunk in iter(lambda: uploaded_file.read(65536), b""):
        hasher.update(chunk)
    uploaded_file.seek(0)

    return {
        "display_name": display_name,
        "safe_s3_name": safe_s3_name,
        "size_bytes": size_bytes,
        "extension": extension,
        "mime_type": mime_type,
        "category": category,
        "checksum_sha256": hasher.hexdigest(),
    }
