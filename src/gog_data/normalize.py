import json
import re
from datetime import UTC, date, datetime
from decimal import Decimal, InvalidOperation
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, ClassVar
from urllib.parse import quote_plus

from .crawl import read_json_gz


class PlainTextHTMLParser(HTMLParser):
    block_tags: ClassVar[set[str]] = {
        "address",
        "article",
        "aside",
        "blockquote",
        "br",
        "dd",
        "div",
        "dl",
        "dt",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "hr",
        "li",
        "ol",
        "p",
        "pre",
        "section",
        "table",
        "tbody",
        "td",
        "th",
        "thead",
        "tr",
        "ul",
    }

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []

    def newline(self) -> None:
        self.parts.append("\n")

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in self.block_tags:
            self.newline()

    def handle_endtag(self, tag: str) -> None:
        if tag in self.block_tags:
            self.newline()

    def handle_data(self, data: str) -> None:
        self.parts.append(data)

    def text(self) -> str:
        return "".join(self.parts)


def plain_text(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value)
    if not text.strip():
        return None
    if "<" in text and ">" in text:
        parser = PlainTextHTMLParser()
        parser.feed(text)
        parser.close()
        text = parser.text()
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[\t \xa0]+", " ", line).strip() for line in text.split("\n")]
    text = "\n".join(lines)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    return text or None


def parse_catalog_date(value: Any) -> date | None:
    if not value or not isinstance(value, str):
        return None
    try:
        return datetime.strptime(value, "%Y.%m.%d").date()
    except ValueError:
        return None


def parse_datetime(value: Any) -> datetime | None:
    if not value or not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


def parse_decimal(value: Any) -> Decimal | None:
    if value is None or value == "":
        return None
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError):
        return None


def parse_int(value: Any) -> int | None:
    if value is None or value == "":
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def parse_review_rating(value: Any) -> Decimal | None:
    rating = parse_int(value)
    if rating is None:
        return None
    return Decimal(rating) / Decimal(10)


def parse_discount_percent(value: Any) -> int | None:
    if not value or not isinstance(value, str):
        return None
    try:
        return abs(int(value.strip().removeprefix("+").removeprefix("-").removesuffix("%")))
    except ValueError:
        return None


def parse_size_mb(value: Any) -> int | None:
    size = parse_int(value)
    if size is None or size <= 0:
        return None
    return size


def load_json_pages(directory: Path) -> list[dict[str, Any]]:
    paths = sorted(directory.glob("page_*.json.gz"))
    if not paths:
        raise FileNotFoundError(f"no raw pages found in {directory}")
    return [read_json_gz(path) for path in paths]


def load_catalog_products(raw_dir: Path, snapshot_date: str) -> list[dict[str, Any]]:
    pages = load_json_pages(raw_dir / "catalog" / snapshot_date / "pages")
    return [product for page in pages for product in page.get("products", [])]


def load_v2_items(raw_dir: Path, snapshot_date: str) -> list[dict[str, Any]]:
    pages = load_json_pages(raw_dir / "v2" / snapshot_date / "pages")
    return [
        item
        for page in pages
        for item in page.get("_embedded", {}).get("items", [])
    ]


def load_v2_details(raw_dir: Path, snapshot_date: str) -> dict[int, dict[str, Any]]:
    detail_root = raw_dir / "v2_details"
    if not detail_root.exists():
        return {}
    detail_dirs = [
        path / "products"
        for path in sorted(detail_root.iterdir())
        if path.is_dir() and path.name <= snapshot_date and (path / "products").exists()
    ]
    details: dict[int, dict[str, Any]] = {}
    for products_dir in detail_dirs:
        for path in sorted(products_dir.glob("*.json.gz")):
            detail = read_json_gz(path)
            product_id = parse_int(detail.get("_embedded", {}).get("product", {}).get("id"))
            if product_id is None:
                product_id = parse_int(path.name.removesuffix(".json.gz"))
            if product_id is not None:
                details[product_id] = detail
    return details


def load_v2_detail_failures(raw_dir: Path, snapshot_date: str) -> dict[str, Any]:
    path = raw_dir / "v2_details" / snapshot_date / "failures.json.gz"
    if not path.exists():
        return {}
    return read_json_gz(path)


