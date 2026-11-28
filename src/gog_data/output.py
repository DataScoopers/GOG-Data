import csv
import hashlib
import json
import shutil
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

import pyarrow as pa
import pyarrow.parquet as pq

from .normalize import normalize_snapshot, validate_tables, validation_json
from .tables import TABLE_SCHEMAS


def csv_value(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return format(value, "f")
    return str(value)


def write_csv(path: Path, rows: list[dict[str, Any]], schema: pa.Schema) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=schema.names, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({name: csv_value(row.get(name)) for name in schema.names})


def write_parquet(path: Path, rows: list[dict[str, Any]], schema: pa.Schema) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    table = pa.Table.from_pylist(rows, schema=schema)
    pq.write_table(table, path, compression="zstd")


def write_table_files(directory: Path, name: str, rows: list[dict[str, Any]], schema: pa.Schema) -> None:
    write_parquet(directory / f"{name}.parquet", rows, schema)
    write_csv(directory / f"{name}.csv", rows, schema)


def merge_price_history(
    current_rows: list[dict[str, Any]], history_dir: Path, snapshot_date: date
) -> list[dict[str, Any]]:
    history_dir.mkdir(parents=True, exist_ok=True)
    parquet_path = history_dir / "prices_daily.parquet"
    rows: list[dict[str, Any]] = []
    if parquet_path.exists():
        existing = pq.read_table(parquet_path).to_pylist()
        rows.extend(row for row in existing if row["date"] != snapshot_date)
    rows.extend(current_rows)
    rows.sort(key=lambda row: (row["date"], row["product_id"]))
    write_table_files(history_dir, "prices_daily", rows, TABLE_SCHEMAS["prices_daily"])
    return rows


def sha256sum(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_checksums(directory: Path) -> None:
    files = sorted(
        path for path in directory.iterdir() if path.is_file() and path.name != "checksums.sha256"
    )
    lines = []
    for path in files:
        lines.append(f"{sha256sum(path)}  {path.name}")
    (directory / "checksums.sha256").write_text("\n".join(lines) + "\n", encoding="utf-8")


def copy_public_docs(project_root: Path, dist_dir: Path) -> list[str]:
    copied = []
    doc_names = ["DATASET_README.md", "DATA_DICTIONARY.md", "DATA_NOTICE.md", "DISCLAIMER.md", "DATA_LICENSE.md", "LICENSE"]
    for name in doc_names:
        source = project_root / name
        if source.exists():
            shutil.copyfile(source, dist_dir / name)
            copied.append(name)
    return copied


def build_snapshot(data_dir: Path, snapshot_date_text: str, project_root: Path) -> dict[str, Any]:
    raw_dir = data_dir / "raw"
    dist_dir = data_dir / "dist" / snapshot_date_text
    history_dir = data_dir / "history"
    snapshot_date = date.fromisoformat(snapshot_date_text)

    tables, metadata = normalize_snapshot(raw_dir, snapshot_date_text)
    validation = validate_tables(tables, metadata)
    if validation["errors"]:
        raise ValueError(validation_json(validation))

    tables["prices_daily"] = merge_price_history(
        tables["prices_daily"], history_dir, snapshot_date
    )
    validation = validate_tables(tables, metadata)
    if validation["errors"]:
        raise ValueError(validation_json(validation))

    dist_dir.mkdir(parents=True, exist_ok=True)
    for pattern in ("*.csv", "*.parquet"):
        for stale_file in dist_dir.glob(pattern):
            stale_file.unlink()
    for name, schema in TABLE_SCHEMAS.items():
        write_table_files(dist_dir, name, tables[name], schema)

    validation_path = dist_dir / "validation.json"
    validation_path.write_text(validation_json(validation) + "\n", encoding="utf-8")
    copied_docs = copy_public_docs(project_root, dist_dir)

    manifest = {
        "dataset": "gog-data",
        "schema_version": 1,
        "snapshot_date": snapshot_date_text,
        "built_at": datetime.now(UTC).isoformat(),
        "source": {
            "catalog": "https://catalog.gog.com/v1/catalog",
            "v2_games": "https://api.gog.com/v2/games",
            "v2_game_details": "https://api.gog.com/v2/games/{product_id}",
            "locale": metadata.get("catalog_index", {}).get("locale", "en-US"),
            "country_code": metadata.get("catalog_index", {}).get("country_code", "US"),
            "currency": metadata.get("catalog_index", {}).get("currency_code", "USD"),
        },
        "scope": {
            "product_types": ["game", "pack", "dlc", "extras"],
            "games_table_product_types": ["game", "pack"],
            "detail_product_types": metadata.get("v2_details_index", {}).get(
                "detail_product_types", []
            ),
            "excluded_content": [
                "long descriptions",
                "changelogs",
                "review text",
                "downloaded images or videos",
            ],
        },
        "counts": validation["counts"],
        "warnings": validation["warnings"],
        "copied_docs": copied_docs,
    }
    (dist_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    write_checksums(dist_dir)
    return {
        "dist_dir": str(dist_dir),
        "manifest": manifest,
        "validation": validation,
    }
