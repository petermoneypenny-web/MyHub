#!/usr/bin/env python3
"""
House Hunt AI Agent for MyHub
-----------------------------
Automated daily UK property trawler that ingests unseen listings from
IMAP email alerts (Rightmove / Zoopla / OnTheMarket) or Apify, evaluates
each property against house_agent/config.json via a self-hosted FreeLLMAPI
OpenAI-compatible proxy, merges scored results into data/houses.json,
optionally commits & pushes to GitHub Pages, and optionally sends a
Telegram morning summary.
"""

from __future__ import annotations

import argparse
import base64
import email
import hashlib
import html
import imaplib
import json
import logging
import os
import re
import signal
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from email.header import decode_header
from email.message import Message
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse, urlunparse

import requests
import schedule
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from openai import OpenAI
from pydantic import BaseModel, Field, field_validator

# ---------------------------------------------------------------------------
# Logging & Paths
# ---------------------------------------------------------------------------

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("house_agent")

SCRIPT_DIR = Path(__file__).resolve().parent
load_dotenv(SCRIPT_DIR / ".env")

DEFAULT_REPO_DIR = SCRIPT_DIR.parent
REPO_DIR = Path(os.getenv("REPO_DIR", str(DEFAULT_REPO_DIR))).resolve()
CONFIG_PATH = Path(os.getenv("CONFIG_PATH", str(SCRIPT_DIR / "config.json"))).resolve()
HOUSES_DATA_PATH = Path(os.getenv("HOUSES_DATA_PATH", str(REPO_DIR / "data" / "houses.json"))).resolve()

# ---------------------------------------------------------------------------
# Constants & Regexes
# ---------------------------------------------------------------------------

PORTAL_SENDER_KEYWORDS = ("rightmove", "zoopla", "onthemarket", "otm")
UK_POSTCODE_RE = re.compile(r"\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b", re.IGNORECASE)
UK_OUTCODE_RE = re.compile(r"\b([A-Z]{1,2}\d[A-Z\d]?)\b")
PRICE_GBP_RE = re.compile(r"£\s*([\d,]{4,10})")
BEDS_RE = re.compile(r"\b(\d{1,2})\s*(?:bed(?:room)?s?)\b", re.IGNORECASE)
BATHS_RE = re.compile(r"\b(\d{1,2})\s*(?:bath(?:room)?s?)\b", re.IGNORECASE)

PROPERTY_TYPE_PATTERNS: List[Tuple[str, re.Pattern[str]]] = [
    ("Detached", re.compile(r"\bdetached\b(?!.*semi)", re.IGNORECASE)),
    ("Semi-Detached", re.compile(r"\bsemi[-\s]?detached\b", re.IGNORECASE)),
    ("Terraced", re.compile(r"\b(?:end|mid|link)?\s*terraced?\b", re.IGNORECASE)),
    ("Bungalow", re.compile(r"\bbungalow\b", re.IGNORECASE)),
    ("Flat / Apartment", re.compile(r"\b(?:flat|apartment|maisonette)\b", re.IGNORECASE)),
    ("Cottage", re.compile(r"\bcottage\b", re.IGNORECASE)),
    ("Townhouse", re.compile(r"\btown\s?house\b", re.IGNORECASE)),
]

RIGHTMOVE_URL_RE = re.compile(
    r"https?://(?:www\.)?rightmove\.co\.uk/properties/(\d+)(?:[^\s\"'<>]*)", re.IGNORECASE
)
ZOOPLA_URL_RE = re.compile(
    r"https?://(?:www\.)?zoopla\.co\.uk/for-sale/details/(\d+)(?:[^\s\"'<>]*)", re.IGNORECASE
)
OTM_URL_RE = re.compile(
    r"https?://(?:www\.)?onthemarket\.com/details/(\d+)(?:[^\s\"'<>]*)", re.IGNORECASE
)

STOP_REQUESTED = False


def _handle_stop_signal(signum: int, _frame: Any) -> None:
    global STOP_REQUESTED
    logger.info("Received signal %s; shutting down gracefully...", signum)
    STOP_REQUESTED = True


# ---------------------------------------------------------------------------
# Data Models
# ---------------------------------------------------------------------------


class SearchConfig(BaseModel):
    locations: List[str] = Field(default_factory=list)
    radius_miles: float = 5
    min_price: int = 0
    max_price: int = 1000000
    min_bedrooms: int = 1
    must_haves: List[str] = Field(default_factory=list)
    deal_breakers: List[str] = Field(default_factory=list)


class PropertyCandidate(BaseModel):
    id: str
    portal: str = "Unknown"
    title: str
    address: str = ""
    postcode: str = ""
    price: int = 0
    bedrooms: Optional[int] = None
    bathrooms: Optional[int] = None
    property_type: str = "House"
    url: str
    image_url: str = ""
    description: str = ""


