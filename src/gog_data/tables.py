import pyarrow as pa

PRODUCTS_SCHEMA = pa.schema(
    [
        ("product_id", pa.int64()),
        ("slug", pa.string()),
        ("title", pa.string()),
        ("product_type", pa.string()),
        ("product_state", pa.string()),
        ("release_status", pa.string()),
        ("bundle_type", pa.string()),
        ("is_available_for_sale", pa.bool_()),
        ("is_for_sale", pa.bool_()),
        ("is_visible_in_catalog", pa.bool_()),
        ("is_preorder", pa.bool_()),
        ("is_secret", pa.bool_()),
        ("is_installable", pa.bool_()),
        ("in_development", pa.bool_()),
        ("is_using_dosbox", pa.bool_()),
        ("size_mb", pa.int64()),
        ("release_date", pa.date32()),
        ("store_release_date", pa.date32()),
        ("global_release_at", pa.timestamp("us", tz="UTC")),
        ("gog_release_at", pa.timestamp("us", tz="UTC")),
        ("base_price", pa.decimal128(10, 2)),
        ("final_price", pa.decimal128(10, 2)),
        ("discount_amount", pa.decimal128(10, 2)),
        ("discount_percent", pa.int32()),
        ("currency", pa.string()),
        ("reviews_rating", pa.decimal128(3, 1)),
        ("reviews_count", pa.int64()),
        ("os_windows", pa.bool_()),
        ("os_macos", pa.bool_()),
        ("os_linux", pa.bool_()),
        ("series_id", pa.int64()),
        ("series_name", pa.string()),
        ("store_url", pa.string()),
        ("support_url", pa.string()),
        ("forum_url", pa.string()),
        ("pcgamingwiki_url", pa.string()),
        ("protondb_search_url", pa.string()),
        ("checkout_url", pa.string()),
        ("cover_horizontal_url", pa.string()),
        ("cover_vertical_url", pa.string()),
        ("logo_url", pa.string()),
        ("icon_url", pa.string()),
        ("box_art_url", pa.string()),
        ("background_image_url", pa.string()),
        ("galaxy_background_image_url", pa.string()),
        ("additional_requirements", pa.string()),
        ("source_snapshot_date", pa.date32()),
    ]
)

PRICES_DAILY_SCHEMA = pa.schema(
    [
        ("product_id", pa.int64()),
        ("date", pa.date32()),
        ("currency", pa.string()),
        ("base_price", pa.decimal128(10, 2)),
        ("final_price", pa.decimal128(10, 2)),
        ("discount_amount", pa.decimal128(10, 2)),
        ("discount_percent", pa.int32()),
    ]
)

TABLE_SCHEMAS = {
    "products": PRODUCTS_SCHEMA,
    "games": PRODUCTS_SCHEMA,
    "prices_daily": PRICES_DAILY_SCHEMA,
    "product_developers": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("developer_name", pa.string()),
            ("developer_key", pa.string()),
        ]
    ),
    "product_publishers": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("publisher_name", pa.string()),
            ("publisher_key", pa.string()),
        ]
    ),
    "product_genres": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("genre_id", pa.int64()),
            ("genre_name", pa.string()),
            ("genre_slug", pa.string()),
            ("level", pa.int32()),
        ]
    ),
    "product_tags": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("tag_name", pa.string()),
            ("tag_slug", pa.string()),
        ]
    ),
    "product_technologies": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("technology_name", pa.string()),
            ("technology_slug", pa.string()),
            ("technology_url", pa.string()),
        ]
    ),
    "product_features": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("feature_id", pa.string()),
            ("feature_name", pa.string()),
        ]
    ),
    "product_localizations": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("language_code", pa.string()),
            ("language_name", pa.string()),
            ("scope", pa.string()),
        ]
    ),
    "product_system_requirements": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("os_name", pa.string()),
            ("os_versions", pa.string()),
            ("requirement_type", pa.string()),
            ("description", pa.string()),
        ]
    ),
    "product_age_ratings": pa.schema(
        [
            ("product_id", pa.int64()),
            ("system", pa.string()),
            ("age_rating", pa.int32()),
            ("category_name", pa.string()),
        ]
    ),
    "product_age_rating_descriptors": pa.schema(
        [
            ("product_id", pa.int64()),
            ("system", pa.string()),
            ("descriptor_id", pa.int64()),
            ("descriptor", pa.string()),
        ]
    ),
    "product_editions": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("edition_product_id", pa.int64()),
            ("edition_name", pa.string()),
            ("has_product_card", pa.bool_()),
            ("is_root_edition", pa.bool_()),
            ("store_url", pa.string()),
        ]
    ),
    "product_bonuses": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("bonus_id", pa.int64()),
            ("bonus_name", pa.string()),
            ("bonus_type_name", pa.string()),
            ("bonus_type_slug", pa.string()),
        ]
    ),
    "product_videos": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("provider", pa.string()),
            ("video_id", pa.string()),
            ("embed_url", pa.string()),
            ("thumbnail_url", pa.string()),
        ]
    ),
    "product_screenshots": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("url_template", pa.string()),
        ]
    ),
    "product_inclusions": pa.schema(
        [
            ("product_id", pa.int64()),
            ("position", pa.int32()),
            ("included_in_product_id", pa.int64()),
            ("release_status", pa.string()),
            ("is_secret", pa.bool_()),
        ]
    ),
}
