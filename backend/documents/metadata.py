
import re
from datetime import date


# Convert Hindi numerals into English numerals.
DEVANAGARI_DIGITS = str.maketrans(
    "०१२३४५६७८९",
    "0123456789",
)


# Issue date labels.
ISSUE_KEYWORDS = re.compile(
    r"date\s+of\s+issue"
    r"|issue(?:d)?\s+date"
    r"|issued\s+on"
    r"|date\s+of\s+issuance"
    r"|जारी\s*(?:करने\s*की)?\s*(?:तिथि|तारीख)"
    r"|निर्गमन\s*(?:दिनांक|तिथि)",
    re.IGNORECASE,
)


# Expiry date labels.
EXPIRY_KEYWORDS = re.compile(
    r"date\s+of\s+expiry"
    r"|expiry\s+date"
    r"|expires?\s+on"
    r"|valid\s+(?:until|upto|up\s+to|till)"
    r"|वैधता\s*(?:की)?\s*(?:समाप्ति|अंतिम)?\s*(?:तिथि|तारीख)?"
    r"|समाप्ति\s*(?:तिथि|तारीख)",
    re.IGNORECASE,
)


# Indian DD/MM/YYYY or DD/MM/YY format,
# followed by international YYYY/MM/DD format.
NUMERIC_DATE = re.compile(
    r"(?<!\d)"
    r"(?P<day_dmy>0?[1-9]|[12]\d|3[01])"
    r"[-/.]"
    r"(?P<month_dmy>0?[1-9]|1[0-2])"
    r"[-/.]"
    r"(?P<year_dmy>19\d{2}|20\d{2}|21\d{2}|\d{2})"
    r"(?!\d)"
    r"|"
    r"(?<!\d)"
    r"(?P<year>19\d{2}|20\d{2}|21\d{2})"
    r"[-/.]"
    r"(?P<month>0?[1-9]|1[0-2])"
    r"[-/.]"
    r"(?P<day>0?[1-9]|[12]\d|3[01])"
    r"(?!\d)"
)


# English month names.
MONTHS = {
    "jan": 1, "january": 1,
    "feb": 2, "february": 2,
    "mar": 3, "march": 3,
    "apr": 4, "april": 4,
    "may": 5,
    "jun": 6, "june": 6,
    "jul": 7, "july": 7,
    "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10,
    "nov": 11, "november": 11,
    "dec": 12, "december": 12,
}


MONTH_PATTERN = re.compile(
    r"(?<!\w)"
    r"(?P<day>0?[1-9]|[12]\d|3[01])"
    r"\s+"
    r"(?P<month>"
    + "|".join(sorted(MONTHS, key=len, reverse=True))
    + r")"
    r"\s*,?\s*"
    r"(?P<year>19\d{2}|20\d{2}|21\d{2})"
    r"(?!\d)",
    re.IGNORECASE,
)


def normalize_year(year):
    """
    Convert two-digit years into four-digit years.

    00-69 -> 2000-2069
    70-99 -> 1970-1999
    """

    year = int(year)

    if year < 100:
        return 2000 + year if year <= 69 else 1900 + year

    return year


def parse_date_from_text(text):
    """
    Parse common date formats.

    Numeric dates are interpreted using the Indian
    DD/MM/YYYY convention, unless in YYYY/MM/DD format.
    """

    text = text.translate(DEVANAGARI_DIGITS)

    # First check numeric dates.
    for match in NUMERIC_DATE.finditer(text):
        groups = match.groupdict()

        try:
            if groups.get("year"):
                year = normalize_year(groups["year"])
                month = int(groups["month"])
                day = int(groups["day"])

            else:
                day = int(groups["day_dmy"])
                month = int(groups["month_dmy"])
                year = normalize_year(groups["year_dmy"])

            return date(year, month, day).isoformat()

        except ValueError:
            continue

    # Then check dates containing English month names.
    for match in MONTH_PATTERN.finditer(text):
        try:
            day = int(match.group("day"))
            month = MONTHS[match.group("month").lower()]
            year = int(match.group("year"))

            return date(year, month, day).isoformat()

        except ValueError:
            continue

    return None


def find_labelled_date(text, keyword_pattern):
    """
    Find a date near an issue-date or expiry-date label.
    Only text following the matching label is considered.
    """

    text = text.translate(DEVANAGARI_DIGITS)

    for match in keyword_pattern.finditer(text):
        start = match.end()

        # Keep the search window short to avoid accidentally
        # picking a date belonging to another field.
        end = min(start + 100, len(text))

        following_text = text[start:end]

        # Stop at another recognized date label.
        next_labels = [
            ISSUE_KEYWORDS.search(following_text),
            EXPIRY_KEYWORDS.search(following_text),
        ]

        next_labels = [
            label for label in next_labels
            if label is not None
        ]

        if next_labels:
            nearest_label = min(
                label.start() for label in next_labels
            )

            following_text = following_text[:nearest_label]

        extracted_date = parse_date_from_text(
            following_text
        )

        if extracted_date:
            return {
                "value": extracted_date,
                "label": match.group(0),
                "confidence": "labelled",
            }

    return None


def extract_date_suggestions(text):
    """
    Return possible issue and expiry dates.
    This function does not save anything to the database.
    """

    return {
        "issue_date": find_labelled_date(
            text,
            ISSUE_KEYWORDS,
        ),
        "expiry_date": find_labelled_date(
            text,
            EXPIRY_KEYWORDS,
        ),
    }