def merge_v2_item(
    list_item: dict[str, Any] | None, detail_item: dict[str, Any] | None
) -> dict[str, Any] | None:
    if list_item is None:
        return detail_item
    if detail_item is None:
        return list_item
    merged = dict(list_item)
    for key, value in detail_item.items():
        if key not in {"_embedded", "_links"}:
            merged[key] = value

    list_embedded = list_item.get("_embedded", {})
    detail_embedded = detail_item.get("_embedded", {})
    embedded = {**list_embedded, **detail_embedded}
    if isinstance(list_embedded.get("product"), dict) and isinstance(
        detail_embedded.get("product"), dict
    ):
        embedded["product"] = {**list_embedded["product"], **detail_embedded["product"]}
    merged["_embedded"] = embedded
    merged["_links"] = {**list_item.get("_links", {}), **detail_item.get("_links", {})}
    return merged


def load_index(raw_dir: Path, kind: str, snapshot_date: str) -> dict[str, Any]:
    path = raw_dir / kind / snapshot_date / "index.json.gz"
    if not path.exists():
        return {}
    return read_json_gz(path)


def operating_system_flags(catalog_product: dict[str, Any], embedded: dict[str, Any]) -> tuple[bool, bool, bool]:
    names = {str(name).lower() for name in catalog_product.get("operatingSystems") or []}
    if not names:
        names = {
            str(entry.get("operatingSystem", {}).get("name", "")).lower()
            for entry in embedded.get("supportedOperatingSystems") or []
        }
    return "windows" in names, "osx" in names or "macos" in names, "linux" in names


def price_parts(catalog_product: dict[str, Any]) -> tuple[Decimal | None, Decimal | None, Decimal | None, int | None, str | None]:
    price = catalog_product.get("price") or {}
    final_money = price.get("finalMoney") or {}
    base_money = price.get("baseMoney") or {}
    final_price = parse_decimal(final_money.get("amount"))
    base_price = parse_decimal(base_money.get("amount"))
    discount_amount = parse_decimal(final_money.get("discount"))
    if discount_amount is None and base_price is not None and final_price is not None:
        discount_amount = max(base_price - final_price, Decimal(0))
    discount_percent = parse_discount_percent(price.get("discount"))
    if discount_percent is None and final_price is not None:
        discount_percent = 0
    currency = final_money.get("currency") or base_money.get("currency")
    return base_price, final_price, discount_amount, discount_percent, currency


def product_row(
    catalog_product: dict[str, Any],
    v2_item: dict[str, Any] | None,
    snapshot_date: date,
) -> dict[str, Any]:
    embedded = v2_item.get("_embedded", {}) if v2_item else {}
    v2_product = embedded.get("product", {}) if embedded else {}
    item_links = v2_item.get("_links", {}) if v2_item else {}
    product_links = v2_product.get("_links", {}) if v2_product else {}
    base_price, final_price, discount_amount, discount_percent, currency = price_parts(catalog_product)
    os_windows, os_macos, os_linux = operating_system_flags(catalog_product, embedded)
    series = embedded.get("series") or {}
    in_development = v2_item.get("inDevelopment", {}) if v2_item else {}
    reviews_count = parse_int(catalog_product.get("reviewsCount"))
    reviews_rating = parse_review_rating(catalog_product.get("reviewsRating")) if reviews_count else None
    product_id = parse_int(catalog_product.get("id"))
    product_type = str(catalog_product.get("productType") or "").lower() or None
    title = catalog_product.get("title") or v2_product.get("title")
    game_like = product_type in {"game", "pack"}
    pcgamingwiki_url = (
        f"https://www.pcgamingwiki.com/api/gog.php?page={product_id}"
        if product_id and game_like
        else None
    )
    protondb_search_url = (
        f"https://www.protondb.com/search?q={quote_plus(title)}"
        if title and game_like and os_windows
        else None
    )

    return {
        "product_id": product_id,
        "slug": catalog_product.get("slug"),
        "title": title,
        "product_type": product_type,
        "product_state": catalog_product.get("productState"),
        "release_status": v2_item.get("releaseStatus") if v2_item else None,
        "bundle_type": v2_item.get("bundleType") if v2_item else None,
        "is_available_for_sale": v2_product.get("isAvailableForSale"),
        "is_for_sale": catalog_product.get("price") is not None,
        "is_visible_in_catalog": v2_product.get("isVisibleInCatalog"),
        "is_preorder": v2_product.get("isPreorder"),
        "is_secret": v2_product.get("isSecret"),
        "is_installable": v2_product.get("isInstallable"),
        "in_development": in_development.get("active"),
        "is_using_dosbox": v2_item.get("isUsingDosBox") if v2_item else None,
        "size_mb": parse_size_mb(v2_item.get("size")) if v2_item else None,
        "release_date": parse_catalog_date(catalog_product.get("releaseDate")),
        "store_release_date": parse_catalog_date(catalog_product.get("storeReleaseDate")),
        "global_release_at": parse_datetime(v2_product.get("globalReleaseDate")),
        "gog_release_at": parse_datetime(v2_product.get("gogReleaseDate")),
        "base_price": base_price,
        "final_price": final_price,
        "discount_amount": discount_amount,
        "discount_percent": discount_percent,
        "currency": currency,
        "reviews_rating": reviews_rating,
        "reviews_count": reviews_count,
        "os_windows": os_windows,
        "os_macos": os_macos,
        "os_linux": os_linux,
        "series_id": parse_int(series.get("id")),
        "series_name": series.get("name"),
        "store_url": catalog_product.get("storeLink") or item_links.get("store", {}).get("href"),
        "support_url": item_links.get("support", {}).get("href"),
        "forum_url": item_links.get("forum", {}).get("href"),
        "pcgamingwiki_url": pcgamingwiki_url,
        "protondb_search_url": protondb_search_url,
        "checkout_url": product_links.get("checkout", {}).get("href"),
        "cover_horizontal_url": catalog_product.get("coverHorizontal"),
        "cover_vertical_url": catalog_product.get("coverVertical"),
        "logo_url": catalog_product.get("logo"),
        "icon_url": item_links.get("icon", {}).get("href"),
        "box_art_url": item_links.get("boxArtImage", {}).get("href"),
        "background_image_url": item_links.get("backgroundImage", {}).get("href"),
        "galaxy_background_image_url": catalog_product.get("galaxyBackgroundImage")
        or item_links.get("galaxyBackgroundImage", {}).get("href"),
        "additional_requirements": plain_text(v2_item.get("additionalRequirements")) if v2_item else None,
        "source_snapshot_date": snapshot_date,
    }


