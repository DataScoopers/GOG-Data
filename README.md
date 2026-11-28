# GOG Data

GOG Data builds dated CSV and Parquet snapshots of GOG store metadata. It is meant as a data source for launchers, self-hosted services, websites, and research. It also builds a static search and chart site for the latest snapshot.

The crawler uses public JSON endpoints. It does not scrape HTML or use browser automation. The default scope is the US storefront in English with USD prices.

## Data

The main tables are:

- `products`: games, packs, DLC, and extras
- `games`: game and pack rows with a current price
- `prices_daily`: price rows keyed by product and snapshot date
- Relationship tables for developers, publishers, genres, tags, features, localizations, ratings, editions, bonuses, videos, screenshots, technologies, system requirements, and pack inclusions

Every table is written as CSV and Parquet. Each snapshot includes a manifest, validation report, checksums, schema documentation, and legal notices.

Long descriptions, changelogs, review text, and downloaded media are not included. Image and video fields contain remote URLs.

See [DATA_DICTIONARY.md](DATA_DICTIONARY.md) for the schema and [DATA_NOTICE.md](DATA_NOTICE.md) for data redistribution notes.

## Build a snapshot

Install dependencies:

```sh
uv sync
```

Crawl GOG and build the tables:

```sh
uv run gog-data all
```

Output is written to `data/dist/YYYY-MM-DD`. Raw API responses are written to `data/raw` and are not release artifacts.

Useful variants:

```sh
uv run gog-data crawl --rate-limit 4 --concurrency 4
uv run gog-data build --snapshot-date 2026-11-28
uv run gog-data crawl --detail-product-types game,pack,dlc
uv run gog-data crawl --force
```

Detail metadata for games and packs is cached for 30 days by default. The crawler uses rate limiting, retries, and backoff.

## Run the site

Export compact JSON for the site after building a snapshot:

```sh
uv run gog-data export-site
```

Install and start the frontend:

```sh
cd site
pnpm install
pnpm dev
```

The production site is static. It reads generated JSON from `site/public/data`, so no backend is required. It includes grid and table catalog views, interactive charts, price history, dark mode, product details, and links to store, support, forum, PCGamingWiki, and ProtonDB pages when a useful link can be constructed.

## Automation

The weekly GitHub Actions workflow runs on Monday at 04:17 UTC. It crawls at four requests per second or less, reuses cached detail metadata, builds the dataset, creates a dated GitHub release, exports the site data, and deploys GitHub Pages.

The pull request workflow runs Python checks, package build checks, and the frontend typecheck and production build.

## Legal

This is an independent project. It is not affiliated with, endorsed by, or sponsored by GOG, CD PROJEKT, or any game publisher.

The BSD Zero Clause License covers only the source code in this repository. CC0 1.0 covers only compilation and database rights controlled by the maintainer. Neither document grants rights to GOG store content, game metadata, images, videos, trademarks, or other third-party material.

Read [DISCLAIMER.md](DISCLAIMER.md) and [DATA_NOTICE.md](DATA_NOTICE.md) before using or redistributing generated data.

## Development

Python checks:

```sh
uv run pytest -q
uv run ruff check src tests
```

Frontend checks:

```sh
cd site
pnpm typecheck
pnpm build
```

Tests use local fixtures and do not call GOG.

## License

0BSD for the code. CC0 1.0 for compilation and database rights controlled by the maintainer. See [LICENSE](LICENSE) and [DATA_LICENSE.md](DATA_LICENSE.md).
