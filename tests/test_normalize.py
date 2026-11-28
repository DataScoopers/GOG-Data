from decimal import Decimal

from gog_data.crawl import write_json_gz
from gog_data.normalize import (
    normalize_snapshot,
    parse_discount_percent,
    plain_text,
    validate_tables,
)
from gog_data.output import write_table_files
from gog_data.tables import TABLE_SCHEMAS


def make_raw(tmp_path):
    catalog_page = {
        "productCount": 1,
        "products": [
            {
                "id": "123",
                "slug": "example-game",
                "title": "Example Game",
                "productType": "game",
                "productState": "default",
                "releaseDate": "1998.07.31",
                "storeReleaseDate": "2008.07.14",
                "developers": ["Example Studio"],
                "publishers": ["Example Publisher"],
                "operatingSystems": ["windows", "osx"],
                "price": {
                    "discount": "-30%",
                    "finalMoney": {"amount": "10.49", "currency": "USD", "discount": "4.50"},
                    "baseMoney": {"amount": "14.99", "currency": "USD"},
                },
                "reviewsRating": 43,
                "reviewsCount": 780,
                "genres": [{"name": "Strategy", "slug": "strategy"}],
                "tags": [{"name": "Classic", "slug": "classic"}],
                "storeLink": "https://www.gog.com/en/game/example_game",
                "coverHorizontal": "https://images.example/horizontal.jpg",
                "coverVertical": "https://images.example/vertical.jpg",
            }
        ],
    }
    v2_page = {
        "page": 1,
        "pages": 1,
        "_embedded": {
            "items": [
                {
                    "releaseStatus": "default",
                    "inDevelopment": {"active": False},
                    "isUsingDosBox": False,
                    "bundleType": "standard_bundle",
                    "size": 206,
                    "technologies": [
                        {"slug": "dosbox", "name": "DOSBox", "url": "https://www.dosbox.com/"}
                    ],
                    "additionalRequirements": "None",
                    "_links": {
                        "store": {"href": "https://www.gog.com/en/game/example_game"},
                        "support": {"href": "https://www.gog.com/support/example_game"},
                        "forum": {"href": "https://www.gog.com/forum/example"},
                        "icon": {"href": "https://images.example/icon.png"},
                        "isIncludedInGames": [
                            {"id": 456, "releaseStatus": "default", "isSecret": False}
                        ],
                    },
                    "_embedded": {
                        "productType": "GAME",
                        "product": {
                            "id": 123,
                            "title": "Example Game",
                            "isAvailableForSale": True,
                            "isVisibleInCatalog": True,
                            "isPreorder": False,
                            "isSecret": False,
                            "isInstallable": True,
                            "globalReleaseDate": "1998-07-31T00:00:00+02:00",
                            "gogReleaseDate": "2008-07-14T23:00:00+02:00",
                            "_links": {
                                "checkout": {"href": "https://www.gog.com/en/checkout/manual/123"}
                            },
                        },
                        "developers": [{"name": "Example Studio", "searchIndex": "example-studio"}],
                        "publishers": [
                            {"name": "Example Publisher", "searchIndex": "example-publisher"}
                        ],
                        "tags": [{"id": 1, "name": "Strategy", "slug": "strategy", "level": 1}],
                        "properties": [{"name": "Classic", "slug": "classic"}],
                        "features": [{"id": "single", "name": "Single-player"}],
                        "localizations": [
                            {
                                "_embedded": {
                                    "language": {"code": "en", "name": "English"},
                                    "localizationScope": {"type": "text"},
                                }
                            }
                        ],
                        "supportedOperatingSystems": [
                            {
                                "operatingSystem": {"name": "windows", "versions": "Windows"},
                                "systemRequirements": [
                                    {
                                        "type": "minimum",
                                        "description": "1 GHz processor",
                                        "requirements": [],
                                    }
                                ],
                            }
                        ],
                        "esrbRating": {
                            "ageRating": 13,
                            "category": {"name": "Teen"},
                            "contentDescriptors": [{"id": 1, "descriptor": "Violence"}],
                        },
                        "editions": [
                            {
                                "id": 123,
                                "name": "Standard Edition",
                                "hasProductCard": True,
                                "_links": {"self": {"href": "https://www.gog.com/en/game/example_game"}},
                            }
                        ],
                        "bonuses": [
                            {
                                "id": 9,
                                "name": "Wallpapers",
                                "type": {"name": "wallpapers", "slug": "wallpapers"},
                            }
                        ],
                        "videos": [
                            {
                                "provider": "youtube",
                                "videoId": "abc",
                                "_links": {
                                    "self": {"href": "https://www.youtube.com/embed/abc"},
                                    "thumbnail": {"href": "https://img.youtube.com/vi/abc/hqdefault.jpg"},
                                },
                            }
                        ],
                        "screenshots": [
                            {"_links": {"self": {"href": "https://images.example/shot.jpg"}}}
                        ],
                        "series": {"id": 7, "name": "Example Series"},
                    },
                }
            ]
        },
    }
    raw = tmp_path / "raw"
    for kind, page in [("catalog", catalog_page), ("v2", v2_page)]:
        pages = raw / kind / "2026-01-02" / "pages"
        pages.mkdir(parents=True)
        write_json_gz(pages / "page_00001.json.gz", page)
        write_json_gz(raw / kind / "2026-01-02" / "index.json.gz", {"expected_product_count": 1})
    return raw


