import json
from collections import Counter, defaultdict
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

import pyarrow.parquet as pq

PRODUCT_FIELDS = [
    "id",
    "slug",
    "title",
    "type",
    "state",
    "releaseDate",
    "storeReleaseDate",
    "basePrice",
    "price",
    "discount",
    "rating",
    "reviews",
    "windows",
    "macos",
    "linux",
    "sizeMb",
    "url",
    "cover",
    "developers",
    "publishers",
    "genres",
    "tags",
    "languages",
]


def read_rows(dist_dir: Path, table: str) -> list[dict[str, Any]]:
    path = dist_dir / f"{table}.parquet"
    if not path.exists():
        return []
    return pq.read_table(path).to_pylist()


def money_cents(value: Decimal | None) -> int | None:
    if value is None:
        return None
    return int(value * 100)


def iso_date(value: date | None) -> str | None:
    return value.isoformat() if value else None


def index_relations(
    rows: list[dict[str, Any]], value_column: str
) -> dict[int, list[str]]:
    grouped: dict[int, list[tuple[int, str]]] = defaultdict(list)
    for row in rows:
        value = row.get(value_column)
        if value:
            grouped[row["product_id"]].append((row.get("position") or 0, value))
    return {
        product_id: [value for _, value in sorted(values)]
        for product_id, values in grouped.items()
    }


def language_index(rows: list[dict[str, Any]]) -> dict[int, list[str]]:
    languages: dict[int, set[str]] = defaultdict(set)
    for row in rows:
        code = row.get("language_code")
        if code:
            languages[row["product_id"]].add(code)
    return {product_id: sorted(values) for product_id, values in languages.items()}


def top_names(
    relation_rows: list[dict[str, Any]],
    value_column: str,
    valid_ids: set[int],
    limit: int = 15,
) -> list[dict[str, Any]]:
    seen: set[tuple[int, str]] = set()
    counts: Counter[str] = Counter()
    for row in relation_rows:
        product_id = row["product_id"]
        value = row.get(value_column)
        if product_id not in valid_ids or not value:
            continue
        key = (product_id, value)
        if key in seen:
            continue
        seen.add(key)
        counts[value] += 1
    return [{"name": name, "count": count} for name, count in counts.most_common(limit)]


def count_release_years(products: list[dict[str, Any]]) -> list[dict[str, Any]]:
    counts: Counter[int] = Counter()
    for row in products:
        release_date = row["release_date"]
        if release_date:
            counts[release_date.year] += 1
    return [
        {"year": year, "count": counts[year]}
        for year in sorted(counts)
    ]


def bucket_prices(products: list[dict[str, Any]]) -> list[dict[str, Any]]:
    buckets = [
        ("Free", lambda price: price == 0),
        ("Under $5", lambda price: 0 < price < 500),
        ("$5 to $9.99", lambda price: 500 <= price < 1000),
        ("$10 to $19.99", lambda price: 1000 <= price < 2000),
        ("$20 to $39.99", lambda price: 2000 <= price < 4000),
        ("$40 and up", lambda price: price >= 4000),
    ]
    prices = [money_cents(row["final_price"]) for row in products]
    return [
        {"name": name, "count": sum(1 for price in prices if price is not None and match(price))}
        for name, match in buckets
    ]


def bucket_discounts(products: list[dict[str, Any]]) -> list[dict[str, Any]]:
    buckets = [
        ("No discount", lambda value: value == 0),
        ("1% to 24%", lambda value: 1 <= value < 25),
        ("25% to 49%", lambda value: 25 <= value < 50),
        ("50% to 74%", lambda value: 50 <= value < 75),
        ("75% and up", lambda value: value >= 75),
    ]
    values = [row["discount_percent"] or 0 for row in products if row["final_price"] is not None]
    return [
        {"name": name, "count": sum(1 for value in values if match(value))}
        for name, match in buckets
    ]


def bucket_ratings(products: list[dict[str, Any]]) -> list[dict[str, Any]]:
    buckets = [
        ("Unrated", lambda value: value is None),
        ("Under 3", lambda value: value is not None and value < 3),
        ("3 to 3.9", lambda value: value is not None and 3 <= value < 4),
        ("4 to 4.4", lambda value: value is not None and 4 <= value < 4.5),
        ("4.5 and up", lambda value: value is not None and value >= 4.5),
    ]
    values = [float(row["reviews_rating"]) if row["reviews_rating"] is not None else None for row in products]
    return [
        {"name": name, "count": sum(1 for value in values if match(value))}
        for name, match in buckets
    ]


def system_rating_counts(rows: list[dict[str, Any]], valid_ids: set[int]) -> list[dict[str, Any]]:
    counts = Counter(row["system"] for row in rows if row["product_id"] in valid_ids)
    return [{"name": name.upper(), "count": count} for name, count in counts.most_common()]


def language_counts(rows: list[dict[str, Any]], valid_ids: set[int], limit: int = 15) -> list[dict[str, Any]]:
    products_by_language: dict[str, set[int]] = defaultdict(set)
    for row in rows:
        product_id = row["product_id"]
        code = row.get("language_code")
        if product_id in valid_ids and code:
            products_by_language[code].add(product_id)
    counts = sorted(
        ((code, len(ids)) for code, ids in products_by_language.items()),
        key=lambda item: (-item[1], item[0]),
    )
    return [{"name": code, "count": count} for code, count in counts[:limit]]


