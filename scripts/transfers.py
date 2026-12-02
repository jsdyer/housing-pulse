"""Collect BC municipal monthly transfer counts from the annual Finance editions."""
import csv
from datetime import datetime, timezone
import gzip
import io
import json
import math
from pathlib import Path
import re
from urllib.error import HTTPError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
CATALOG = "https://catalogue.data.gov.bc.ca/api/3/action/package_show?id=property-transfer-tax-data-"
FIRST_YEAR = 2025


def count(cell):
    cell = cell.strip()
    if cell.lower() in ("nr", ""):
        return None
    if not cell.isdecimal():
        raise ValueError("Unexpected transfer count " + cell)
    return int(cell)


def parse(rows, year, places):
    periods = set()
    for row in rows:
        area = row["Municipality"].strip()
        if area == "Unknown":
            continue  # No municipality identifier to compare.
        if not area or not re.fullmatch(r"\d+ - .+", area):
            raise ValueError("Unrecognized jurisdiction: " + area)
        code, name = area.split(" - ", 1)
        district, district_name = row["RegionalDistrict"].strip().split(" - ", 1)
        key = district + "-" + code
        month = int(row["Month"])
        if int(row["Year"]) != year or not 1 <= month <= 12:
            raise ValueError("Unexpected transfer period")
        period = f"{year}-{month:02}"
        place = places.setdefault(key, {"name":name, "district":district_name, "code":code, "months":{}})
        if place["name"] != name or period in place["months"]:
            raise ValueError(f"Conflicting jurisdiction observation {code} {period}")
        median = row["md_FMV"].strip()
        value = None if median.lower() in ("nr", "") else float(median)
        if value is not None and (not math.isfinite(value) or value < 0):
            raise ValueError("Invalid declared FMV")
        place["months"][period] = [count(row["tot_mkt_trans"]), count(row["n_res_trans"]), value]
        periods.add(period)
    if not periods:
        raise ValueError("No periods")
    return periods


def collect():
    now = datetime.now(timezone.utc)
    places, periods, sources = {}, set(), []
    for year in range(FIRST_YEAR, now.year + 1):
        try:
            with urlopen(CATALOG + str(year), timeout=90) as stream:
                resources = json.load(stream)["result"]["resources"]
        except HTTPError as error:
            if year == now.year and year > FIRST_YEAR and error.code == 404:
                break
            raise
        urls = [r["url"] for r in resources if r["url"].endswith(f"municipal_monthly_{year}.csv")]
        if len(urls) != 1:
            raise ValueError(f"Expected one municipal monthly CSV for {year}")
        with urlopen(urls[0], timeout=120) as stream:
            periods.update(parse(csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig")), year, places))
        sources.append({"year":year, "url":urls[0]})
    if not {"15-216","15-311"} <= places.keys():
        raise ValueError("Missing Langley jurisdictions")
    status = {"checked_at":now.isoformat(timespec="seconds"),"latest_period":max(periods),"first_period":min(periods),"jurisdictions":len(places),"sources":sources}
    return places, status


if __name__ == "__main__":
    places, status = collect()
    directory = ROOT / "web/data"
    path = directory / "transfer-status.json"
    if path.exists() and json.loads(path.read_text())["latest_period"] > status["latest_period"]:
        raise ValueError("Source period moved backward")
    (directory/"transfers.json.gz").write_bytes(gzip.compress(json.dumps(places,separators=(",",":")).encode(),mtime=0))
    path.write_text(json.dumps(status, indent=2)+"\n")
    print(status)
