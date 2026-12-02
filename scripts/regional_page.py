"""Publish BC transfer data and an indexable Langley comparison."""
import gzip
from html import escape
import json
from xml.etree import ElementTree as ET

DICTIONARY = "https://catalogue.data.gov.bc.ca/dataset/0dfa98dd-a89a-4244-bc9f-1875d105a613/resource/16bf3cde-f8a5-42eb-bb1d-1efcfb7a4215/download/data-dictionary-2026.pdf"


def publish_page(stage):
    directory = stage / "data"
    archive = directory / "transfers.json.gz"
    raw = gzip.decompress(archive.read_bytes())
    (directory / "transfers.json").write_bytes(raw)
    archive.unlink()
    places = json.loads(raw)
    status = json.loads((directory/"transfer-status.json").read_text())
    month = status["latest_period"]
    archive_links = " · ".join(f'<a href="{escape(source["url"], quote=True)}">{source["year"]} municipal CSV</a>' for source in status["sources"])
    rows = []
    for key in ("15-216", "15-311"):
        place = places[key]
        market, residential, median = place["months"].get(month, [None]*3)
        cells = ["Unavailable" if v is None else f"{v:,}" for v in (market, residential)]
        cells.append("Unavailable" if median is None else f"${median:,.2f}")
        rows.append(f'<tr><th scope="row">{escape(place["name"])} ({place["code"]})</th>'+"".join(f'<td>{value}</td>' for value in cells)+'</tr>')
    body = f'''<p class="meta">BC Ministry of Finance · {status["first_period"]} through {month} · Source checked {status["checked_at"][:10]} UTC</p>
<h2>Langley City and Township</h2><div class="scroll" tabindex="0" aria-label="Published Langley comparison"><table><caption>Latest published month · {month}</caption><thead><tr><th>Jurisdiction</th><th>All market transfers</th><th>Residential market transfers</th><th>Median FMV, all market transfers</th></tr></thead><tbody>{"".join(rows)}</tbody></table></div>
<h2>Compare BC jurisdictions</h2><p>Choose two jurisdictions and a month. The table charts the selected count for the preceding 12 months, including the month selected. Both places use the same scale.</p>
<div class="controls" id="controls"><label>First jurisdiction<select id="left"></select></label><label>Second jurisdiction<select id="right"></select></label><label>Ending month<select id="month"></select></label><label>Chart measure<select id="metric"><option value="market">All market transfers</option><option value="residential">Residential market transfers</option></select></label></div>
<p id="selected" role="status"></p><div class="scroll"><table id="history"></table></div><noscript>The latest Langley counts and the provincial source downloads are available without JavaScript.</noscript>
<h2>What the counts include</h2><p>BC Finance publishes total market transfers and monthly registered transfers involving Class 1 residential properties. The residential series is a subset of the market total. Adding them would double-count residential transfers. Counts describe transfers in the selected jurisdiction and month. The median fair market value (FMV) uses purchasers’ declared values across all market transfers and property classes, in Canadian dollars.</p>
<p>The jurisdiction number and regional district identify each series. A rural jurisdiction can have entries in different regional districts. Unknown geographies are omitted. Missing rows and unreported values are labelled unavailable. Published zeros stay zero.</p><p>{archive_links} · <a href="{DICTIONARY}">2026 field definitions (PDF)</a> · <a href="https://catalogue.data.gov.bc.ca/dataset/property-transfer-tax-data-2026">BC Finance catalogue and licence</a></p>'''
    page = stage / "bc-property-transfers/index.html"
    page.write_text(page.read_text().replace("DETAIL_CONTENT", body))
    sitemap = stage / "sitemap.xml"
    tree = ET.parse(sitemap)
    namespace = "http://www.sitemaps.org/schemas/sitemap/0.9"
    ET.register_namespace("", namespace)
    item = ET.SubElement(tree.getroot(), f"{{{namespace}}}url")
    ET.SubElement(item, f"{{{namespace}}}loc").text = "https://coolcode.ca/housing-pulse/bc-property-transfers/"
    tree.write(sitemap, encoding="utf-8", xml_declaration=True)