def compact_product(
    row: dict[str, Any],
    developers: dict[int, list[str]],
    publishers: dict[int, list[str]],
    genres: dict[int, list[str]],
    tags: dict[int, list[str]],
    languages: dict[int, list[str]],
) -> list[Any]:
    product_id = row["product_id"]
    rating = float(row["reviews_rating"]) if row["reviews_rating"] is not None else None
    return [
        product_id,
        row["slug"],
        row["title"],
        row["product_type"],
        row["product_state"],
        iso_date(row["release_date"]),
        iso_date(row["store_release_date"]),
        money_cents(row["base_price"]),
        money_cents(row["final_price"]),
        row["discount_percent"],
        rating,
        row["reviews_count"],
        int(bool(row["os_windows"])),
        int(bool(row["os_macos"])),
        int(bool(row["os_linux"])),
        row["size_mb"],
        row["store_url"],
        row["cover_vertical_url"] or row["cover_horizontal_url"],
        developers.get(product_id, []),
        publishers.get(product_id, []),
        genres.get(product_id, []),
        tags.get(product_id, []),
        languages.get(product_id, []),
    ]


def build_site_data(dist_dir: Path, snapshot_date: str) -> dict[str, Any]:
    products = read_rows(dist_dir, "products")
    developers = index_relations(read_rows(dist_dir, "product_developers"), "developer_name")
    publishers = index_relations(read_rows(dist_dir, "product_publishers"), "publisher_name")
    genres = index_relations(read_rows(dist_dir, "product_genres"), "genre_name")
    tags = index_relations(read_rows(dist_dir, "product_tags"), "tag_name")
    localization_rows = read_rows(dist_dir, "product_localizations")
    languages = language_index(localization_rows)
    age_rows = read_rows(dist_dir, "product_age_ratings")
    valid_ids = {row["product_id"] for row in products}

    compact = [
        compact_product(row, developers, publishers, genres, tags, languages)
        for row in products
    ]
    type_counts = Counter(row["product_type"] for row in products)
    state_counts = Counter(row["product_state"] for row in products if row["product_state"])
    type_labels = {"game": "Game", "pack": "Pack", "dlc": "DLC", "extras": "Extras"}
    prices = [money_cents(row["final_price"]) for row in products if row["final_price"] is not None]
    ratings = [float(row["reviews_rating"]) for row in products if row["reviews_rating"] is not None]
    sizes = [row["size_mb"] for row in products if row["size_mb"] is not None]

    stats = {
        "productCount": len(products),
        "gamePackCount": sum(1 for row in products if row["product_type"] in {"game", "pack"}),
        "forSaleCount": sum(1 for row in products if row["is_for_sale"]),
        "freeCount": sum(1 for row in products if row["final_price"] == 0),
        "onSaleCount": sum(1 for row in products if (row["discount_percent"] or 0) > 0),
        "typeCounts": [
            {"name": type_labels.get(key, key), "count": count}
            for key, count in type_counts.most_common()
        ],
        "stateCounts": [{"name": key, "count": count} for key, count in state_counts.most_common()],
        "osCounts": [
            {"name": "Windows", "count": sum(1 for row in products if row["os_windows"])},
            {"name": "macOS", "count": sum(1 for row in products if row["os_macos"])},
            {"name": "Linux", "count": sum(1 for row in products if row["os_linux"])},
        ],
        "releaseYears": [
            entry
            for entry in count_release_years(products)
            if entry["year"] <= date.fromisoformat(snapshot_date).year
        ],
        "upcomingReleaseCount": sum(
            1
            for row in products
            if row["release_date"] and row["release_date"].year > date.fromisoformat(snapshot_date).year
        ),
        "priceBuckets": bucket_prices(products),
        "discountBuckets": bucket_discounts(products),
        "ratingBuckets": bucket_ratings(products),
        "topGenres": top_names(read_rows(dist_dir, "product_genres"), "genre_name", valid_ids),
        "topTags": top_names(read_rows(dist_dir, "product_tags"), "tag_name", valid_ids),
        "topDevelopers": top_names(read_rows(dist_dir, "product_developers"), "developer_name", valid_ids),
        "topPublishers": top_names(read_rows(dist_dir, "product_publishers"), "publisher_name", valid_ids),
        "ageRatings": system_rating_counts(age_rows, valid_ids),
        "languages": language_counts(localization_rows, valid_ids),
        "price": {
            "min": min(prices) if prices else None,
            "max": max(prices) if prices else None,
            "average": round(sum(prices) / len(prices)) if prices else None,
        },
        "rating": {
            "average": round(sum(ratings) / len(ratings), 2) if ratings else None,
        },
        "sizeMb": {
            "max": max(sizes) if sizes else None,
            "average": round(sum(sizes) / len(sizes)) if sizes else None,
        },
    }
    return {"fields": PRODUCT_FIELDS, "products": compact, "stats": stats}


def write_json(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )


def export_site_data(data_dir: Path, snapshot_date: str, site_dir: Path) -> dict[str, Any]:
    dist_dir = data_dir / "dist" / snapshot_date
    if not dist_dir.exists():
        raise FileNotFoundError(f"snapshot not found: {dist_dir}")
    payload = build_site_data(dist_dir, snapshot_date)
    payload["snapshotDate"] = snapshot_date
    output_dir = site_dir / "public" / "data"
    manifest = {
        "snapshotDate": snapshot_date,
        "generatedAt": datetime.now(UTC).isoformat(timespec="seconds"),
        "productCount": payload["stats"]["productCount"],
    }
    write_json(output_dir / "products.json", payload)
    write_json(output_dir / "stats.json", payload["stats"])
    write_json(output_dir / "manifest.json", manifest)
    return {
        "output_dir": str(output_dir),
        "product_count": len(payload["products"]),
        "products_bytes": (output_dir / "products.json").stat().st_size,
        "stats_bytes": (output_dir / "stats.json").stat().st_size,
    }
