"""Check the saved planning brief and rendered overview, without trading actions."""
from pathlib import Path
import argparse
import datetime
import hashlib
import json
import re
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
REQUIREMENTS = [
    "Main purpose", "Trading mode", "Market and instruments", "Stock selection",
    "Data source", "Data freshness", "Opening-range settings", "Strategy selection",
    "Setup explanation", "Decision and blockers", "Entry and risk details", "Evidence",
    "Confirmation flow", "Trade management", "History and recovery", "Device and usability",
]


def run(url):
    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 1000})
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(url, wait_until="networkidle")
        page.wait_for_function("window.OrbDeskPlan && window.Overview.data")
        page.get_by_role("button", name="ORB Trading Desk plan", exact=True).click()
        data = page.evaluate("OrbDeskPlan.data")
        brief = data["brief"]
        doc = (ROOT / "docs/ORB_TRADING_DESK_PLAN.md").read_text(encoding="utf-8")
        assert brief in doc, "Full original text lost in saved Markdown plan"
        original = ROOT / "originals/orb-trading-desk-brief.txt"
        if original.exists():
            raw = original.read_bytes()
            assert hashlib.sha256(raw).hexdigest() == data["sources"]["brief"]["sha256"]
            assert len(raw) == data["sources"]["brief"]["bytes"]
            assert raw.decode("utf-8").replace("\r\n", "\n") == brief
        assert page.locator("#orb-desk-original").text_content() == brief
        results.append("Complete original brief preserved in rendered view and saved plan")

        expected = [[cell.strip().replace("**", "") for cell in line.strip("|").split("|")]
                    for line in brief.splitlines() if re.match(r"\| \*\*\d+\.", line)]
        assert len(expected) == len(REQUIREMENTS)
        actual = page.locator("#view table").first.locator("tr").all()
        assert len(actual) == len(expected) + 1
        for index, (row, name) in enumerate(zip(actual[1:], REQUIREMENTS)):
            assert row.locator("td").all_text_contents() == expected[index]
            assert expected[index][0] == f"{index + 1}. {name}"
        results.append("All 16 named requirements and every explanatory cell match the original")
        assert page.locator("#view table").count() == 4
        layout = page.get_by_text("Proposed landing-page layout", exact=True)
        assert layout.count() == 1
        layout.click()
        assert "WATCHLIST" in page.locator("#view pre").first.inner_text()
        text = page.locator("#view").inner_text()
        assert "implementation not started" in text and "MOCK" in text
        assert "remains open" in text
        assert page.locator('#view a[href*="/5472e5d2585abf86398c8cd90d0da0091436446a/"]').count() == 8
        results.append("Four tables, proposed layout, source pins and open capability limits visible")

        # Independently observe the button's payload, then force its failure path.
        page.evaluate("window.__copied=null; Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copied=text;}}})")
        page.get_by_role("button", name="Copy Trading Desk build brief", exact=True).click()
        page.wait_for_function("window.__copied !== null")
        assert json.loads(page.evaluate("window.__copied")) == data
        page.evaluate("() => { navigator.clipboard.writeText=async()=>{throw Error('fixture denied')}; }")
        page.get_by_role("button", name="Copy Trading Desk build brief", exact=True).click()
        assert json.loads(page.get_by_role("textbox", name="Trading Desk build brief").input_value()) == data
        assert "ORB Trading Desk plan" in page.evaluate("Overview.contextText()")
        results.append("Copy button payload, denied-clipboard fallback and AI context pointer work")
        page.screenshot(path=str(ROOT / "reports/orb-desk-plan-desktop.png"))
        page.set_viewport_size({"width": 390, "height": 844})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        page.screenshot(path=str(ROOT / "reports/orb-desk-plan-mobile.png"))
        results.append("Desktop and mobile layout stays within page width")

        page.get_by_role("button", name="ORB document guide", exact=True).click()
        assert page.locator(".orb-doc-table tbody tr").count() == len(page.evaluate("Overview.data.orb_documents.documents")) == 68
        page.get_by_role("button", name="Project map", exact=True).click()
        assert page.get_by_role("button", name="ORB full flow", exact=True).count() == 1
        assert page.get_by_role("button", name="Historical v2 cockpit", exact=True).count() == 1
        assert not errors, errors
        results.append("Existing ORB guide, map and v2 navigation preserved; no JavaScript exceptions")
        offline = context.new_page()
        offline.goto((ROOT / "site/index.html").as_uri())
        offline.get_by_role("button", name="ORB Trading Desk plan", exact=True).click()
        assert offline.locator("#orb-desk-original").text_content() == brief
        results.append("Direct-file frozen export includes the complete plan")
        browser.close()
    assets = ["site/orb-desk-plan.js", "site/app.js", "site/index.html",
              "docs/ORB_TRADING_DESK_PLAN.md", "tests/test_orb_desk_plan.py"]
    report = {"result": "PASS", "at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
              "command": "python tests/test_orb_desk_plan.py --url " + url,
              "checks": results, "requirements_verified": len(REQUIREMENTS),
              "requirement_names": REQUIREMENTS,
              "scope": "Planning-section content and browser behavior; no trading execution or API runtime acceptance",
              "artifact_hashes": {name: hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in assets}}
    (ROOT / "reports/orb-desk-plan-checks.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8765/")
    run(parser.parse_args().url)