def add_name_rows(
    rows: list[dict[str, Any]],
    product_id: int,
    values: list[Any],
    name_column: str,
    key_column: str,
) -> None:
    for position, value in enumerate(values):
        if isinstance(value, str):
            name = value
            key = None
        else:
            name = value.get("name")
            key = value.get("searchIndex")
        if name:
            rows.append(
                {
                    "product_id": product_id,
                    "position": position,
                    name_column: name,
                    key_column: key,
                }
            )


def add_relation_rows(
    output: dict[str, list[dict[str, Any]]],
    catalog_product: dict[str, Any],
    v2_item: dict[str, Any] | None,
) -> None:
    product_id = parse_int(catalog_product.get("id"))
    if product_id is None:
        return
    embedded = v2_item.get("_embedded", {}) if v2_item else {}

    developers = embedded.get("developers") or catalog_product.get("developers") or []
    publishers = embedded.get("publishers") or catalog_product.get("publishers") or []
    add_name_rows(output["product_developers"], product_id, developers, "developer_name", "developer_key")
    add_name_rows(output["product_publishers"], product_id, publishers, "publisher_name", "publisher_key")

    taxonomy_tags = embedded.get("tags") or []
    if taxonomy_tags:
        for position, genre in enumerate(taxonomy_tags):
            output["product_genres"].append(
                {
                    "product_id": product_id,
                    "position": position,
                    "genre_id": parse_int(genre.get("id")),
                    "genre_name": genre.get("name"),
                    "genre_slug": genre.get("slug"),
                    "level": parse_int(genre.get("level")),
                }
            )
    else:
        for position, genre in enumerate(catalog_product.get("genres") or []):
            output["product_genres"].append(
                {
                    "product_id": product_id,
                    "position": position,
                    "genre_id": None,
                    "genre_name": genre.get("name"),
                    "genre_slug": genre.get("slug"),
                    "level": None,
                }
            )

    tag_values = embedded.get("properties") or catalog_product.get("tags") or []
    for position, tag in enumerate(tag_values):
        output["product_tags"].append(
            {
                "product_id": product_id,
                "position": position,
                "tag_name": tag.get("name"),
                "tag_slug": tag.get("slug"),
            }
        )

    for position, technology in enumerate((v2_item or {}).get("technologies") or []):
        output["product_technologies"].append(
            {
                "product_id": product_id,
                "position": position,
                "technology_name": technology.get("name"),
                "technology_slug": technology.get("slug"),
                "technology_url": technology.get("url"),
            }
        )

    for position, feature in enumerate(embedded.get("features") or []):
        output["product_features"].append(
            {
                "product_id": product_id,
                "position": position,
                "feature_id": feature.get("id"),
                "feature_name": feature.get("name"),
            }
        )

    for position, localization in enumerate(embedded.get("localizations") or []):
        loc_embedded = localization.get("_embedded", {})
        language = loc_embedded.get("language", {})
        scope = loc_embedded.get("localizationScope", {})
        output["product_localizations"].append(
            {
                "product_id": product_id,
                "position": position,
                "language_code": language.get("code"),
                "language_name": language.get("name"),
                "scope": scope.get("type"),
            }
        )

    requirement_position = 0
    for os_entry in embedded.get("supportedOperatingSystems") or []:
        operating_system = os_entry.get("operatingSystem", {})
        for requirement in os_entry.get("systemRequirements") or []:
            output["product_system_requirements"].append(
                {
                    "product_id": product_id,
                    "position": requirement_position,
                    "os_name": operating_system.get("name"),
                    "os_versions": operating_system.get("versions"),
                    "requirement_type": requirement.get("type"),
                    "description": plain_text(requirement.get("description")),
                }
            )
            requirement_position += 1

    rating_keys = {
        "esrbRating": "esrb",
        "pegiRating": "pegi",
        "uskRating": "usk",
        "brRating": "br",
        "gogRating": "gog",
    }
    detailed_rating_systems = set()
    for key, system in rating_keys.items():
        rating = embedded.get(key)
        if not rating:
            continue
        detailed_rating_systems.add(system)
        category = rating.get("category") or {}
        output["product_age_ratings"].append(
            {
                "product_id": product_id,
                "system": system,
                "age_rating": parse_int(rating.get("ageRating")),
                "category_name": category.get("name"),
            }
        )
        for descriptor in rating.get("contentDescriptors") or []:
            output["product_age_rating_descriptors"].append(
                {
                    "product_id": product_id,
                    "system": system,
                    "descriptor_id": parse_int(descriptor.get("id")),
                    "descriptor": (descriptor.get("descriptor") or "").strip() or None,
                }
            )

    for rating in catalog_product.get("ratings") or []:
        system = str(rating.get("name", "")).removesuffix("Rating").lower()
        if not system or system in detailed_rating_systems:
            continue
        output["product_age_ratings"].append(
            {
                "product_id": product_id,
                "system": system,
                "age_rating": parse_int(rating.get("ageRating")),
                "category_name": None,
            }
        )

    catalog_editions_by_id = {
        parse_int(edition.get("id")): edition for edition in catalog_product.get("editions") or []
    }
    detail_editions = embedded.get("editions") or []
    if detail_editions:
        edition_values = detail_editions
    else:
        edition_values = catalog_product.get("editions") or []
    for position, edition in enumerate(edition_values):
        edition_id = parse_int(edition.get("id"))
        catalog_edition = catalog_editions_by_id.get(edition_id, {})
        output["product_editions"].append(
            {
                "product_id": product_id,
                "position": position,
                "edition_product_id": edition_id,
                "edition_name": edition.get("name"),
                "has_product_card": edition.get("hasProductCard"),
                "is_root_edition": edition.get("isRootEdition", catalog_edition.get("isRootEdition")),
                "store_url": edition.get("_links", {}).get("self", {}).get("href"),
            }
        )

    for position, bonus in enumerate(embedded.get("bonuses") or []):
        bonus_type = bonus.get("type") or {}
        output["product_bonuses"].append(
            {
                "product_id": product_id,
                "position": position,
                "bonus_id": parse_int(bonus.get("id")),
                "bonus_name": bonus.get("name"),
                "bonus_type_name": bonus_type.get("name"),
                "bonus_type_slug": bonus_type.get("slug"),
            }
        )

    for position, video in enumerate(embedded.get("videos") or []):
        links = video.get("_links", {})
        output["product_videos"].append(
            {
                "product_id": product_id,
                "position": position,
                "provider": video.get("provider"),
                "video_id": video.get("videoId"),
                "embed_url": links.get("self", {}).get("href"),
                "thumbnail_url": links.get("thumbnail", {}).get("href"),
            }
        )

    for position, screenshot in enumerate(embedded.get("screenshots") or []):
        output["product_screenshots"].append(
            {
                "product_id": product_id,
                "position": position,
                "url_template": screenshot.get("_links", {}).get("self", {}).get("href"),
            }
        )

    for position, inclusion in enumerate((v2_item or {}).get("_links", {}).get("isIncludedInGames") or []):
        output["product_inclusions"].append(
            {
                "product_id": product_id,
                "position": position,
                "included_in_product_id": parse_int(inclusion.get("id")),
                "release_status": inclusion.get("releaseStatus"),
                "is_secret": inclusion.get("isSecret"),
            }
        )