class AIScoreResult(BaseModel):
    score: int = Field(ge=1, le=10)
    summary: str
    pros: List[str] = Field(default_factory=list)
    red_flags: List[str] = Field(default_factory=list)

    @field_validator("score", mode="before")
    @classmethod
    def coerce_score(cls, v: Any) -> int:
        if isinstance(v, str):
            match = re.search(r"\d+", v)
            if not match:
                raise ValueError(f"Invalid score value: {v!r}")
            v = int(match.group(0))
        elif isinstance(v, float):
            v = round(v)
        iv = int(v)
        return max(1, min(10, iv))

    @field_validator("summary", mode="before")
    @classmethod
    def clean_summary(cls, v: Any) -> str:
        text = str(v or "").strip()
        return text or "No summary provided by AI."

    @field_validator("pros", "red_flags", mode="before")
    @classmethod
    def clean_string_list(cls, v: Any) -> List[str]:
        if not v:
            return []
        if isinstance(v, str):
            return [v.strip()] if v.strip() else []
        if isinstance(v, list):
            return [str(item).strip() for item in v if str(item).strip()][:8]
        return []


# ---------------------------------------------------------------------------
# Utility Helpers
# ---------------------------------------------------------------------------


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def utc_today_str() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def env_bool(name: str, default: bool = False) -> bool:
    val = os.getenv(name)
    if val is None:
        return default
    return val.strip().lower() in ("1", "true", "yes", "on")


def normalize_text(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (value or "").lower()).strip()


def canonicalize_url(raw_url: str) -> str:
    cleaned = raw_url.strip().rstrip(").,;\"'")
    parsed = urlparse(cleaned)
    return urlunparse((parsed.scheme.lower() or "https", parsed.netloc.lower(), parsed.path, "", "", ""))


def compute_dedupe_hash(postcode: str, price: int, address: str) -> str:
    norm_postcode = re.sub(r"\s+", "", (postcode or "").lower())
    norm_address = normalize_text(address)
    payload = f"{norm_postcode}|{int(price or 0)}|{norm_address}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]


def load_search_config(path: Path = CONFIG_PATH) -> SearchConfig:
    if not path.exists():
        raise FileNotFoundError(f"Search config not found: {path}")
    with path.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    return SearchConfig.model_validate(data)


def load_houses_store(path: Path = HOUSES_DATA_PATH) -> Dict[str, Any]:
    if not path.exists():
        return {
            "last_run": None,
            "last_run_mode": None,
            "total_tracked": 0,
            "new_high_scoring_today": 0,
            "properties": [],
        }
    with path.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    if not isinstance(data, dict):
        raise ValueError(f"Invalid format in {path}; expected JSON object.")
    data.setdefault("properties", [])
    return data


