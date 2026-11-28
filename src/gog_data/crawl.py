import asyncio
import gzip
import json
import random
import sys
import tempfile
import time
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx

CATALOG_URL = "https://catalog.gog.com/v1/catalog"
V2_GAMES_URL = "https://api.gog.com/v2/games"
PRODUCT_TYPES = "in:game,pack,dlc,extras"


@dataclass(frozen=True)
class CrawlSettings:
    raw_dir: Path
    snapshot_date: str
    locale: str = "en-US"
    country_code: str = "US"
    currency_code: str = "USD"
    limit: int = 100
    concurrency: int = 4
    rate_limit: float = 4.0
    force: bool = False
    user_agent: str = "gog-data/0.1"
    crawl_details: bool = True
    detail_product_types: tuple[str, ...] = ("game", "pack")
    detail_max_age_days: int = 30


class RateLimiter:
    def __init__(self, rate_per_second: float):
        self.interval = 1.0 / rate_per_second
        self.lock = asyncio.Lock()
        self.next_at = 0.0

    async def wait(self) -> None:
        async with self.lock:
            now = time.monotonic()
            if now < self.next_at:
                await asyncio.sleep(self.next_at - now)
                now = time.monotonic()
            self.next_at = max(now, self.next_at) + self.interval


def write_json_gz(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp_path = Path(tmp.name)
        with gzip.GzipFile(fileobj=tmp, mode="wb") as gz:
            gz.write(payload)
    tmp_path.replace(path)


def read_json_gz(path: Path) -> Any:
    with gzip.open(path, "rt", encoding="utf-8") as handle:
        return json.load(handle)


async def fetch_json(
    client: httpx.AsyncClient,
    url: str,
    params: dict[str, Any],
    limiter: RateLimiter,
    attempts: int = 6,
) -> dict[str, Any]:
    for attempt in range(attempts):
        await limiter.wait()
        try:
            response = await client.get(url, params=params, timeout=45.0)
            if response.status_code < 400:
                return response.json()
            if response.status_code not in {408, 429, 500, 502, 503, 504}:
                response.raise_for_status()
        except (httpx.TransportError, json.JSONDecodeError):
            if attempt == attempts - 1:
                raise
        if attempt == attempts - 1:
            raise httpx.HTTPStatusError(
                f"request failed with status {response.status_code}",
                request=response.request,
                response=response,
            )
        delay = min(60.0, 2.0**attempt) + random.uniform(0.0, 0.5)
        await asyncio.sleep(delay)
    raise RuntimeError("unreachable")


def catalog_params(settings: CrawlSettings, search_after: str | None = None) -> dict[str, Any]:
    params: dict[str, Any] = {
        "limit": settings.limit,
        "order": "asc:externalProductId",
        "productType": PRODUCT_TYPES,
        "countryCode": settings.country_code,
        "locale": settings.locale,
        "currencyCode": settings.currency_code,
    }
    if search_after is not None:
        params["searchAfter"] = search_after
    return params


async def crawl_catalog(client: httpx.AsyncClient, settings: CrawlSettings, limiter: RateLimiter) -> dict[str, Any]:
    pages_dir = settings.raw_dir / "catalog" / settings.snapshot_date / "pages"
    pages_dir.mkdir(parents=True, exist_ok=True)
    search_after = None
    page_number = 1
    product_ids: list[str] = []
    content_pages = 0
    expected_count = None

    while True:
        path = pages_dir / f"page_{page_number:05d}.json.gz"
        params = catalog_params(settings, search_after)
        if path.exists() and not settings.force:
            page = read_json_gz(path)
        else:
            page = await fetch_json(client, CATALOG_URL, params, limiter)
            write_json_gz(path, page)

        products = page.get("products") or []
        if expected_count is None:
            expected_count = page.get("productCount")
        if not products:
            break

        content_pages += 1
        ids = [str(product["id"]) for product in products]
        product_ids.extend(ids)
        last_id = ids[-1]
        if last_id == search_after:
            raise RuntimeError(f"catalog cursor did not advance after {last_id}")
        search_after = last_id
        page_number += 1

        if len(products) < settings.limit:
            break

    index = {
        "snapshot_date": settings.snapshot_date,
        "fetched_at": datetime.now(UTC).isoformat(),
        "endpoint": CATALOG_URL,
        "locale": settings.locale,
        "country_code": settings.country_code,
        "currency_code": settings.currency_code,
        "product_type_filter": PRODUCT_TYPES,
        "page_count": content_pages,
        "product_count": len(product_ids),
        "expected_product_count": expected_count,
        "unique_product_count": len(set(product_ids)),
    }
    write_json_gz(settings.raw_dir / "catalog" / settings.snapshot_date / "index.json.gz", index)
    return index


async def fetch_v2_page(
    client: httpx.AsyncClient,
    settings: CrawlSettings,
    limiter: RateLimiter,
    page_number: int,
) -> dict[str, Any]:
    path = settings.raw_dir / "v2" / settings.snapshot_date / "pages" / f"page_{page_number:05d}.json.gz"
    params = {"limit": settings.limit, "page": page_number, "locale": settings.locale}
    if path.exists() and not settings.force:
        return read_json_gz(path)
    page = await fetch_json(client, V2_GAMES_URL, params, limiter)
    write_json_gz(path, page)
    return page


async def crawl_v2(client: httpx.AsyncClient, settings: CrawlSettings, limiter: RateLimiter) -> dict[str, Any]:
    first = await fetch_v2_page(client, settings, limiter, 1)
    total_pages = int(first["pages"])
    semaphore = asyncio.Semaphore(settings.concurrency)

    async def bounded_fetch(page_number: int) -> dict[str, Any]:
        async with semaphore:
            return await fetch_v2_page(client, settings, limiter, page_number)

    pages = await asyncio.gather(*(bounded_fetch(page) for page in range(2, total_pages + 1)))
    all_pages = [first, *pages]
    ids = [
        str(item["_embedded"]["product"]["id"])
        for page in all_pages
        for item in page.get("_embedded", {}).get("items", [])
    ]
    index = {
        "snapshot_date": settings.snapshot_date,
        "fetched_at": datetime.now(UTC).isoformat(),
        "endpoint": V2_GAMES_URL,
        "locale": settings.locale,
        "page_count": total_pages,
        "product_count": len(ids),
        "unique_product_count": len(set(ids)),
    }
    write_json_gz(settings.raw_dir / "v2" / settings.snapshot_date / "index.json.gz", index)
    return index


def detail_ids(settings: CrawlSettings) -> list[int]:
    pages_dir = settings.raw_dir / "catalog" / settings.snapshot_date / "pages"
    wanted_types = set(settings.detail_product_types)
    ids: list[int] = []
    for path in sorted(pages_dir.glob("page_*.json.gz")):
        page = read_json_gz(path)
        for product in page.get("products", []):
            if product.get("productType") in wanted_types:
                ids.append(int(product["id"]))
    return ids


def detail_cache_is_fresh(path: Path, settings: CrawlSettings) -> bool:
    if settings.detail_max_age_days <= 0:
        return False
    age_seconds = time.time() - path.stat().st_mtime
    return age_seconds <= settings.detail_max_age_days * 24 * 60 * 60


def detail_cache_dirs(settings: CrawlSettings) -> list[Path]:
    detail_root = settings.raw_dir / "v2_details"
    if not detail_root.exists():
        return []
    return [
        path / "products"
        for path in sorted(detail_root.iterdir(), reverse=True)
        if path.is_dir()
        and path.name <= settings.snapshot_date
        and (path / "products").exists()
    ]


def fresh_detail_cache_file(settings: CrawlSettings, product_id: int) -> Path | None:
    for products_dir in detail_cache_dirs(settings):
        path = products_dir / f"{product_id}.json.gz"
        if path.exists() and detail_cache_is_fresh(path, settings):
            return path
    return None


async def fetch_v2_detail(
    client: httpx.AsyncClient,
    settings: CrawlSettings,
    limiter: RateLimiter,
    product_id: int,
) -> tuple[int, str, dict[str, Any] | None]:
    path = (
        settings.raw_dir
        / "v2_details"
        / settings.snapshot_date
        / "products"
        / f"{product_id}.json.gz"
    )
    if not settings.force and fresh_detail_cache_file(settings, product_id) is not None:
        return product_id, "cached", None
    url = f"{V2_GAMES_URL}/{product_id}"
    try:
        detail = await fetch_json(client, url, {"locale": settings.locale}, limiter)
    except httpx.HTTPStatusError as exc:
        return (
            product_id,
            "failed",
            {"status": exc.response.status_code, "error": str(exc)},
        )
    except (httpx.HTTPError, json.JSONDecodeError) as exc:
        return product_id, "failed", {"status": None, "error": f"{type(exc).__name__}: {exc}"}
    write_json_gz(path, detail)
    return product_id, "fetched", None


async def crawl_v2_details(
    client: httpx.AsyncClient, settings: CrawlSettings, limiter: RateLimiter
) -> dict[str, Any]:
    ids = detail_ids(settings)
    detail_dir = settings.raw_dir / "v2_details" / settings.snapshot_date
    if not settings.crawl_details:
        index = {
            "snapshot_date": settings.snapshot_date,
            "fetched_at": datetime.now(UTC).isoformat(),
            "skipped": True,
            "expected_product_count": len(ids),
        }
        write_json_gz(detail_dir / "index.json.gz", index)
        return index

    semaphore = asyncio.Semaphore(settings.concurrency)

    async def bounded_fetch(product_id: int) -> tuple[int, str, dict[str, Any] | None]:
        async with semaphore:
            return await fetch_v2_detail(client, settings, limiter, product_id)

    tasks = [bounded_fetch(product_id) for product_id in ids]
    failures: dict[str, dict[str, Any]] = {}
    fetched = 0
    cached = 0
    for completed, task in enumerate(asyncio.as_completed(tasks), start=1):
        product_id, status, error = await task
        if status == "fetched":
            fetched += 1
        elif status == "cached":
            cached += 1
        elif error is not None:
            failures[str(product_id)] = error
        if completed % 500 == 0 or completed == len(tasks):
            print(f"v2 details {completed}/{len(tasks)}", file=sys.stderr)

    write_json_gz(detail_dir / "failures.json.gz", failures)
    index = {
        "snapshot_date": settings.snapshot_date,
        "fetched_at": datetime.now(UTC).isoformat(),
        "endpoint": V2_GAMES_URL + "/{product_id}",
        "skipped": False,
        "detail_product_types": list(settings.detail_product_types),
        "expected_product_count": len(ids),
        "fetched_product_count": fetched,
        "cached_product_count": cached,
        "detail_max_age_days": settings.detail_max_age_days,
        "failed_product_count": len(failures),
    }
    write_json_gz(detail_dir / "index.json.gz", index)
    return index


async def crawl(settings: CrawlSettings) -> dict[str, Any]:
    limiter = RateLimiter(settings.rate_limit)
    headers = {"User-Agent": settings.user_agent, "Accept": "application/json"}
    async with httpx.AsyncClient(headers=headers, follow_redirects=True) as client:
        catalog_index = await crawl_catalog(client, settings, limiter)
        v2_index = await crawl_v2(client, settings, limiter)
        v2_details_index = await crawl_v2_details(client, settings, limiter)
    return {"catalog": catalog_index, "v2": v2_index, "v2_details": v2_details_index}
