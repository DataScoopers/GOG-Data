import argparse
import asyncio
import json
import sys
from datetime import UTC, datetime
from pathlib import Path

from .crawl import CrawlSettings, crawl
from .output import build_snapshot
from .site import export_site_data


def today() -> str:
    return datetime.now(UTC).date().isoformat()


def latest_snapshot_date(data_dir: Path) -> str:
    catalog_dir = data_dir / "raw" / "catalog"
    if not catalog_dir.exists():
        raise SystemExit("no crawled catalog snapshots found")
    candidates = sorted(path.name for path in catalog_dir.iterdir() if path.is_dir())
    if not candidates:
        raise SystemExit("no crawled catalog snapshots found")
    return candidates[-1]


def add_common_args(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--data-dir", type=Path, default=Path("data"))
    parser.add_argument("--snapshot-date", default=None)


def add_crawl_args(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--locale", default="en-US")
    parser.add_argument("--country-code", default="US")
    parser.add_argument("--currency-code", default="USD")
    parser.add_argument("--limit", type=int, default=100)
    parser.add_argument("--concurrency", type=int, default=4)
    parser.add_argument("--rate-limit", type=float, default=4.0)
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--skip-details", action="store_true")
    parser.add_argument("--detail-product-types", default="game,pack")
    parser.add_argument("--detail-max-age-days", type=int, default=30)


def crawl_settings_from_args(args: argparse.Namespace) -> CrawlSettings:
    snapshot_date = args.snapshot_date or today()
    return CrawlSettings(
        raw_dir=args.data_dir / "raw",
        snapshot_date=snapshot_date,
        locale=args.locale,
        country_code=args.country_code,
        currency_code=args.currency_code,
        limit=args.limit,
        concurrency=args.concurrency,
        rate_limit=args.rate_limit,
        force=args.force,
        crawl_details=not args.skip_details,
        detail_product_types=tuple(
            value.strip() for value in args.detail_product_types.split(",") if value.strip()
        ),
        detail_max_age_days=args.detail_max_age_days,
    )


def run_crawl(args: argparse.Namespace) -> dict:
    settings = crawl_settings_from_args(args)
    return asyncio.run(crawl(settings))


def run_build(args: argparse.Namespace) -> dict:
    snapshot_date = args.snapshot_date or latest_snapshot_date(args.data_dir)
    return build_snapshot(args.data_dir, snapshot_date, Path.cwd())


def run_export_site(args: argparse.Namespace) -> dict:
    snapshot_date = args.snapshot_date or latest_snapshot_date(args.data_dir)
    return export_site_data(args.data_dir, snapshot_date, args.site_dir)


def print_result(result: dict) -> None:
    print(json.dumps(result, indent=2, ensure_ascii=False, default=str))


def main() -> None:
    parser = argparse.ArgumentParser(prog="gog-data")
    subparsers = parser.add_subparsers(dest="command", required=True)

    crawl_parser = subparsers.add_parser("crawl", help="download raw catalog and metadata pages")
    add_common_args(crawl_parser)
    add_crawl_args(crawl_parser)

    build_parser = subparsers.add_parser("build", help="build CSV and Parquet tables")
    add_common_args(build_parser)

    export_parser = subparsers.add_parser("export-site", help="export compact JSON for the website")
    add_common_args(export_parser)
    export_parser.add_argument("--site-dir", type=Path, default=Path("site"))

    all_parser = subparsers.add_parser("all", help="crawl, then build")
    add_common_args(all_parser)
    add_crawl_args(all_parser)

    args = parser.parse_args()
    try:
        if args.command == "crawl":
            print_result(run_crawl(args))
        elif args.command == "build":
            print_result(run_build(args))
        elif args.command == "export-site":
            print_result(run_export_site(args))
        elif args.command == "all":
            crawl_result = run_crawl(args)
            build_args = argparse.Namespace(data_dir=args.data_dir, snapshot_date=args.snapshot_date)
            build_result = run_build(build_args)
            print_result({"crawl": crawl_result, "build": build_result})
    except (OSError, ValueError, RuntimeError) as exc:
        print(str(exc), file=sys.stderr)
        raise SystemExit(1) from exc


if __name__ == "__main__":
    main()