def price_snapshot_row(product: dict[str, Any], snapshot_date: date) -> dict[str, Any] | None:
    if product["base_price"] is None and product["final_price"] is None:
        return None
    return {
        "product_id": product["product_id"],
        "date": snapshot_date,
        "currency": product["currency"],
        "base_price": product["base_price"],
        "final_price": product["final_price"],
        "discount_amount": product["discount_amount"],
        "discount_percent": product["discount_percent"],
    }


def normalize_snapshot(raw_dir: Path, snapshot_date_text: str) -> tuple[dict[str, list[dict[str, Any]]], dict[str, Any]]:
    snapshot_date = date.fromisoformat(snapshot_date_text)
    catalog_products = load_catalog_products(raw_dir, snapshot_date_text)
    v2_items = load_v2_items(raw_dir, snapshot_date_text)
    v2_details = load_v2_details(raw_dir, snapshot_date_text)
    v2_detail_failures = load_v2_detail_failures(raw_dir, snapshot_date_text)
    v2_by_id: dict[int, dict[str, Any]] = {}
    duplicate_v2_ids = 0
    for item in v2_items:
        product_id = parse_int(item.get("_embedded", {}).get("product", {}).get("id"))
        if product_id is None:
            continue
        if product_id in v2_by_id:
            duplicate_v2_ids += 1
            continue
        v2_by_id[product_id] = item

    table_names = [
        "products",
        "games",
        "prices_daily",
        "product_developers",
        "product_publishers",
        "product_genres",
        "product_tags",
        "product_features",
        "product_technologies",
        "product_localizations",
        "product_system_requirements",
        "product_age_ratings",
        "product_age_rating_descriptors",
        "product_editions",
        "product_bonuses",
        "product_videos",
        "product_screenshots",
        "product_inclusions",
    ]
    merged_v2_by_id: dict[int, dict[str, Any]] = {}
    for product_id, list_item in v2_by_id.items():
        merged_v2_by_id[product_id] = merge_v2_item(list_item, v2_details.get(product_id)) or {}
    for product_id, detail_item in v2_details.items():
        if product_id not in merged_v2_by_id:
            merged_v2_by_id[product_id] = detail_item

    output: dict[str, list[dict[str, Any]]] = {name: [] for name in table_names}

    for catalog_product in catalog_products:
        product_id = parse_int(catalog_product.get("id"))
        if product_id is None:
            continue
        v2_item = merged_v2_by_id.get(product_id)
        row = product_row(catalog_product, v2_item, snapshot_date)
        output["products"].append(row)
        if row["product_type"] in {"game", "pack"} and row["is_for_sale"]:
            output["games"].append(row)
        price_row = price_snapshot_row(row, snapshot_date)
        if price_row:
            output["prices_daily"].append(price_row)
        add_relation_rows(output, catalog_product, v2_item)

    output["products"].sort(key=lambda row: row["product_id"])
    output["games"].sort(key=lambda row: row["product_id"])
    output["prices_daily"].sort(key=lambda row: row["product_id"])

    catalog_index = load_index(raw_dir, "catalog", snapshot_date_text)
    v2_index = load_index(raw_dir, "v2", snapshot_date_text)
    v2_details_index = load_index(raw_dir, "v2_details", snapshot_date_text)
    game_pack_ids = {
        parse_int(product.get("id"))
        for product in catalog_products
        if product.get("productType") in {"game", "pack"}
    }
    game_pack_ids.discard(None)
    metadata = {
        "catalog_index": catalog_index,
        "v2_index": v2_index,
        "v2_details_index": v2_details_index,
        "catalog_products_loaded": len(catalog_products),
        "v2_items_loaded": len(v2_items),
        "v2_details_loaded": len(v2_details),
        "v2_detail_failures": len(v2_detail_failures),
        "duplicate_v2_ids": duplicate_v2_ids,
        "catalog_ids_without_v2": sum(
            1 for product in catalog_products if parse_int(product.get("id")) not in merged_v2_by_id
        ),
        "game_pack_ids_without_v2_details": len(game_pack_ids - set(v2_details)),
    }
    return output, metadata


