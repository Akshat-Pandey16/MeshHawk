from __future__ import annotations

import csv
import io
from dataclasses import dataclass


@dataclass(slots=True)
class CsvSections:
    networks: list[dict[str, str]]
    stations: list[dict[str, str]]


def _split_sections(text: str) -> tuple[str, str]:
    parts = text.split("\n\n", 1)
    if len(parts) != 2:
        return parts[0], ""
    return parts[0], parts[1]


def _read_section(raw: str) -> list[dict[str, str]]:
    raw = raw.strip("\n")
    if not raw:
        return []
    reader = csv.DictReader(io.StringIO(raw), skipinitialspace=True)
    rows: list[dict[str, str]] = []
    for row in reader:
        rows.append({(k or "").strip(): (v or "").strip() for k, v in row.items() if k})
    return rows


def parse_airodump_csv(payload: bytes) -> CsvSections:
    text = payload.decode("utf-8", errors="replace")
    first_raw, second_raw = _split_sections(text)
    return CsvSections(
        networks=_read_section(first_raw),
        stations=_read_section(second_raw),
    )
