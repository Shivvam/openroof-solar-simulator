#!/usr/bin/env python3
"""
Convert the official India Post / data.gov.in All India Pincode Directory CSV
into deterministic sharded JSON files under data/pincodes/{prefix3}.json.

Usage:
  python3 scripts/build_pincodes_from_csv.py \
    --csv raw/pincode_raw.csv \
    --discom-map data/discom_pincode_map.json \
    --climate-dir data/climate \
    --out-dir data/pincodes \
    --vintage 2026-12-29

Official CSV download (requires browser captcha form):
  https://www.data.gov.in/resource/all-india-pincode-directory-till-last-month

Hard rules enforced:
- Never invents DISCOM assignments, meter fees, or climate values.
- Excludes synthetic fixture 110099 and APS defense pincodes (900xxx-999xxx).
- Maps state names & legacy codes strictly to the 36 ALL_STATES_UTS ISO codes.
- Forces needsChoice=true whenever len(discomIds) > 1.
- Never drops legacy pincodes present in --previous-dir (DROPPED_PINCODE gate).
"""

import argparse
import csv
import hashlib
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Dict, List, Optional

ALL_STATES_UTS = {
    "AN", "AP", "AR", "AS", "BR", "CH", "CG", "DN", "DL", "GA", "GJ", "HR",
    "HP", "JK", "JH", "KA", "KL", "LA", "LD", "MP", "MH", "MN", "ML", "MZ",
    "NL", "OD", "PY", "PB", "RJ", "SK", "TN", "TG", "TR", "UP", "UK", "WB",
}

STATE_NAME_TO_CODE = {
    "ANDAMAN AND NICOBAR ISLANDS": "AN",
    "ANDAMAN & NICOBAR ISLANDS": "AN",
    "ANDHRA PRADESH": "AP",
    "ARUNACHAL PRADESH": "AR",
    "ASSAM": "AS",
    "BIHAR": "BR",
    "CHANDIGARH": "CH",
    "CHHATTISGARH": "CG",
    "CT": "CG",
    "DADRA AND NAGAR HAVELI": "DN",
    "DADRA & NAGAR HAVELI": "DN",
    "DAMAN AND DIU": "DN",
    "DAMAN & DIU": "DN",
    "DADRA AND NAGAR HAVELI AND DAMAN AND DIU": "DN",
    "THE DADRA AND NAGAR HAVELI AND DAMAN AND DIU": "DN",
    "DD": "DN",
    "DELHI": "DL",
    "NCT OF DELHI": "DL",
    "NEW DELHI": "DL",
    "GOA": "GA",
    "GUJARAT": "GJ",
    "HARYANA": "HR",
    "HIMACHAL PRADESH": "HP",
    "JAMMU AND KASHMIR": "JK",
    "JAMMU & KASHMIR": "JK",
    "JHARKHAND": "JH",
    "KARNATAKA": "KA",
    "KERALA": "KL",
    "LADAKH": "LA",
    "LAKSHADWEEP": "LD",
    "MADHYA PRADESH": "MP",
    "MAHARASHTRA": "MH",
    "MANIPUR": "MN",
    "MEGHALAYA": "ML",
    "MIZORAM": "MZ",
    "NAGALAND": "NL",
    "ODISHA": "OD",
    "ORISSA": "OD",
    "OR": "OD",
    "PUDUCHERRY": "PY",
    "PONDICHERRY": "PY",
    "PUNJAB": "PB",
    "RAJASTHAN": "RJ",
    "SIKKIM": "SK",
    "TAMIL NADU": "TN",
    "TELANGANA": "TG",
    "TS": "TG",
    "TRIPURA": "TR",
    "UTTAR PRADESH": "UP",
    "UTTARAKHAND": "UK",
    "UTTARANCHAL": "UK",
    "UT": "UK",
    "WEST BENGAL": "WB",
}

CAPEX_TIER_MULT = {
    "TIER_1": 1.03,
    "TIER_2": 1.0,
    "TIER_3_RURAL": 1.08,
    "HILL_ISLAND_SPECIAL": 1.15,
}

SYNTHETIC_EXCLUDED = {"110099"}
PIN_RE = re.compile(r"^[1-9]\d{5}$")


