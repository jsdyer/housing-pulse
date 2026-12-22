"""Exercise the published tool at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE") or os.environ.get("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.wait_for_selector("#content:visible")
                page.get_by_role("link", name="Halifax property tax").click()
                page.wait_for_selector("#answer:visible")
                assert "$141.88" in page.inner_text("#change")
                assert "$1.135" in page.inner_text("#total")
                page.screenshot(path=str(screenshots / "halifax-tax.png"), full_page=True)
                page.select_option("#area", "Rural")
                assert "$0.985" in page.inner_text("#total")
                page.check('[value="rural"]')
                assert "$1.006" in page.inner_text("#total")
                page.fill("#uncapped", "290000")
                assert page.locator("#alert").is_visible() and page.locator("#answer").is_hidden()
                page.fill("#uncapped", "300000")
                assert "No monthly difference" in page.inner_text("#change")
                page.click("#clear")
                assert page.locator("#answer").is_hidden()
                page.click('button[type="reset"]')
                assert "$141.88" in page.inner_text("#change")
                for width in (390, 320):
                    page.set_viewport_size({"width": width, "height": 800})
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    page.screenshot(path=str(screenshots / f"halifax-{width}.png"), full_page=True)
                page.set_viewport_size({"width":1280,"height":1000})
                page.go_back()
                page.wait_for_selector("#content:visible")
                series = json.loads((ROOT / "dist/data/edition.json").read_text())["series"]
                def check_card(first=True):
                    metric = page.locator("#metric").input_value()
                    kind = page.locator("#kind").input_value()
                    area = page.locator("#left" if first else "#right").input_value()
                    period = page.locator("#period").input_value()
                    cell = series[metric][kind][area].get(period)
                    value = cell[0] if isinstance(cell, list) else cell
                    expected = "Unavailable" if value is None else f"{value:,.2f}".rstrip("0").rstrip(".")
                    cards = page.locator("#cards .big")
                    assert expected in (cards.first if first else cards.last).inner_text()
                check_card()
                check_card(False)
                assert "monthly gap" in page.inner_text("#pairs")
                first, second = page.input_value("#left"), page.input_value("#right")
                page.click("#swap")
                assert (page.input_value("#left"), page.input_value("#right")) == (second, first)
                page.select_option("#window", "12")
                page.locator("#inspect").press("ArrowLeft")
                assert page.input_value("#inspect") != page.locator("#inspect").get_attribute("max")
                page.fill("#budget", "2300")
                matched = page.locator("#matches strong").first.inner_text()
                page.locator("#matches button").first.click()
                assert page.input_value("#right").startswith(matched)
                with page.expect_download() as saved:
                    page.click("#csv")
                csv = saved.value.path().read_text()
                assert matched in csv and "4610009201" in csv and "CAD/month" in csv
                page.click("#reset")
                assert page.input_value("#budget") == "" and page.input_value("#left") == first
                page.select_option("#metric","Average paid rent")
                check_card()
                page.select_option("#metric","Rental vacancy rate")
                check_card()
                assert page.locator("#tablelink").get_attribute("href").endswith("3410013001")
                page.select_option("#metric","Housing completions")
                page.select_option("#kind","Total units")
                page.select_option("#left","Canada")
                page.select_option("#right","Canada")
                assert "Unavailable" not in page.locator("#cards .big").first.inner_text()
                page.select_option("#metric","Housing under construction")
                page.select_option("#period","1948-01")
                check_card()
                page.locator("#context-geo").select_option("British Columbia")
                page.locator("#context-common").click()
                assert "Unavailable" not in page.locator("#context-cards").inner_text()
                assert "British Columbia" in page.locator("#context-summary").inner_text()
                coverage = json.loads((ROOT / "dist/data/context.json").read_text())["geographies"]["British Columbia"]
                latest_year = page.locator("#context-to option").last.get_attribute("value")
                page.locator("#context-to").select_option(latest_year)
                if coverage["completions"].get(latest_year, {}).get("value") is None:
                    assert "not published" in page.locator("#context-summary").inner_text()
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.get_by_role("link", name="Find a city or province").click()
                page.fill("#report-search", "Montreal")
                assert page.get_by_role("link", name="Montréal", exact=True).is_visible()
                assert not page.get_by_role("link", name="Halifax", exact=True).is_visible()
                page.fill("#report-search", "")
                page.get_by_role("link", name="Halifax", exact=True).click()
                assert page.get_by_role("heading", level=1).inner_text() == "What does it cost to rent in Halifax?"
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.get_by_role("link", name="Compare this market with another").click()
                page.wait_for_selector("#content:visible")
                assert page.locator("#left").input_value().startswith("Halifax,")
                assert page.locator("#right").input_value() == "All census metropolitan areas"
                check_card()
                page.go_back()
                page.get_by_role("link", name="Rent and earnings growth in Nova Scotia").click()
                page.get_by_role("link", name="Choose a different period in Housing Pulse").click()
                page.wait_for_function("document.querySelector('#context-geo').value === 'Nova Scotia'")
                reader = browser.new_context(java_script_enabled=False, viewport={"width": 320, "height": 640}).new_page()
                reader.goto(f"http://127.0.0.1:{server.server_port}/example-tool/records/")
                reader.get_by_role("link", name="Check rent increase limits and notice in four provinces").click()
                reader.get_by_role("link", name="Ontario", exact=True).click()
                assert reader.url.endswith("#ontario")
                reader.get_by_role("link", name="Compare Toronto asking and paid rents").click()
                assert "Toronto" in reader.locator("h1").inner_text()
                reader.goto(f"http://127.0.0.1:{server.server_port}/example-tool/records/")
                reader.get_by_role("link", name="Vancouver", exact=True).click()
                assert reader.get_by_role("table").count() == 2
                assert reader.evaluate("document.documentElement.scrollWidth <= innerWidth")
                reader.get_by_role("link", name="Rent and earnings growth in British Columbia").click()
                assert reader.get_by_role("table").count() == 1
                assert reader.evaluate("document.documentElement.scrollWidth <= innerWidth")
                assert not errors, errors
                probe = browser.new_page(viewport={"width":390,"height":844})
                probe.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                probe.get_by_role("link",name="BC transfers",exact=True).click()
                assert probe.locator('link[rel="canonical"]').get_attribute("href").endswith("/bc-property-transfers/")
                probe.locator('#month').select_option('2026-10')
                probe.locator('#metric').select_option('residential')
                places = json.loads((ROOT/'dist/data/transfers.json').read_text())
                pair = [places[key]['months']['2026-10'] for key in ('15-216','15-311')]
                for label, values in zip(('City of Langley','Township of Langley'), pair):
                    assert f'{label}: {values[0]:,} market transfers, {values[1]:,} residential' in probe.locator('#selected').inner_text()
                assert probe.locator('#history tbody tr').first.locator('td').all_text_contents()==['2026-10',*[f'{v[1]:,}' for v in pair]]
                probe.locator('#right').select_option('25-787')
                assert 'right=25-787' in probe.url
                assert probe.evaluate("document.documentElement.scrollWidth <= innerWidth")
                probe.screenshot(path=str(ROOT / "browser-checks" / "bc-property-transfers-mobile.png"))
                assert probe.locator('.market-tabs [aria-current="page"]').inner_text() == "BC transfers"
                probe.get_by_role('link', name="Company ownership").click()
                probe.locator('#company-numbers article').first.wait_for()
                assert probe.locator('.market-tabs [aria-current="page"]').inner_text() == "Company ownership"
                probe.close()
                uk = json.loads((ROOT / "dist/data/uk/AveragePrice.json").read_text())
                registry = json.loads((ROOT / "dist/data/uk-catalogue.json").read_text())
                last = max(registry['ccod'].keys() & registry['ocod'].keys())
                for width in (320, 1280):
                    probe = browser.new_page(viewport={"width": width, "height": 960})
                    probe.on("pageerror", lambda error: errors.append(str(error)))
                    probe.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                    probe.get_by_role("link", name="UK prices", exact=True).click()
                    probe.locator("#plot svg").wait_for()
                    london = uk['areas']['E12000007']['values'][-1]
                    assert f"£{london:,}" in probe.inner_text("#numbers")
                    assert probe.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    probe.screenshot(path=str(screenshots / f"uk-prices-{width}.png"))
                    probe.locator("#back").click()
                    probe.locator("#next").click()
                    assert f"£{london:,}" in probe.inner_text("#numbers")
                    probe.locator("#q").fill("Cardiff")
                    probe.get_by_role("button", name="First area, Cardiff").click()
                    assert "a=W06000015" in probe.url
                    with probe.expect_download() as saved:
                        probe.locator("#download").click()
                    csv = saved.value.path().read_text()
                    assert uk["credit"] in csv and uk["source"] in csv and "Cardiff" in csv
                    probe.locator("#company-link").click()
                    probe.locator("#company-numbers article").first.wait_for()
                    for key in ("ccod", "ocod"):
                        assert f"{registry[key][last]:,}" in probe.inner_text("#company-numbers")
                    assert probe.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    probe.locator("#prices-link").click()
                    assert "Cardiff" in probe.inner_text("#numbers")
                    probe.locator('[data-example="flats"]').click()
                    probe.wait_for_url("**/*metric=FlatPrice*")
                    probe.reload()
                    probe.locator("#plot svg").wait_for()
                    assert probe.input_value("#metric") == "FlatPrice"
                    assert "Edinburgh" in probe.inner_text("#numbers") and "Glasgow" in probe.inner_text("#numbers")
                    probe.get_by_role("link", name="Canada vs UK", exact=True).click()
                    probe.locator("#plot svg").wait_for()
                    assert "Vancouver" in probe.inner_text("#numbers") and "Glasgow" in probe.inner_text("#numbers")
                    assert probe.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    probe.screenshot(path=str(screenshots / f"international-{width}.png"))
                    probe.select_option("#end","2026-07")
                    probe.select_option("#first","2021-07")
                    probe.select_option("#region","S")
                    assert probe.locator(".match").count() == 32
                    probe.locator("#q").fill("Edinburg")
                    probe.get_by_role("button", name="Compare with Edinburgh").click()
                    assert "uk=S12000036" in probe.url
                    assert probe.input_value("#first") == "2021-07"
                    probe.locator("#back").click()
                    assert "month=2026-06" in probe.url
                    probe.reload()
                    probe.locator("#plot svg").wait_for()
                    assert probe.input_value("#month") == "59"
                    assert "Edinburgh" in probe.inner_text("#numbers")
                    with probe.expect_download() as saved:
                        probe.locator("#download").click()
                    csv = saved.value.path().read_text()
                    assert "City of Edinburgh" in csv and "1810020501" in csv and uk["credit"] in csv
                    assert probe.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    probe.get_by_role("link", name="England & Wales sales", exact=True).click()
                    probe.locator("#rows button").first.wait_for()
                    assert probe.locator(".market-tabs [aria-current]").inner_text() == "England & Wales sales"
                    assert "York" in probe.inner_text("#title")
                    assert probe.locator("#trail a").count() > 1
                    assert "landregistry.data.gov.uk/landregistry/query" in probe.locator("#trail a").first.get_attribute("href")
                    assert probe.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    probe.screenshot(path=str(screenshots / f"sales-{width}.png"))
                    probe.locator('[data-key="cardiff"]').click()
                    assert "example=cardiff" in probe.url
                    probe.select_option("#metric","count")
                    probe.locator("#plot button:enabled").first.click()
                    assert probe.locator("#all").is_visible()
                    probe.locator("#all").click()
                    probe.locator("#next").click()
                    assert "21–" in probe.inner_text("#page")
                    probe.locator("#rows button").first.click()
                    assert probe.locator("#group option:checked").inner_text().startswith(probe.inner_text("#rows tr.selected button"))
                    probe.fill("#term","none found")
                    assert probe.is_visible("#empty")
                    probe.click("#clear")
                    assert probe.is_visible("#ledger")
                    raw = {
                        "r": "http://landregistry.data.gov.uk/data/ppi/transaction/ffffffff-0000-0000-0000-000000000001/current",
                        "a": "http://landregistry.data.gov.uk/data/ppi/address/abcdef",
                        "category": "standardPricePaidTransaction", "price": "125000",
                        "date": "2014-12-19", "type": "terraced", "tenure": "freehold", "new": "false",
                        "street": "TEST ROAD", "house": "17", "town": "TEST", "postcode": "AB1 2CD",
                    }
                    reply = {"results": {"bindings": [{k: {"value": v} for k, v in raw.items()}]}}
                    probe.route("https://landregistry.data.gov.uk/landregistry/query**",
                                lambda route: route.fulfill(json=reply, headers={"Access-Control-Allow-Origin": "*"}))
                    probe.select_option("#mode","street")
                    probe.fill("#street","Test Road")
                    probe.fill("#town","Test")
                    probe.click("#go")
                    probe.locator("#forget").wait_for()
                    assert "TEST ROAD" in probe.inner_text("#title") and "?" not in probe.url
                    assert "17 TEST ROAD" in probe.inner_text("#rows")
                    assert "£125,000" in probe.inner_text("#median")
                    assert probe.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    probe.click("#forget")
                    assert probe.input_value("#town") == "" and probe.locator("#rows tr").count() == 0
                    probe.close()
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, published values, filters and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
