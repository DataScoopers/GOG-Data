# GOG data snapshot

This directory contains one dated snapshot of GOG store metadata. The scope is the US storefront in English with USD prices.

`products` contains games, packs, DLC, and extras. `games` contains for-sale products where `product_type` is `game` or `pack`. Relationship tables use `product_id` as the key.

Every table is present as CSV and Parquet. Both formats contain the same rows. Parquet preserves dates, timestamps, Booleans, integers, and decimal prices.

Start with these files:

- `manifest.json` for snapshot scope and row counts
- `validation.json` for validation results
- `DATA_DICTIONARY.md` for table and column definitions
- `DATA_NOTICE.md` for redistribution notes
- `DATA_LICENSE.md` for dataset compilation rights
- `DISCLAIMER.md` for the project disclaimer
- `checksums.sha256` for file checksums

The tables omit long descriptions, changelogs, review text, and downloaded images or videos.