def validate_tables(
    tables: dict[str, list[dict[str, Any]]], metadata: dict[str, Any]
) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []
    products = tables["products"]
    product_ids = [row["product_id"] for row in products]
    duplicate_count = len(product_ids) - len(set(product_ids))
    if duplicate_count:
        errors.append(f"products contains {duplicate_count} duplicate product IDs")
    missing_titles = sum(1 for row in products if not row["title"])
    if missing_titles:
        errors.append(f"products contains {missing_titles} rows without a title")
    missing_slugs = sum(1 for row in products if not row["slug"])
    if missing_slugs:
        errors.append(f"products contains {missing_slugs} rows without a slug")
    slugs = [row["slug"] for row in products if row["slug"]]
    duplicate_slugs = len(slugs) - len(set(slugs))
    if duplicate_slugs:
        errors.append(f"products contains {duplicate_slugs} duplicate slugs")

    expected_count = metadata.get("catalog_index", {}).get("expected_product_count")
    if expected_count is not None and len(products) != expected_count:
        warnings.append(
            f"catalog crawl has {len(products)} rows but the endpoint reported {expected_count}"
        )

    missing_v2 = metadata.get("catalog_ids_without_v2", 0)
    if missing_v2:
        warnings.append(f"{missing_v2} catalog products have no matching v2 metadata")
    if metadata.get("duplicate_v2_ids"):
        warnings.append(f"v2 crawl contains {metadata['duplicate_v2_ids']} duplicate product IDs")

    missing_details = metadata.get("game_pack_ids_without_v2_details", 0)
    detail_index = metadata.get("v2_details_index", {})
    if detail_index.get("skipped"):
        warnings.append("v2 detail crawl was skipped")
    elif missing_details:
        warnings.append(f"{missing_details} game or pack products have no v2 detail metadata")

    valid_ids = set(product_ids)
    for table_name, rows in tables.items():
        if table_name in {"products", "games", "prices_daily"}:
            continue
        missing_refs = sum(1 for row in rows if row["product_id"] not in valid_ids)
        if missing_refs:
            errors.append(f"{table_name} contains {missing_refs} rows with unknown product IDs")

    unresolved_inclusions = sum(
        1 for row in tables["product_inclusions"] if row["included_in_product_id"] not in valid_ids
    )
    if unresolved_inclusions:
        warnings.append(
            f"{unresolved_inclusions} inclusion rows reference products outside the current catalog"
        )
    unresolved_editions = sum(
        1 for row in tables["product_editions"] if row["edition_product_id"] not in valid_ids
    )
    if unresolved_editions:
        warnings.append(
            f"{unresolved_editions} edition rows reference products outside the current catalog"
        )

    price_keys = [(row["product_id"], row["date"], row["currency"]) for row in tables["prices_daily"]]
    duplicate_prices = len(price_keys) - len(set(price_keys))
    if duplicate_prices:
        errors.append(f"prices_daily contains {duplicate_prices} duplicate product/date/currency rows")

    negative_prices = sum(
        1
        for row in tables["prices_daily"]
        if (row["base_price"] is not None and row["base_price"] < 0)
        or (row["final_price"] is not None and row["final_price"] < 0)
    )
    if negative_prices:
        errors.append(f"prices_daily contains {negative_prices} negative prices")

    final_above_base = sum(
        1
        for row in tables["prices_daily"]
        if row["base_price"] is not None
        and row["final_price"] is not None
        and row["final_price"] > row["base_price"]
    )
    if final_above_base:
        warnings.append(f"{final_above_base} price rows have final_price above base_price")

    return {
        "valid": not errors,
        "errors": errors,
        "warnings": warnings,
        "counts": {name: len(rows) for name, rows in tables.items()},
    }


def rows_to_jsonable(value: Any) -> Any:
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return str(value)
    return value


def validation_json(validation: dict[str, Any]) -> str:
    return json.dumps(validation, ensure_ascii=False, indent=2, default=rows_to_jsonable)