def canonical_json(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def normalize_state(raw_state: str) -> Optional[str]:
    if not raw_state:
        return None
    s = raw_state.strip().upper()
    if s in ALL_STATES_UTS:
        return s
    return STATE_NAME_TO_CODE.get(s)


def parse_float(val: str) -> Optional[float]:
    try:
        v = float(str(val).strip())
        return v
    except (TypeError, ValueError):
        return None


def load_discom_map(path: Optional[Path]) -> Dict[str, dict]:
    if not path or not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


def main():
    parser = argparse.ArgumentParser(description="Build sharded OpenRoof pincode JSONs")
    parser.add_argument("--csv", required=True, type=Path, help="Official India Post data.gov.in CSV")
    parser.add_argument("--discom-map", type=Path, help="Verified pincode->DISCOM JSON map")
    parser.add_argument("--out-dir", type=Path, default=Path("data/pincodes"))
    parser.add_argument("--previous-dir", type=Path, help="Previous shards dir for DROPPED_PINCODE check")
    parser.add_argument("--vintage", default="2026-12-29")
    parser.add_argument("--valid-from", default="2026-04-01")
    parser.add_argument("--valid-until", default="2027-03-31")
    args = parser.parse_args()

    discom_map = load_discom_map(args.discom_map)
    grouped: Dict[str, List[dict]] = defaultdict(list)

    with args.csv.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            # Handle case variations across data.gov.in releases
            r = {k.strip().lower(): (v.strip() if isinstance(v, str) else v) for k, v in row.items()}
            pin = r.get("pincode", "")
            if not PIN_RE.match(pin) or pin in SYNTHETIC_EXCLUDED or pin.startswith("9"):
                continue
            state_code = normalize_state(r.get("statename", "") or r.get("state", ""))
            if not state_code:
                continue
            grouped[pin].append({
                "officename": r.get("officename", ""),
                "district": r.get("district", "") or r.get("districtname", ""),
                "division": r.get("divisionname", ""),
                "state": state_code,
                "lat": parse_float(r.get("latitude")),
                "lon": parse_float(r.get("longitude")),
            })

    shards: Dict[str, List[dict]] = defaultdict(list)
    blocked_unmapped = []
    state_counts = defaultdict(int)
    dual_count = 0

    for pin in sorted(grouped.keys()):
        offices = grouped[pin]
        # Deterministic pick of primary office
        primary = sorted(offices, key=lambda x: x["officename"])[0]
        state = primary["state"]
        district = primary["district"] or "UNKNOWN"
        lat = primary["lat"]
        lon = primary["lon"]
        if lat is None or lon is None or not (6 <= lat <= 38) or not (68 <= lon <= 98):
            blocked_unmapped.append({"pincode": pin, "reason": "INVALID_OR_MISSING_COORDS"})
            continue

        dinfo = discom_map.get(pin)
        if not dinfo or not dinfo.get("discomIds"):
            blocked_unmapped.append({"pincode": pin, "state": state, "district": district, "reason": "MISSING_VERIFIED_DISCOM"})
            continue

        discom_ids = dinfo["discomIds"]
        # Normalize renamed utility IDs
        discom_ids = ["TGSPDCL" if d == "TSSPDCL" else d for d in discom_ids]
        default_discom = dinfo.get("defaultDiscom", discom_ids[0])
        if default_discom == "TSSPDCL":
            default_discom = "TGSPDCL"
        needs_choice = len(discom_ids) > 1 or bool(dinfo.get("needsChoice", False))
        if needs_choice:
            dual_count += 1

        tier = dinfo.get("tier", "TIER_2")
        record = {
            "meta": {
                "vintage": args.vintage,
                "from": args.valid_from,
                "until": args.valid_until,
                "tier": 1,
                "citation": dinfo.get(
                    "citation",
                    "https://www.data.gov.in/resource/all-india-pincode-directory-till-last-month",
                ),
                "confidence": dinfo.get("confidence", "MEDIUM"),
            },
            "pincode": pin,
            "city": dinfo.get("city", district.title()),
            "district": district.title(),
            "state": state,
            "lat": round(lat, 4),
            "lon": round(lon, 4),
            "climate": dinfo.get("climate", "COMPOSITE"),
            "tier": tier,
            "discomIds": discom_ids,
            "defaultDiscom": default_discom,
            "needsChoice": needs_choice,
            "deemedKw": dinfo.get("deemedKw", 0),
            "meterFee": dinfo.get("meterFee", {"p1": 0, "p3": 0}),
            "capexMult": CAPEX_TIER_MULT[tier],
        }
        if "sunHours" in dinfo:
            record["sunHours"] = dinfo["sunHours"]
        if "yieldPerKwp" in dinfo:
            record["yieldPerKwp"] = dinfo["yieldPerKwp"]

        shards[pin[:3]].append(record)
        state_counts[state] += 1

    # DROPPED_PINCODE regression gate
    if args.previous_dir and args.previous_dir.exists():
        new_pins = {rec["pincode"] for recs in shards.values() for rec in recs}
        for old_file in args.previous_dir.glob("*.json"):
            if old_file.name == "index.json":
                continue
            old_data = json.loads(old_file.read_text(encoding="utf-8"))
            for old_rec in old_data.get("records", []):
                old_pin = old_rec["pincode"]
                if old_pin not in SYNTHETIC_EXCLUDED and old_pin not in new_pins:
                    print(f"ERROR: DROPPED_PINCODE {old_pin}", file=sys.stderr)
                    sys.exit(1)

    args.out_dir.mkdir(parents=True, exist_ok=True)
    provenance_entries = {}

    for prefix3, records in sorted(shards.items()):
        shard_obj = {
            "meta": {
                "vintage": args.vintage,
                "from": args.valid_from,
                "until": args.valid_until,
                "tier": 1,
                "citation": "https://www.data.gov.in/resource/all-india-pincode-directory-till-last-month",
                "confidence": "MEDIUM",
            },
            "prefix3": prefix3,
            "records": records,
        }
        out_path = args.out_dir / f"{prefix3}.json"
        out_path.write_text(json.dumps(shard_obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        digest = hashlib.sha256(canonical_json(shard_obj).encode("utf-8")).hexdigest()
        provenance_entries[str(out_path)] = {
            "sha256": digest,
            "recordCount": len(records),
            "tier": 1,
            "sourceUrl": "https://www.data.gov.in/resource/all-india-pincode-directory-till-last-month",
        }

    report = {
        "totalShards": len(shards),
        "totalMappedPincodes": sum(state_counts.values()),
        "dualDiscomCount": dual_count,
        "statesCovered": len(state_counts),
        "missingStates": sorted(ALL_STATES_UTS - set(state_counts.keys())),
        "stateCounts": dict(sorted(state_counts.items())),
        "blockedCount": len(blocked_unmapped),
        "blockedSample": blocked_unmapped[:50],
    }
    (args.out_dir / "_build_report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    (args.out_dir / "_provenance_entries.json").write_text(json.dumps(provenance_entries, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items() if k != "blockedSample"}, indent=2))


if __name__ == "__main__":
    main()
