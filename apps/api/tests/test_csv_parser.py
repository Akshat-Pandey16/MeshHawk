from __future__ import annotations

from meshhawk.services.csv_parser import parse_airodump_csv

_SAMPLE = b"""BSSID, First time seen, Last time seen, channel, Power, ESSID
00:11:22:33:44:55, 2026-05-01 10:00:00, 2026-05-01 10:05:00, 6, -45, MyNetwork
AA:BB:CC:DD:EE:FF, 2026-05-01 10:00:01, 2026-05-01 10:04:00, 11, -60, Other

Station MAC, First time seen, Last time seen, Power, # packets, BSSID, Probed ESSIDs
11:22:33:44:55:66, 2026-05-01 10:00:05, 2026-05-01 10:04:30, -55, 12, 00:11:22:33:44:55,
"""


def test_parses_both_sections():
    sections = parse_airodump_csv(_SAMPLE)
    assert len(sections.networks) == 2
    assert sections.networks[0]["BSSID"] == "00:11:22:33:44:55"
    assert sections.networks[0]["ESSID"] == "MyNetwork"
    assert len(sections.stations) == 1
    assert sections.stations[0]["Station MAC"] == "11:22:33:44:55:66"


def test_empty_input_returns_empty_sections():
    sections = parse_airodump_csv(b"")
    assert sections.networks == []
    assert sections.stations == []


def test_single_section_only():
    one_section = b"BSSID, ESSID\n00:11:22:33:44:55, X\n"
    sections = parse_airodump_csv(one_section)
    assert len(sections.networks) == 1
    assert sections.stations == []