def save_houses_store_atomic(data: Dict[str, Any], path: Path = HOUSES_DATA_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".houses_", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(data, fh, indent=2, ensure_ascii=False)
            fh.write("\n")
        os.replace(tmp_name, path)
    except Exception:
        if os.path.exists(tmp_name):
            os.unlink(tmp_name)
        raise


def parse_price_int(text: str) -> int:
    match = PRICE_GBP_RE.search(text or "")
    if not match:
        return 0
    try:
        return int(match.group(1).replace(",", ""))
    except ValueError:
        return 0


def infer_property_type(text: str) -> str:
    for label, pattern in PROPERTY_TYPE_PATTERNS:
        if pattern.search(text or ""):
            return label
    return "House"


def infer_postcode(text: str) -> str:
    full_match = UK_POSTCODE_RE.search(text or "")
    if full_match:
        return re.sub(r"\s+", " ", full_match.group(1).upper()).strip()
    out_match = UK_OUTCODE_RE.search(text or "")
    if out_match:
        return out_match.group(1).upper()
    return ""


def decode_mime_header(raw_header: Optional[str]) -> str:
    if not raw_header:
        return ""
    parts = decode_header(raw_header)
    decoded: List[str] = []
    for content, charset in parts:
        if isinstance(content, bytes):
            decoded.append(content.decode(charset or "utf-8", errors="replace"))
        else:
            decoded.append(str(content))
    return "".join(decoded)


# ---------------------------------------------------------------------------
# Ingestion Mode 1: IMAP Email Alerts (Default, zero bot-blocking)
# ---------------------------------------------------------------------------


def extract_email_bodies(msg: Message) -> Tuple[str, str]:
    plain_parts: List[str] = []
    html_parts: List[str] = []

    if msg.is_multipart():
        for part in msg.walk():
            disposition = str(part.get("Content-Disposition", "")).lower()
            if "attachment" in disposition:
                continue
            ctype = part.get_content_type()
            payload = part.get_payload(decode=True)
            if payload is None:
                continue
            charset = part.get_content_charset() or "utf-8"
            text = payload.decode(charset, errors="replace")
            if ctype == "text/plain":
                plain_parts.append(text)
            elif ctype == "text/html":
                html_parts.append(text)
    else:
        payload = msg.get_payload(decode=True)
        if payload is not None:
            charset = msg.get_content_charset() or "utf-8"
            text = payload.decode(charset, errors="replace")
            if msg.get_content_type() == "text/html":
                html_parts.append(text)
            else:
                plain_parts.append(text)

    return "\n".join(plain_parts), "\n".join(html_parts)


def identify_portal_listing(url: str) -> Optional[Tuple[str, str, str]]:
    """Return (property_id, portal_name, canonical_url) if URL is a known UK portal listing."""
    for regex, prefix, portal in (
        (RIGHTMOVE_URL_RE, "rm", "Rightmove"),
        (ZOOPLA_URL_RE, "zp", "Zoopla"),
        (OTM_URL_RE, "otm", "OnTheMarket"),
    ):
        match = regex.search(url)
        if match:
            listing_id = match.group(1)
            canon = canonicalize_url(match.group(0))
            return f"{prefix}-{listing_id}", portal, canon
    return None


def parse_candidates_from_email(subject: str, plain_text: str, html_text: str) -> List[PropertyCandidate]:
    found: Dict[str, PropertyCandidate] = {}

    # 1. HTML anchor + container extraction (richer snippets & thumbnails)
    if html_text:
        soup = BeautifulSoup(html_text, "html.parser")
        for anchor in soup.find_all("a", href=True):
            href = str(anchor["href"])
            portal_info = identify_portal_listing(href)
            if not portal_info:
                continue
            prop_id, portal, canon_url = portal_info
            if prop_id in found:
                continue

            # Walk up a couple of table/div levels to grab the alert card snippet
            container = anchor
            for _ in range(3):
                parent = container.parent
                if parent is None or parent.name in ("body", "html"):
                    break
                text_len = len(parent.get_text(" ", strip=True))
                if 80 <= text_len <= 900:
                    container = parent
                    break
                container = parent

            snippet = re.sub(r"\s+", " ", container.get_text(" ", strip=True))[:700]
            link_text = re.sub(r"\s+", " ", anchor.get_text(" ", strip=True))

            image_url = ""
            img_tag = container.find("img", src=True)
            if img_tag:
                candidate_src = str(img_tag["src"]).strip()
                if candidate_src.startswith(("http://", "https://")) and "pixel" not in candidate_src.lower():
                    image_url = candidate_src

            price = parse_price_int(snippet)
            beds_match = BEDS_RE.search(snippet)
            baths_match = BATHS_RE.search(snippet)
            postcode = infer_postcode(snippet) or infer_postcode(subject)
            prop_type = infer_property_type(snippet)

            title = link_text if 6 <= len(link_text) <= 100 else f"{portal} listing ({prop_id})"
            address = title if not title.startswith(portal) else (postcode or subject[:80])

            found[prop_id] = PropertyCandidate(
                id=prop_id,
                portal=portal,
                title=title,
                address=address,
                postcode=postcode,
                price=price,
                bedrooms=int(beds_match.group(1)) if beds_match else None,
                bathrooms=int(baths_match.group(1)) if baths_match else None,
                property_type=prop_type,
                url=canon_url,
                image_url=image_url,
                description=snippet or f"Alert email: {subject}",
            )

    # 2. Fallback plain-text URL scan
    combined_text = f"{plain_text}\n{html_text}"
    for regex in (RIGHTMOVE_URL_RE, ZOOPLA_URL_RE, OTM_URL_RE):
        for match in regex.finditer(combined_text):
            portal_info = identify_portal_listing(match.group(0))
            if not portal_info:
                continue
            prop_id, portal, canon_url = portal_info
            if prop_id in found:
                continue
            start = max(0, match.start() - 250)
            end = min(len(combined_text), match.end() + 250)
            window = re.sub(r"<[^>]+>", " ", combined_text[start:end])
            window = re.sub(r"\s+", " ", window).strip()[:600]
            beds_match = BEDS_RE.search(window)
            baths_match = BATHS_RE.search(window)
            postcode = infer_postcode(window) or infer_postcode(subject)

            found[prop_id] = PropertyCandidate(
                id=prop_id,
                portal=portal,
                title=f"{portal} listing ({prop_id})",
                address=postcode or subject[:80],
                postcode=postcode,
                price=parse_price_int(window),
                bedrooms=int(beds_match.group(1)) if beds_match else None,
                bathrooms=int(baths_match.group(1)) if baths_match else None,
                property_type=infer_property_type(window),
                url=canon_url,
                image_url="",
                description=window or f"Alert email: {subject}",
            )

    return list(found.values())


def fetch_imap_candidates() -> List[PropertyCandidate]:
    host = os.getenv("IMAP_HOST", "").strip()
    port = int(os.getenv("IMAP_PORT", "993"))
    user = os.getenv("IMAP_USER", "").strip()
    password = os.getenv("IMAP_PASSWORD", "").strip()
    folder = os.getenv("IMAP_FOLDER", "INBOX").strip()
    unseen_only = env_bool("IMAP_SEARCH_UNSEEN_ONLY", True)
    mark_seen = env_bool("IMAP_MARK_SEEN", False)
    max_emails = int(os.getenv("IMAP_MAX_EMAILS", "25"))

    if not host or not user or not password:
        logger.warning(
            "IMAP credentials missing (IMAP_HOST/IMAP_USER/IMAP_PASSWORD). Skipping IMAP ingestion."
        )
        return []

    candidates: List[PropertyCandidate] = []
    seen_ids: set[str] = set()
    criteria = "UNSEEN" if unseen_only else "ALL"

    logger.info("Connecting to IMAP %s:%s (%s, folder=%s)...", host, port, criteria, folder)
    mail = imaplib.IMAP4_SSL(host, port)
    try:
        mail.login(user, password)
        status, _ = mail.select(folder, readonly=not mark_seen)
        if status != "OK":
            raise RuntimeError(f"Failed to select IMAP folder {folder!r}")

        status, msg_nums = mail.search(None, criteria)
        if status != "OK" or not msg_nums or not msg_nums[0]:
            logger.info("No matching emails found in %s (%s).", folder, criteria)
            return []

        ids = msg_nums[0].split()
        # Process the most recent messages first up to IMAP_MAX_EMAILS
        ids_to_scan = ids[-max_emails:]
        logger.info("Scanning %d email(s) out of %d matching message(s).", len(ids_to_scan), len(ids))

        for msg_id in reversed(ids_to_scan):
            status, payload = mail.fetch(msg_id, "(RFC822)")
            if status != "OK" or not payload or not isinstance(payload[0], tuple):
                continue
            raw_bytes = payload[0][1]
            msg = email.message_from_bytes(raw_bytes)
            sender = decode_mime_header(msg.get("From", "")).lower()
            subject = decode_mime_header(msg.get("Subject", ""))

            haystack = f"{sender} {subject.lower()}"
            if not any(kw in haystack for kw in PORTAL_SENDER_KEYWORDS):
                continue

            plain_text, html_text = extract_email_bodies(msg)
            parsed = parse_candidates_from_email(subject, plain_text, html_text)
            if parsed:
                logger.info("Extracted %d listing(s) from email: %s", len(parsed), subject[:80])
                for item in parsed:
                    if item.id not in seen_ids:
                        seen_ids.add(item.id)
                        candidates.append(item)
                if mark_seen:
                    mail.store(msg_id, "+FLAGS", "\\Seen")
    finally:
        try:
            mail.close()
        except Exception:
            pass
        try:
            mail.logout()
        except Exception:
            pass

    return candidates


# ---------------------------------------------------------------------------
# Ingestion Mode 2: Apify API (Optional)
# ---------------------------------------------------------------------------


def _parse_apify_int(value: Any) -> Optional[int]:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return int(value)
    match = re.search(r"\d+", str(value).replace(",", ""))
    return int(match.group(0)) if match else None


def fetch_apify_candidates(config: SearchConfig) -> List[PropertyCandidate]:
    token = os.getenv("APIFY_API_TOKEN", "").strip()
    actor_id = os.getenv("APIFY_ACTOR_ID", "").strip()
    timeout_s = int(os.getenv("APIFY_TIMEOUT_SECONDS", "120"))

    if not token or not actor_id:
        logger.warning("APIFY_API_TOKEN or APIFY_ACTOR_ID not set. Skipping Apify ingestion.")
        return []

    actor_slug = actor_id.replace("/", "~")
    endpoint = f"https://api.apify.com/v2/acts/{actor_slug}/run-sync-get-dataset-items"
    payload = {
        "searchLocation": config.locations[0] if config.locations else "Baldock",
        "channel": "BUY",
        "radius": f"{float(config.radius_miles):.1f}",
        "minPrice": config.min_price,
        "maxPrice": config.max_price,
        "minBedrooms": config.min_bedrooms,
        "maxResults": 25,
        "includeDetails": True,
    }

    logger.info("Calling Apify actor %s...", actor_id)
    resp = requests.post(
        endpoint,
        params={"token": token, "clean": "true"},
        json=payload,
        timeout=timeout_s,
    )
    resp.raise_for_status()
    items = resp.json()
    if not isinstance(items, list):
        logger.warning("Unexpected Apify response format (expected list).")
        return []

    candidates: List[PropertyCandidate] = []
    for raw in items:
        if not isinstance(raw, dict):
            continue
        url = str(raw.get("url") or raw.get("link") or "").strip()
        if not url:
            continue
        portal_info = identify_portal_listing(url)
        if portal_info:
            prop_id, portal, canon_url = portal_info
        else:
            raw_id = str(raw.get("id") or hashlib.sha256(url.encode("utf-8")).hexdigest()[:12])
            prop_id = f"apify-{raw_id}"
            portal = str(raw.get("portal") or raw.get("source") or "Apify")
            canon_url = canonicalize_url(url)

        price = _parse_apify_int(raw.get("price") or raw.get("displayPrice")) or 0
        address = str(raw.get("address") or raw.get("displayAddress") or raw.get("location") or "").strip()
        description = str(raw.get("description") or raw.get("summary") or raw.get("title") or "").strip()
        postcode = str(raw.get("postcode") or "").strip().upper() or infer_postcode(f"{address} {description}")
        image_url = str(
            raw.get("imageUrl")
            or raw.get("image")
            or raw.get("thumbnail")
            or (raw.get("images")[0] if isinstance(raw.get("images"), list) and raw.get("images") else "")
            or ""
        ).strip()

        candidates.append(
            PropertyCandidate(
                id=prop_id,
                portal=portal,
                title=str(raw.get("title") or address or f"{portal} listing"),
                address=address or postcode,
                postcode=postcode,
                price=price,
                bedrooms=_parse_apify_int(raw.get("bedrooms") or raw.get("beds")),
                bathrooms=_parse_apify_int(raw.get("bathrooms") or raw.get("baths")),
                property_type=str(raw.get("propertyType") or infer_property_type(description)),
                url=canon_url,
                image_url=image_url,
                description=description[:1200],
            )
        )

    logger.info("Fetched %d candidate(s) from Apify.", len(candidates))
    return candidates


# ---------------------------------------------------------------------------
# Ingestion Mode 3: Mock Mode (--mock)
# ---------------------------------------------------------------------------


def get_mock_candidates() -> List[PropertyCandidate]:
    return [
        PropertyCandidate(
            id="rm-99100421",
            portal="Rightmove",
            title="4 Bed Detached House with Double Garage",
            address="18 Comiston Springs Avenue, Edinburgh",
            postcode="EH10 6PE",
            price=435000,
            bedrooms=4,
            bathrooms=2,
            property_type="Detached",
            url="https://www.rightmove.co.uk/properties/99100421",
            image_url="",
            description=(
                "Spacious 4-bedroom detached family home in a quiet cul-de-sac in EH10. "
                "Features a large detached double garage with inspection pit and power (ideal workshop), "
                "block-paved driveway for 3 cars, enclosed west-facing rear garden, modern Worcester Bosch "
                "combi boiler, EPC rating C, and offered with no onward chain."
            ),
        ),
        PropertyCandidate(
            id="zp-88201554",
            portal="Zoopla",
            title="3 Bed Semi-Detached Home on Quiet Crescent",
            address="42 Pentland Drive, Currie",
            postcode="EH14 5NA",
            price=329000,
            bedrooms=3,
            bathrooms=1,
            property_type="Semi-Detached",
            url="https://www.zoopla.co.uk/for-sale/details/88201554",
            image_url="",
            description=(
                "Well-presented 3-bed semi-detached house near local schools and bus routes. "
                "Single integral garage, two-car driveway, south-facing lawned garden, EPC band C. "
                "Small vendor chain (seller already viewing onward property)."
            ),
        ),
        PropertyCandidate(
            id="otm-77309812",
            portal="OnTheMarket",
            title="3 Bed Terraced House Near A701",
            address="91 Straiton Road, Loanhead",
            postcode="EH20 9NQ",
            price=285000,
            bedrooms=3,
            bathrooms=1,
            property_type="Terraced",
            url="https://www.onthemarket.com/details/77309812/",
            image_url="",
            description=(
                "Modernised 3-bedroom mid-terrace fronting directly onto the busy A701 main road. "
                "On-street parking only, compact north-facing courtyard, EPC band D, and shared factor fee "
                "for communal grounds."
            ),
        ),
        # Deliberate duplicate matching one seed record (by postcode + price + address hash)
        PropertyCandidate(
            id="zp-duplicate-test",
            portal="Zoopla",
            title="3 Bed Detached Bungalow",
            address="14 Buckstone Terrace, Edinburgh",
            postcode="EH10 6PZ",
            price=425000,
            bedrooms=3,
            bathrooms=2,
            property_type="Bungalow",
            url="https://www.zoopla.co.uk/for-sale/details/00000001",
            image_url="",
            description="Duplicate listing check.",
        ),
    ]


# ---------------------------------------------------------------------------
# LLM Scoring via Local FreeLLMAPI (OpenAI-Compatible SDK)
# ---------------------------------------------------------------------------


def build_llm_client() -> Tuple[OpenAI, str]:
    base_url = os.getenv("LLM_BASE_URL", "http://192.168.0.217:3001/v1").strip()
    api_key = os.getenv("LLM_API_KEY", "not-needed").strip() or "not-needed"
    model = os.getenv("LLM_MODEL", "auto").strip() or "auto"
    timeout_s = float(os.getenv("LLM_TIMEOUT_SECONDS", "90"))
    client = OpenAI(base_url=base_url, api_key=api_key, timeout=timeout_s)
    return client, model


def extract_json_object(raw_text: str) -> Dict[str, Any]:
    """Defensively strip markdown fences or extra prose and parse the first JSON object."""
    text = (raw_text or "").strip()
    # Strip markdown code fences if present
    text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\s*```$", "", text)
    text = text.strip()

    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    # Fallback: locate the first balanced JSON object inside surrounding text
    start = text.find("{")
    while start != -1:
        depth = 0
        in_string = False
        escape = False
        for i in range(start, len(text)):
            ch = text[i]
            if escape:
                escape = False
                continue
            if ch == "\\" and in_string:
                escape = True
                continue
            if ch == '"':
                in_string = not in_string
                continue
            if not in_string:
                if ch == "{":
                    depth += 1
                elif ch == "}":
                    depth -= 1
                    if depth == 0:
                        snippet = text[start : i + 1]
                        try:
                            parsed = json.loads(snippet)
                            if isinstance(parsed, dict):
                                return parsed
                        except json.JSONDecodeError:
                            break
        start = text.find("{", start + 1)

    raise ValueError(f"Could not extract valid JSON object from LLM response: {raw_text[:300]!r}")


def score_listing(
    client: OpenAI,
    model: str,
    candidate: PropertyCandidate,
    config: SearchConfig,
) -> AIScoreResult:
    system_prompt = (
        "You are a sharp, pragmatic UK property-buying analyst. "
        "Evaluate the candidate property strictly against the buyer's search criteria, "
        "must-haves, and deal-breakers. "
        "Respond ONLY with a valid JSON object matching this exact schema (no markdown, no extra text):\n"
        '{"score": <integer 1-10>, "summary": "<concise 1-2 sentence verdict>", '
        '"pros": ["<short bullet>", ...], "red_flags": ["<short bullet>", ...]}'
    )

    user_prompt = json.dumps(
        {
            "buyer_criteria": {
                "target_locations": config.locations,
                "radius_miles": config.radius_miles,
                "price_range_gbp": [config.min_price, config.max_price],
                "min_bedrooms": config.min_bedrooms,
                "must_haves": config.must_haves,
                "deal_breakers": config.deal_breakers,
            },
            "listing": {
                "portal": candidate.portal,
                "title": candidate.title,
                "address": candidate.address,
                "postcode": candidate.postcode,
                "price_gbp": candidate.price,
                "bedrooms": candidate.bedrooms,
                "bathrooms": candidate.bathrooms,
                "property_type": candidate.property_type,
                "description": candidate.description,
                "url": candidate.url,
            },
        },
        indent=2,
    )

    last_error: Optional[Exception] = None
    for attempt in range(1, 3):
        try:
            response = client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.2,
            )
            content = response.choices[0].message.content or ""
            parsed = extract_json_object(content)
            return AIScoreResult.model_validate(parsed)
        except Exception as exc:
            last_error = exc
            logger.warning(
                "LLM scoring attempt %d/2 failed for %s: %s", attempt, candidate.id, exc
            )
            if attempt < 2:
                time.sleep(1.5)

    raise RuntimeError(f"Failed to score {candidate.id} after 2 attempts: {last_error}")


# ---------------------------------------------------------------------------
# Auto Git Sync & Telegram Notification Hook
# ---------------------------------------------------------------------------


def sync_to_github(new_count: int) -> None:
    remote = os.getenv("GIT_REMOTE", "origin").strip() or "origin"
    branch = os.getenv("GIT_BRANCH", "main").strip() or "main"
    author_name = os.getenv("GIT_AUTHOR_NAME", "House Hunt Agent").strip()
    author_email = os.getenv("GIT_AUTHOR_EMAIL", "house-agent@local").strip()
    github_token = os.getenv("GITHUB_TOKEN", "").strip()

    try:
        rel_data_path = str(HOUSES_DATA_PATH.relative_to(REPO_DIR))
    except ValueError:
        logger.warning(
            "HOUSES_DATA_PATH (%s) is outside REPO_DIR (%s); skipping git sync.",
            HOUSES_DATA_PATH,
            REPO_DIR,
        )
        return

    def run_git(args: List[str], use_token_header: bool = False) -> subprocess.CompletedProcess[str]:
        cmd = ["git", "-c", f"safe.directory={REPO_DIR}"]
        if use_token_header and github_token:
            basic = base64.b64encode(f"x-access-token:{github_token}".encode("utf-8")).decode("ascii")
            cmd.extend(["-c", f"http.extraheader=AUTHORIZATION: basic {basic}"])
        cmd.extend(args)
        return subprocess.run(
            cmd,
            cwd=str(REPO_DIR),
            capture_output=True,
            text=True,
            check=False,
        )

    status_res = run_git(["status", "--porcelain", "--", rel_data_path])
    if status_res.returncode != 0:
        logger.error("git status failed: %s", status_res.stderr.strip())
        return
    if not status_res.stdout.strip():
        logger.info("No changes in %s to push to GitHub.", rel_data_path)
        return

    run_git(["add", "--", rel_data_path])
    commit_msg = f"House Hunt: update houses.json (+{new_count} new, {utc_today_str()})"
    commit_res = run_git(
        [
            "-c", f"user.name={author_name}",
            "-c", f"user.email={author_email}",
            "commit", "-m", commit_msg,
        ]
    )
    if commit_res.returncode != 0:
        logger.error("git commit failed: %s", commit_res.stderr.strip() or commit_res.stdout.strip())
        return

    push_res = run_git(["push", remote, branch], use_token_header=bool(github_token))
    if push_res.returncode != 0:
        logger.error("git push failed: %s", push_res.stderr.strip() or push_res.stdout.strip())
        return

    logger.info("Pushed %s to %s/%s.", rel_data_path, remote, branch)


def send_telegram_summary(new_records: List[Dict[str, Any]]) -> None:
    bot_token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    chat_id = os.getenv("TELEGRAM_CHAT_ID", "").strip()
    min_score = int(os.getenv("TELEGRAM_MIN_SCORE", "7"))

    if not bot_token or not chat_id:
        return

    matches = [p for p in new_records if int(p.get("score", 0)) >= min_score]
    if not matches:
        logger.info("No new properties scoring >= %d; skipping Telegram alert.", min_score)
        return

    matches.sort(key=lambda p: int(p.get("score", 0)), reverse=True)
    lines = [
        f"<b>House Hunt Morning Brief ({utc_today_str()})</b>",
        f"Found <b>{len(matches)}</b> new match(es) scoring {min_score}+/10:\n",
    ]
    for prop in matches[:10]:
        price_str = f"£{int(prop.get('price', 0)):,}" if prop.get("price") else "Price TBC"
        title = html.escape(str(prop.get("address") or prop.get("title") or "Listing"))
        postcode = html.escape(str(prop.get("postcode") or ""))
        summary = html.escape(str(prop.get("summary") or ""))
        url = html.escape(str(prop.get("url") or ""))
        lines.append(
            f"• <b>{prop.get('score')}/10</b> — {title} ({postcode}) · {price_str}\n"
            f"  {summary}\n"
            f'  <a href="{url}">View Listing</a>\n'
        )

    endpoint = f"https://api.telegram.org/bot{bot_token}/sendMessage"
    try:
        resp = requests.post(
            endpoint,
            json={
                "chat_id": chat_id,
                "text": "\n".join(lines),
                "parse_mode": "HTML",
                "disable_web_page_preview": True,
            },
            timeout=20,
        )
        resp.raise_for_status()
        logger.info("Sent Telegram summary with %d match(es).", len(matches))
    except Exception as exc:
        logger.error("Failed to send Telegram notification: %s", exc)


# ---------------------------------------------------------------------------
# Core Pipeline Execution
# ---------------------------------------------------------------------------


def run_pipeline(
    mock: bool = False,
    dry_run: bool = False,
    skip_git_push: bool = False,
    skip_telegram: bool = False,
) -> int:
    start_ts = time.monotonic()
    today_utc = utc_today_str()
    run_mode = "mock" if mock else os.getenv("INGEST_MODE", "imap").strip().lower()

    logger.info("Starting House Hunt pipeline (mode=%s, dry_run=%s)...", run_mode, dry_run)
    config = load_search_config(CONFIG_PATH)
    store = load_houses_store(HOUSES_DATA_PATH)
    existing: List[Dict[str, Any]] = list(store.get("properties", []))

    known_ids = {str(p.get("id", "")).strip() for p in existing if p.get("id")}
    known_hashes = {str(p.get("dedupe_hash", "")).strip() for p in existing if p.get("dedupe_hash")}
    for p in existing:
        fallback_hash = compute_dedupe_hash(
            str(p.get("postcode", "")),
            int(p.get("price", 0) or 0),
            str(p.get("address", "")),
        )
        known_hashes.add(fallback_hash)

    # 1. Fetch candidates
    candidates: List[PropertyCandidate] = []
    if mock:
        candidates = get_mock_candidates()
    else:
        if run_mode in ("imap", "both"):
            candidates.extend(fetch_imap_candidates())
        if run_mode in ("apify", "both"):
            candidates.extend(fetch_apify_candidates(config))
        if run_mode not in ("imap", "apify", "both"):
            raise ValueError(f"Unsupported INGEST_MODE={run_mode!r}. Use imap, apify, or both.")

    logger.info("Ingested %d candidate listing(s) before deduplication.", len(candidates))

    # 2. Deduplicate
    unseen: List[Tuple[PropertyCandidate, str]] = []
    skipped_dupes = 0
    for cand in candidates:
        pc_norm = (cand.postcode or "").upper().replace(" ", "")
        addr_norm = (cand.address or "").lower()
        title_norm = (cand.title or "").lower()
        if (
            "stevenage" in addr_norm
            or "stevenage" in title_norm
            or re.match(r"^SG[12](?:\d|$)", pc_norm)
        ):
            logger.info("Skipping excluded area (Stevenage/SG1/SG2): %s (%s)", cand.id, cand.postcode or cand.address)
            continue
        d_hash = compute_dedupe_hash(cand.postcode, cand.price, cand.address)
        if cand.id in known_ids or d_hash in known_hashes:
            skipped_dupes += 1
            continue
        known_ids.add(cand.id)
        known_hashes.add(d_hash)
        unseen.append((cand, d_hash))

    logger.info("Deduplication complete: %d unseen, %d duplicate(s) skipped.", len(unseen), skipped_dupes)

    # 3. Score unseen listings with local FreeLLMAPI
    newly_added: List[Dict[str, Any]] = []
    failed_count = 0

    if unseen:
        client, model = build_llm_client()
        logger.info("Scoring %d unseen listing(s) using LLM model=%r at %s...", len(unseen), model, client.base_url)

        for cand, d_hash in unseen:
            try:
                ai = score_listing(client, model, cand, config)
            except Exception as exc:
                failed_count += 1
                logger.error("Skipping %s (%s): %s", cand.id, cand.title, exc)
                continue

            record: Dict[str, Any] = {
                "id": cand.id,
                "dedupe_hash": d_hash,
                "portal": cand.portal,
                "title": cand.title,
                "address": cand.address,
                "postcode": cand.postcode,
                "price": cand.price,
                "bedrooms": cand.bedrooms,
                "bathrooms": cand.bathrooms,
                "property_type": cand.property_type,
                "url": cand.url,
                "image_url": cand.image_url,
                "status": "New",
                "first_seen": utc_now_iso(),
                "is_new_today": True,
                "score": ai.score,
                "summary": ai.summary,
                "pros": ai.pros,
                "red_flags": ai.red_flags,
            }
            newly_added.append(record)
            logger.info("Scored %s -> %d/10 (%s)", cand.id, ai.score, cand.postcode or "no postcode")

    # 4. Merge & update UTC metadata
    merged = newly_added + existing
    for prop in merged:
        first_seen_str = str(prop.get("first_seen") or "")
        prop["is_new_today"] = first_seen_str[:10] == today_utc
        if not prop.get("dedupe_hash"):
            prop["dedupe_hash"] = compute_dedupe_hash(
                str(prop.get("postcode", "")),
                int(prop.get("price", 0) or 0),
                str(prop.get("address", "")),
            )

    merged.sort(key=lambda p: (str(p.get("first_seen") or ""), int(p.get("score", 0))), reverse=True)
    new_high_today = sum(
        1 for p in merged if p.get("is_new_today") and int(p.get("score", 0)) >= 7
    )

    updated_store: Dict[str, Any] = {
        "last_run": utc_now_iso(),
        "last_run_mode": run_mode,
        "total_tracked": len(merged),
        "new_high_scoring_today": new_high_today,
        "properties": merged,
    }

    if dry_run:
        logger.info("Dry run enabled — not writing %s.", HOUSES_DATA_PATH)
        print(json.dumps(newly_added, indent=2, ensure_ascii=False))
    else:
        save_houses_store_atomic(updated_store, HOUSES_DATA_PATH)
        logger.info(
            "Saved %s (total=%d, added=%d, new_high_today=%d, failed=%d).",
            HOUSES_DATA_PATH,
            len(merged),
            len(newly_added),
            new_high_today,
            failed_count,
        )

        if not skip_git_push and env_bool("AUTO_GIT_PUSH", False):
            sync_to_github(len(newly_added))

        if not skip_telegram and newly_added:
            send_telegram_summary(newly_added)

    elapsed = time.monotonic() - start_ts
    logger.info("House Hunt pipeline finished in %.2fs.", elapsed)
    return 1 if (failed_count > 0 and len(newly_added) == 0 and len(unseen) > 0) else 0


# ---------------------------------------------------------------------------
# CLI & Scheduler Entrypoint
# ---------------------------------------------------------------------------


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="House Hunt AI Property Trawler for MyHub")
    mode_group = parser.add_mutually_exclusive_group()
    mode_group.add_argument(
        "--once",
        action="store_true",
        help="Run the configured live ingestion pipeline once and exit (default).",
    )
    mode_group.add_argument(
        "--mock",
        action="store_true",
        help="Run once using built-in mock UK listings to test FreeLLMAPI scoring and JSON merging.",
    )
    mode_group.add_argument(
        "--daemon",
        action="store_true",
        help="Run continuously on a daily UTC/GMT schedule (default 07:00).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Score listings and print output without modifying data/houses.json.",
    )
    parser.add_argument(
        "--no-git-push",
        action="store_true",
        help="Skip AUTO_GIT_PUSH even if enabled in .env.",
    )
    parser.add_argument(
        "--no-telegram",
        action="store_true",
        help="Skip Telegram notification even if configured in .env.",
    )
    return parser.parse_args()


def main() -> int:
    signal.signal(signal.SIGINT, _handle_stop_signal)
    signal.signal(signal.SIGTERM, _handle_stop_signal)

    args = parse_args()

    if args.daemon:
        schedule_time = os.getenv("SCHEDULE_TIME_UTC", "07:00").strip() or "07:00"
        logger.info("Starting House Hunt scheduler daemon (daily at %s UTC/GMT).", schedule_time)

        if env_bool("RUN_ON_STARTUP", False):
            try:
                run_pipeline(skip_git_push=args.no_git_push, skip_telegram=args.no_telegram)
            except Exception as exc:
                logger.exception("Initial startup run failed: %s", exc)

        def scheduled_job() -> None:
            try:
                run_pipeline(skip_git_push=args.no_git_push, skip_telegram=args.no_telegram)
            except Exception as exc:
                logger.exception("Scheduled House Hunt run failed: %s", exc)

        schedule.every().day.at(schedule_time).do(scheduled_job)
        while not STOP_REQUESTED:
            schedule.run_pending()
            time.sleep(15)
        logger.info("Scheduler stopped cleanly.")
        return 0

    return run_pipeline(
        mock=args.mock,
        dry_run=args.dry_run,
        skip_git_push=args.no_git_push,
        skip_telegram=args.no_telegram,
    )


if __name__ == "__main__":
    sys.exit(main())