def test_parse_discount_percent():
    assert parse_discount_percent("-30%") == 30
    assert parse_discount_percent("5%") == 5
    assert parse_discount_percent(None) is None


def test_plain_text_removes_markup():
    assert plain_text('<p>Windows 10<br>64-bit&nbsp;required</p>') == 'Windows 10\n64-bit required'
    assert plain_text('plain text') == 'plain text'
    assert plain_text('') is None


def test_normalize_snapshot(tmp_path):
    raw = make_raw(tmp_path)
    tables, metadata = normalize_snapshot(raw, "2026-01-02")
    product = tables["products"][0]
    assert product["product_id"] == 123
    assert product["title"] == "Example Game"
    assert product["base_price"] == Decimal("14.99")
    assert product["discount_percent"] == 30
    assert product["reviews_rating"] == Decimal("4.3")
    assert product["os_windows"] is True
    assert product["os_macos"] is True
    assert product["os_linux"] is False
    assert product["series_name"] == "Example Series"
    assert product["size_mb"] == 206
    assert product["bundle_type"] == "standard_bundle"
    assert tables["product_technologies"][0]["technology_slug"] == "dosbox"
    assert len(tables["games"]) == 1
    assert len(tables["prices_daily"]) == 1
    assert tables["product_developers"][0]["developer_name"] == "Example Studio"
    assert tables["product_system_requirements"][0]["description"] == "1 GHz processor"
    assert tables["product_inclusions"][0]["included_in_product_id"] == 456

    validation = validate_tables(tables, metadata)
    assert validation["valid"] is True


def test_coming_soon_game_is_not_in_games(tmp_path):
    raw = make_raw(tmp_path)
    catalog_path = raw / "catalog" / "2026-01-02" / "pages" / "page_00001.json.gz"
    from gog_data.crawl import read_json_gz

    page = read_json_gz(catalog_path)
    coming_soon = dict(page["products"][0])
    coming_soon["id"] = "124"
    coming_soon["title"] = "Unreleased Game"
    coming_soon["productState"] = "coming-soon"
    coming_soon["price"] = None
    page["products"].append(coming_soon)
    write_json_gz(catalog_path, page)

    tables, _ = normalize_snapshot(raw, "2026-01-02")
    assert len(tables["products"]) == 2
    assert [row["product_id"] for row in tables["games"]] == [123]


def test_write_table_files(tmp_path):
    rows = [
        {
            "product_id": 123,
            "date": __import__("datetime").date(2026, 1, 2),
            "currency": "USD",
            "base_price": Decimal("14.99"),
            "final_price": Decimal("10.49"),
            "discount_amount": Decimal("4.50"),
            "discount_percent": 30,
        }
    ]
    write_table_files(tmp_path, "prices_daily", rows, TABLE_SCHEMAS["prices_daily"])
    assert (tmp_path / "prices_daily.parquet").exists()
    assert (tmp_path / "prices_daily.csv").read_text().splitlines()[1].startswith("123,2026-01-02")


def test_build_snapshot_writes_manifest_and_checksums(tmp_path):
    from gog_data.output import build_snapshot

    data_dir = tmp_path / "data"
    make_raw(data_dir)
    result = build_snapshot(data_dir, "2026-01-02", tmp_path)
    dist = data_dir / "dist" / "2026-01-02"
    assert result["validation"]["valid"] is True
    assert (dist / "manifest.json").exists()
    assert (dist / "validation.json").exists()
    assert (dist / "checksums.sha256").exists()
    checksum_lines = (dist / "checksums.sha256").read_text().splitlines()
    assert any(line.endswith("  products.parquet") for line in checksum_lines)


def test_v2_detail_falls_back_to_previous_snapshot(tmp_path):
    raw = make_raw(tmp_path)
    detail_dir = raw / "v2_details" / "2026-01-01" / "products"
    detail_dir.mkdir(parents=True)
    detail = {
        "_embedded": {
            "product": {"id": 123},
            "properties": [{"name": "Detail-only", "slug": "detail-only"}],
        },
        "_links": {},
    }
    write_json_gz(detail_dir / "123.json.gz", detail)

    tables, metadata = normalize_snapshot(raw, "2026-01-02")
    assert metadata["v2_details_loaded"] == 1
    assert any(row["tag_slug"] == "detail-only" for row in tables["product_tags"])


def test_export_site_data(tmp_path):
    from gog_data.output import build_snapshot
    from gog_data.site import export_site_data

    data_dir = tmp_path / "data"
    make_raw(data_dir)
    build_snapshot(data_dir, "2026-01-02", tmp_path)
    result = export_site_data(data_dir, "2026-01-02", tmp_path / "site")
    assert result["product_count"] == 1
    products_path = tmp_path / "site" / "public" / "data" / "products.json"
    assert products_path.exists()
    assert b'"snapshotDate":"2026-01-02"' in products_path.read_bytes()
    assert b'"requirements"' not in products_path.read_bytes()
    details_path = tmp_path / "site" / "public" / "data" / "details.json"
    assert details_path.exists()
    assert b'"requirements"' in details_path.read_bytes()
