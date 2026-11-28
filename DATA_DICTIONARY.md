# Data dictionary

All tables use `product_id` as the product key. Positions are zero-based. Dates use ISO format in CSV files. Parquet files use typed date, timestamp, integer, Boolean, and decimal columns. HTML in requirements fields is converted to plain text.

Prices are in USD for the US storefront. Money columns have two decimal places. Detail-only fields are collected for games and packs. DLC rows still include catalog and v2 list fields.

## products

One row per product returned by the storefront catalog. Includes games, packs, DLC, and extras.

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| slug | store page slug |
| title | product title |
| product_type | `game`, `pack`, `dlc`, or `extras` |
| product_state | catalog product state |
| release_status | v2 release status |
| bundle_type | bundle type for products that are bundles |
| is_available_for_sale | v2 sale flag |
| is_for_sale | derived sale flag. True when the catalog returned a price |
| is_visible_in_catalog | v2 catalog visibility flag |
| is_preorder | preorder flag |
| is_secret | secret product flag |
| is_installable | installable product flag |
| in_development | active development flag |
| is_using_dosbox | DOSBox flag |
| size_mb | install or download size in megabytes when GOG provides it. Zero is treated as unknown |
| release_date | original release date from the catalog |
| store_release_date | GOG store release date from the catalog |
| global_release_at | global release timestamp from v2 |
| gog_release_at | GOG release timestamp from v2 |
| base_price | base price before discount |
| final_price | current price after discount |
| discount_amount | base price minus final price when present |
| discount_percent | discount percentage as a positive integer |
| currency | ISO currency code |
| reviews_rating | average user rating on a 1 to 5 scale, rounded by GOG to one decimal. Empty when there are no reviews |
| reviews_count | number of catalog reviews |
| os_windows | Windows support |
| os_macos | macOS support. GOG calls this `osx` in some responses |
| os_linux | Linux support |
| series_id | GOG series ID |
| series_name | GOG series name |
| store_url | store page URL |
| support_url | support page URL |
| forum_url | forum URL |
| pcgamingwiki_url | PCGamingWiki resolver URL for the GOG product ID |
| protondb_search_url | ProtonDB title search URL for Windows games and packs |
| checkout_url | checkout URL |
| cover_horizontal_url | horizontal cover image URL |
| cover_vertical_url | vertical cover image URL |
| logo_url | catalog logo URL |
| icon_url | icon URL |
| box_art_url | box art URL |
| background_image_url | background image URL |
| galaxy_background_image_url | Galaxy background image URL |
| additional_requirements | short requirements note from v2 |
| source_snapshot_date | snapshot date |

## games

Same schema as `products`. Contains rows where `product_type` is `game` or `pack` and GOG returned a price.

## prices_daily

One row per product per snapshot date when price data exists.

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| date | snapshot date |
| currency | ISO currency code |
| base_price | base price before discount |
| final_price | price after discount |
| discount_amount | discount amount |
| discount_percent | discount percentage as a positive integer |

## product_developers

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | developer order |
| developer_name | developer name |
| developer_key | GOG search key when present |

## product_publishers

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | publisher order |
| publisher_name | publisher name |
| publisher_key | GOG search key when present |

## product_genres

GOG taxonomy genres from v2 detail metadata when available. Catalog genres are used as a fallback.

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | genre order |
| genre_id | numeric genre ID when present |
| genre_name | genre name |
| genre_slug | genre slug |
| level | hierarchy level when present |

## product_tags

Store tags from v2 detail metadata when available. Catalog tags are used as a fallback.

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | tag order |
| tag_name | tag name |
| tag_slug | tag slug |

## product_features

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | feature order |
| feature_id | feature ID |
| feature_name | feature name |

## product_technologies

Compatibility or runtime technologies such as DOSBox.

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | technology order |
| technology_name | technology name |
| technology_slug | technology slug |
| technology_url | technology project URL |

## product_localizations

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | localization order |
| language_code | language code |
| language_name | language name |
| scope | `audio` or `text` |

## product_system_requirements

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | requirement order |
| os_name | operating system name |
| os_versions | operating system versions |
| requirement_type | usually `minimum` or `recommended` |
| description | requirement text |

## product_age_ratings

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| system | `esrb`, `pegi`, `usk`, `br`, or `gog` |
| age_rating | numeric age rating |
| category_name | rating category when present |

## product_age_rating_descriptors

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| system | rating system |
| descriptor_id | descriptor ID when present |
| descriptor | content descriptor |

## product_editions

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | edition order |
| edition_product_id | product ID for the edition |
| edition_name | edition name |
| has_product_card | whether the edition has a store card |
| is_root_edition | whether this is the root edition when GOG provides the flag |
| store_url | edition store URL |

## product_bonuses

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | bonus order |
| bonus_id | bonus item ID |
| bonus_name | bonus item name |
| bonus_type_name | bonus type name |
| bonus_type_slug | bonus type slug |

## product_videos

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | video order |
| provider | video provider |
| video_id | provider video ID |
| embed_url | embed URL |
| thumbnail_url | thumbnail URL |

## product_screenshots

| column | meaning |
| --- | --- |
| product_id | GOG product ID |
| position | screenshot order |
| url_template | image URL template. Replace `{formatter}` with a supported size or formatter |

## product_inclusions

Rows link a product to products or packs that include it.

| column | meaning |
| --- | --- |
| product_id | included product ID |
| position | relationship order |
| included_in_product_id | containing product ID |
| release_status | containing product release status |
| is_secret | containing product secrecy flag |
