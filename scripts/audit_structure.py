"""Offline structural audit using only the Python standard library."""
import csv
import json
import math
from pathlib import Path
import re
import struct
import zlib

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = """
.gitattributes README.md package.json package-lock.json PROVENANCE_AND_LICENSE.md THIRD_PARTY_NOTICES.md
UNIQUENESS_MANIFEST.md REQUIREMENTS_TRACEABILITY.md
01_prompt/TASK_PROMPT.md 02_inputs/quarterly_grid_metrics.csv 02_inputs/quarterly_grid_metrics.json
02_inputs/brand_palette_spec.json 02_inputs/storyboard_reference.png 02_inputs/data_dictionary.md
03_reference_solution/index.html 03_reference_solution/README.md 03_reference_solution/vite.config.mjs
03_reference_solution/src/main.js 03_reference_solution/src/data.js 03_reference_solution/src/scenes.js
03_reference_solution/src/graphics.js 03_reference_solution/src/timeline.js 03_reference_solution/src/styles.css
03_reference_solution/scripts/render_video.mjs
04_rubric/RUBRIC.json 04_rubric/RUBRIC.md 04_rubric/verify_rubric.mjs
04_rubric/scripts/verify_rubric.mjs 04_rubric/checks/visual.mjs
04_rubric/checks/quantitative.mjs 04_rubric/checks/functional.mjs
tests/browser.mjs tests/unit.test.mjs tests/chart_regressions.mjs scripts/audit_structure.py scripts/audit_hygiene.mjs
scripts/audit_provenance.mjs scripts/audit_uniqueness.mjs scripts/verify_all.mjs scripts/verify_clean_build.mjs
scripts/verify_video.mjs scripts/encoding_gate.ps1 scripts/preflight.mjs scripts/render_video.mjs
scripts/create_storyboard.mjs scripts/generate_data.mjs scripts/generate_rubric_md.mjs
scripts/capture_keyframes.mjs scripts/runtime.mjs scripts/browser_helpers.mjs scripts/server.mjs
scripts/inventory.mjs scripts/check_manifest.py evidence/README.md
""".split()


def require(condition, label):
    if not condition:
        raise ValueError(label)


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def png_size(path):
    raw = path.read_bytes()
    require(raw[:8] == b"\x89PNG\r\n\x1a\n", "PNG signature")
    i, packed = 8, bytearray()
    while i < len(raw):
        length, tag = struct.unpack_from(">I4s", raw, i)
        payload = raw[i+8:i+8+length]
        crc, = struct.unpack_from(">I", raw, i+8+length)
        require(zlib.crc32(tag+payload) == crc, "PNG CRC")
        i += length+12
        if tag == b"IHDR":
            w, h, depth, mode, comp, filt, interlace = struct.unpack(">IIBBBBB", payload)
            require((depth, mode, comp, filt, interlace) == (8, 6, 0, 0, 0), "PNG format")
        if tag == b"IDAT":
            packed.extend(payload)
        if tag == b"IEND":
            break
    require(tag == b"IEND" and i == len(raw), "PNG length")
    require((w, h) == (2400, 1260), "storyboard size")
    decoded = zlib.decompress(packed)
    require(len(decoded) == h*(w*4+1) and max(decoded[::w*4+1]) <= 4, "PNG data")
    require(len(set(decoded)) > 100, "empty storyboard")
    return [w, h]


def audit():
    for name in REQUIRED:
        p = ROOT / name
        require(p.is_file() and p.stat().st_size > 0, "missing or empty " + name)
        if p.suffix == ".json":
            json.loads(read(name))
        if p.suffix == ".md":
            require(not re.search(r"\b(?:TODO|TBD|FIXME)\b", read(name)), "unfinished "+name)
    task = read("01_prompt/TASK_PROMPT.md")
    for term in ["初版委托", "第一轮修订", "第二轮修订", "60 fps", "900 帧", "0.0001",
                 "storyboard_reference.png", "brand_palette_spec.json", "quarterly_grid_metrics.csv"]:
        require(term in task, "brief missing "+term)
    brand = json.loads(read("02_inputs/brand_palette_spec.json"))
    require(brand["cuts"] == [0, 180, 360, 540, 780, 900] and brand["frame"] == [1920, 1080]
            and brand["fps"] == 60 and brand["safeInset"] == 60, "brand specification")
    fields = "quarter region_id region_name generation_mwh renewable_mwh emissions_tco2e".split()
    with (ROOT/"02_inputs/quarterly_grid_metrics.csv").open(encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        require(reader.fieldnames == fields, "CSV fields")
        records = list(reader)
    names = {}
    for r in records:
        require(set(r) == set(fields), "row format")
        for k in fields[3:]:
            r[k] = float(r[k])
            require(math.isfinite(r[k]) and r[k] >= 0, k)
        require(r["generation_mwh"] > 0 and r["renewable_mwh"] <= r["generation_mwh"], "energy")
        require(names.setdefault(r["region_id"], r["region_name"]) == r["region_name"], "region")
    keys = [(f"{y}-Q{q}", s) for y in range(2023, 2026) for q in range(1, 5) for s in "ABCDEF"]
    require([(r["quarter"], r["region_id"]) for r in records] == keys, "quarter/region lattice")
    require(records == json.loads(read("02_inputs/quarterly_grid_metrics.json")), "CSV/JSON mismatch")
    spec = json.loads(read("04_rubric/RUBRIC.json"))
    md = read("04_rubric/RUBRIC.md")
    require(spec["total"] == 24 and len(spec["groups"]) == 3, "rule count")
    for g, name in zip(spec["groups"], ["Visual", "Functional", "Quantitative"]):
        require(g["name"] == name and len(g["items"]) == 8, "rule groups")
        for i, item in enumerate(g["items"], 1):
            require(item["id"] == f"{name[0]}{i:02}", "rule identifier")
            require(all(item[k] and item[k] in md for k in ("id", "criterion", "evidence")), "rule text")
    return dict(required=len(REQUIRED), records=len(records), rules=24,
                storyboard=png_size(ROOT/"02_inputs/storyboard_reference.png"))


if __name__ == "__main__":
    result = audit()
    (ROOT/"evidence").mkdir(exist_ok=True)
    text = json.dumps(result, indent=2)
    (ROOT/"evidence/structure_results.json").write_text(text+"\n", encoding="utf-8", newline="\n")
    print(text)
