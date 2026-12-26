from pathlib import Path

import cv2
import numpy as np
import pymupdf
import pytesseract


MAX_PDF_PAGES = 5
OCR_LANGUAGES = "eng+hin"
OCR_CONFIG = "--oem 1 --psm 6"
OCR_TIMEOUT = 15


class DocumentOCRException(Exception):
    """Raised when a document cannot be processed by OCR."""


def preprocess_image(image):
    """
    Convert an image to grayscale, resize small images,
    and apply thresholding to improve OCR readability.
    """

    if image is None:
        raise DocumentOCRException(
            "Unable to read the document image."
        )

    if len(image.shape) == 3:
        gray = cv2.cvtColor(
            image,
            cv2.COLOR_BGR2GRAY,
        )
    else:
        gray = image

    height, width = gray.shape[:2]

    if max(height, width) < 1800:
        scale = 1800 / max(height, width)

        gray = cv2.resize(
            gray,
            None,
            fx=scale,
            fy=scale,
            interpolation=cv2.INTER_CUBIC,
        )

    gray = cv2.medianBlur(gray, 3)

    processed = cv2.threshold(
        gray,
        0,
        255,
        cv2.THRESH_BINARY + cv2.THRESH_OTSU,
    )[1]

    return processed


def run_tesseract(image):
    """Extract text from a processed image."""

    try:
        return pytesseract.image_to_string(
            image,
            lang=OCR_LANGUAGES,
            config=OCR_CONFIG,
            timeout=OCR_TIMEOUT,
        ).strip()

    except pytesseract.TesseractNotFoundError as error:
        raise DocumentOCRException(
            "Tesseract OCR engine is not installed."
        ) from error

    except pytesseract.TesseractError as error:
        raise DocumentOCRException(
            "Tesseract could not process this document."
        ) from error

    except RuntimeError as error:
        raise DocumentOCRException(
            "OCR processing timed out."
        ) from error


def extract_image_text(file_bytes):
    """Extract text from a JPG, JPEG, or PNG document."""

    image_array = np.frombuffer(
        file_bytes,
        dtype=np.uint8,
    )

    image = cv2.imdecode(
        image_array,
        cv2.IMREAD_COLOR,
    )

    if image is None:
        raise DocumentOCRException(
            "The uploaded image could not be decoded."
        )

    processed_image = preprocess_image(image)

    extracted_text = run_tesseract(
        processed_image
    )

    return {
        "text": extracted_text,
        "pages_processed": 1,
        "total_pages": 1,
        "truncated": False,
    }


def extract_pdf_text(file_bytes):
    """
    Extract existing PDF text first.
    Run OCR on pages that contain little or no extractable text.
    Process a maximum of five pages per request.
    """

    extracted_pages = []

    try:
        with pymupdf.open(
            stream=file_bytes,
            filetype="pdf",
        ) as pdf:

            total_pages = len(pdf)
            pages_to_process = min(
                total_pages,
                MAX_PDF_PAGES,
            )

            if total_pages == 0:
                raise DocumentOCRException(
                    "The PDF does not contain any pages."
                )

            for page_index in range(pages_to_process):
                page = pdf.load_page(page_index)

                page_text = page.get_text("text").strip()

                # Use OCR for scanned pages or pages
                # with very little extractable text.
                if len(page_text) < 40:
                    pixmap = page.get_pixmap(
                        matrix=pymupdf.Matrix(2, 2),
                        alpha=False,
                    )

                    image_array = np.frombuffer(
                        pixmap.samples,
                        dtype=np.uint8,
                    ).reshape(
                        pixmap.height,
                        pixmap.width,
                        pixmap.n,
                    )

                    if pixmap.n == 3:
                        gray_image = cv2.cvtColor(
                            image_array,
                            cv2.COLOR_RGB2GRAY,
                        )
                    else:
                        gray_image = image_array

                    processed_image = preprocess_image(
                        gray_image
                    )

                    ocr_text = run_tesseract(
                        processed_image
                    )

                    if ocr_text:
                        page_text = ocr_text

                if page_text:
                    extracted_pages.append(
                        f"--- Page {page_index + 1} ---\n"
                        f"{page_text}"
                    )

            return {
                "text": "\n\n".join(extracted_pages),
                "pages_processed": pages_to_process,
                "total_pages": total_pages,
                "truncated": total_pages > MAX_PDF_PAGES,
            }

    except DocumentOCRException:
        raise

    except Exception as error:
        raise DocumentOCRException(
            "The PDF could not be read or processed."
        ) from error


def extract_document_text(document):
    """
    Read an existing Document file and extract its text.
    This function does not modify the document or database.
    """

    filename = (
        document.original_filename
        or document.file.name
    )

    extension = Path(filename).suffix.lower()

    try:
        with document.file.open("rb") as file:
            file_bytes = file.read()

    except (OSError, ValueError) as error:
        raise DocumentOCRException(
            "The stored document file is unavailable."
        ) from error

    if not file_bytes:
        raise DocumentOCRException(
            "The document file is empty."
        )

    if extension == ".pdf":
        result = extract_pdf_text(file_bytes)
        document_type = "pdf"

    elif extension in {".jpg", ".jpeg", ".png"}:
        result = extract_image_text(file_bytes)
        document_type = "image"

    else:
        raise DocumentOCRException(
            "This document format is not supported for OCR."
        )

    return {
        "document_id": str(document.id),
        "document_type": document_type,
        **result,
    }
