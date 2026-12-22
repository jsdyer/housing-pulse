# Housing Pulse

[Open Housing Pulse](https://coolcode.ca/housing-pulse/)

<!-- coolcode:guide -->
Compare Halifax and Vancouver for a two-bedroom apartment in the second quarter of 2026. Average asking rents were $2,400 and $3,030, while average paid rents were $1,770 and $2,470. Switch to rental housing starts to explore a different source and monthly reporting period.
A separate province-matched panel compares rent CPI, average weekly earnings and all-area housing completions over the same complete calendar years. Use the latest-common-years button for a fully numeric three-way comparison; newer unavailable completions remain gaps.
Each metro report compares unit types in one quarter, shows available asking and paid rents side by side, and opens the matching selection in the chart. Provincial reports compare complete rent-index and earnings years and date the latest published completion count separately.
For a Halifax home, compare the seller’s capped value and the uncapped assessment at the same 2026/27 rates. Check the area and extra charges against the bill to estimate the monthly difference.
The rent-increase guide covers British Columbia, Alberta, Ontario and Nova Scotia, with the effective-year rate, notice period and lease exceptions. Each province links to its tenancy authority and city-level asking and paid rents.
Compare monthly BC market and residential transfers by jurisdiction. The City and Township of Langley have separate identifiers. A blank observation stays unavailable. Read asking and paid rent side by side for each matched quarter. Select a quarter to inspect the estimates and their quality flags.
Open UK prices to compare London and Manchester. Switch to first-time buyers or look for places near £250,000. Move the month slider to see which areas were closest then. Company ownership shows how many rows HM Land Registry reports in its England and Wales files.

Open Canada vs UK to compare changes in new home prices in Vancouver and Glasgow. Try Edinburgh or look for a UK area where prices changed by a similar percentage over the same months.
In England & Wales sales, choose the York example, inspect an annual price bar and follow one address group through multiple sales. Look up a full postcode or an exact street and postal town to see other transactions.
<!-- /coolcode:guide -->

[Browse metro rent and provincial housing reports](https://coolcode.ca/housing-pulse/records/).

Choose the measure first. The other selectors follow the source’s coverage. Compare monthly starts, completions, historical units under construction, starts by intended market, absorptions and unabsorbed inventory. Annual rental vacancy and quarterly asking and paid rent estimates have their own reporting calendars. The browser lets you change dwelling type, the pair of markets and the end of the comparison window, inspect a chart, open exact values and follow the underlying table.

### Compare markets

The two market names are selectors. Swap their positions or choose another market directly. The difference card shows the absolute gap and identifies the higher value. Each year-over-year change compares the same period a year earlier. Vacancy uses percentage points. Other measures use percentage change and need a nonzero base. Missing data stays unavailable.

Point at the chart or use the slider and arrow keys to inspect a period without changing the window. **Chart CSV** exports both series in the window with full source geographies, quality flags, units, retrieval date and credit. **Copy link** captures the two markets, measure, dwelling type, reference period and window. The chart cursor and rent target stay out of the link.

For asking or paid rents, **Rents near a price** orders other published metro estimates by absolute distance from a monthly amount. It starts with the first market’s value. Enter a different target to change the order, then select a result to make it the second market. The finder excludes the combined metro estimate, the first market and unavailable values. The target stays in your tab. The [local report directory](https://coolcode.ca/housing-pulse/records/) also filters cities and provinces locally and works as a complete list without JavaScript.

The web edition serves the neighbourhood illustration and the DM Sans and Fraunces fonts locally. The font licences are in `web/fonts/`.

Construction and vacancy use Canada Mortgage and Housing Corporation surveys. Table 34-10-0143 includes national and provincial estimates and selected metropolitan areas. Its provincial series cover centres of 10,000 people or more. Table 34-10-0148 covers additional cities including Halifax. Use its intended-market filter to compare rental starts. Vacancy includes privately initiated row and apartment structures of three units or more. Inventory and under-construction counts represent stocks, while starts and completions count activity during the selected month. The construction table begins in 1948. Its under-construction series ends in June 2002, and its final numeric completions are for December 2022. Later completion rows through December 2025 carry an unavailable symbol in the launch edition. Each measure has its own latest period. A fresh selection opens on the latest mutually available value when possible; the full picker includes missing periods. Other tables begin in 2010 or their later first available year. Comparison gaps are raw units or percentage points. The app preserves missing values, source geography labels, and published quality flags.

Statistics Canada quarterly asking rent describes the advertised market. Paid rent measures a different population of units. Their difference alone cannot predict an individual tenant’s increase. CMAs with the same city name in different surveys may reflect different boundary vintages. Each chart compares markets within a single source series.

Sources: [Starts, completions and construction](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3410014301), [Starts by dwelling and market](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3410014801), [Absorptions and inventory](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3410014901), [Vacancy rates](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3410013001), [Quarterly rent statistics](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=4610009201).

Adapted from Canada Mortgage and Housing Corporation, Starts and Completions Survey, Market Absorption Survey and Rental Market Survey, source records beginning in 1948. This does not constitute an endorsement by Canada Mortgage and Housing Corporation of this product. CMHC information is provided under the [CMHC Licence Agreement for the Use of Data](https://www.statcan.gc.ca/en/reference/agreement_CMHC). The Statistics Canada rent table is provided under the [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence).

## Refresh and development

The committed edition builds offline. The scheduled workflow downloads the official archives, validates the edition, runs the browser checks, then commits the refreshed snapshot and deploys it. Source retrieval dates are separate from the observation periods. A failed refresh leaves the last published edition available.

Run `python3 scripts/refresh.py` to retrieve current source files, `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests` and `python3 scripts/build.py` to check and build. Preview using `python3 -m http.server --directory dist`. The interactive browser check is `python3 tests/browser_smoke.py` after installing the test-only Playwright dependency and its Chromium browser.

<!-- schedule-reliability -->
## Schedule reliability

Public GitHub repositories can have scheduled workflows disabled after 60 days of inactivity. A separate weekly [schedule guard](.github/workflows/schedule-guard.yml) calls GitHub's enable-workflow API for an explicit list of refresh workflows and itself. It can restore workflows disabled for inactivity, preserves manually disabled workflows, and runs independently of collection failures.

This is an interim mitigation, not a scheduling guarantee: GitHub does not document active-workflow renewal as a permanent exemption, and scheduled runs can be delayed or dropped. The independent watchdog uses the centrally maintained [scheduler registry](https://github.com/jsdyer/jsdyer.github.io/tree/main/data/operations). An installed watchdog automatically downloads registry updates; its deployment and runtime health must be checked separately. The guard does not collect data, create dummy commits, or change source/check timestamps; successful collection and published data freshness still need monitoring.
<!-- /schedule-reliability -->

## Comparable rent, earnings and completions

The added panel uses Canada and the ten exact provinces. Rent CPI is table 18-10-0004-01, Rent, not seasonally adjusted (2002=100). Earnings are table 14-10-0223-01, average weekly earnings including overtime, industrial aggregate excluding unclassified businesses, seasonally adjusted. For each, the app takes an unweighted arithmetic mean only when all 12 months have numeric values. These are our annual summaries, not a separate published annual table. Completions are published annual all-area total-unit figures from table 34-10-0126-01, so a city or urban-only survey is never joined to provincial wages. Missing/source-flagged values remain visible in JSON.

The current completion file has numeric values only through 2022. This is also true in its official 2026 release; we do not invent newer values. The default recent five-year comparison shows that gap, and **Use latest years with all three measures** selects a real common historical window. Rent CPI measures price change, not dollar rent; differences between rent and earnings growth are percentage points, not affordability ratios or causal claims. Census geography vintages and the populations of the three surveys differ and are disclosed.

Edit `config/context.json` for exact published geographies and first year, then run `python scripts/refresh_context.py`. The monthly workflow runs it after the original collection. Output `web/data/context.json` has independent successful `checked_at`, source table/vector references and full annual values. Failed downloads/parsing leave the old file and stop publication. Optional `--source-dir /path` reads the exact three official ZIP files for reproducible validation. Run existing tests/build, commit and inspect Pages. No keys or private inputs are required.

## Provincial rent rules

[Compare provincial limits and notice](https://coolcode.ca/housing-pulse/records/rent-increase-rules/). The guide is a dated editorial reference for 2026–27. Its review date changes when the provincial guidance has been rechecked. Edit its single source in `web/rent-rules.html`; the offline build also publishes the canonical result and links it from the relevant city pages. The monthly survey refresh applies to the data series. The sources panel links to CMHC’s separately published Equifax mortgage delinquency table, where readers can check release and coverage notes.

### BC monthly property transfers

[Compare BC Finance jurisdictions](https://coolcode.ca/housing-pulse/bc-property-transfers/). Set two published municipal or rural jurisdictions, month, and count series, then copy the URL for that comparison. Regional district and municipal codes form the geographic key because a rural code can occur in more than one district. The counts are total market transfers and their residential subset; median FMV uses all market transfers. Source suppression and missing observations display as unavailable.

The monthly workflow runs `python3 scripts/transfers.py`. It discovers official municipal CSVs in each annual BC Finance catalogue edition from 2025 through the present year and records exact source URLs and latest available month in `data/transfer-status.json`. The chart, static Langley example and JSON download use that validated offline edition.

## Canada vs UK

[Compare Vancouver with Glasgow](https://coolcode.ca/housing-pulse/international/) or [try Edinburgh](https://coolcode.ca/housing-pulse/international/?ca=v111955556&uk=S12000036). Pick a Canadian market and a UK area, then adjust either month. Moving the slider inspects individual months. The local area ranking keeps the full window fixed. It sorts UK changes by their absolute distance from the Canadian change and displays the signed UK minus Canada gap in percentage points. Links record both places, period and cursor month. The CSV includes the original monthly figures and changes. The market filter stays in your browser.

The monthly Actions job runs `python3 scripts/new_homes.py` to discover [Statistics Canada table 18-10-0205-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810020501) through [WDS](https://www150.statcan.gc.ca/t1/wds/rest/getFullTableDownloadCSV/18100205/en) and read the [official CSV](https://www150.statcan.gc.ca/n1/tbl/csv/18100205-eng.zip). No key is required. The [saved monthly series](https://coolcode.ca/housing-pulse/data/new-homes.json) uses Statistics Canada vector IDs. Each area has a start month, consecutive monthly values, null gaps, and a list of months with caution flag E. Changes with a flagged baseline or end figure carry the flag. [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence). UK new build estimates come from the existing UK HPI NewPrice series below.

Each line starts at 0% in the first shared month, then shows 100 × (current / initial − 1). Canada uses the combined house and land index for new detached, semi-detached and row houses, based on builder prices. The UK uses typical new build prices in whole pounds based on registered sales, including flats. A Canadian metropolitan market may be much larger than a UK local authority. The chart compares nominal changes only. It cannot establish which market is more affordable.

## UK prices and company ownership

[Explore the UK](https://coolcode.ca/housing-pulse/uk/). Search by area code or name and set either side of the chart. Choose property type, first-time or former owner-occupier, purchase funding or sales counts. To see how two areas moved from the same baseline, choose **Change since start**. The chart calculates 100 × (value / starting value − 1) independently per area using the first common month in the window. A 5-year change uses 61 monthly positions including both endpoints. Missing observations are gaps. The time slider changes the comparison and local results. For a historical search, set the ending month or move the slider and save the comparison link. Search terms and target amounts stay local. CSV exports use the published values, including in percentage mode.

The monthly workflow runs `python3 scripts/uk_hpi.py`. It discovers the [official UK House Price Index data download](https://www.gov.uk/government/collections/uk-house-price-index-reports) and parses a single complete CSV. Public files at `data/uk/{field}.json` store area codes, start dates and consecutive monthly values. The archive records the edition and exact source in [uk-status.json](https://coolcode.ca/housing-pulse/data/uk-status.json). Coverage differs between fields. Northern Ireland prices are quarterly and can repeat across months. Historical prices before the national series began are reconstructed, nominal amounts. Latest months are provisional and sales can lag. Counts do not measure market share. [UK HPI methodology and attribution](https://www.gov.uk/government/publications/about-the-uk-house-price-index/about-the-uk-house-price-index#republishing-data).

Contains HM Land Registry data © Crown copyright and database right 2020. This data is licensed under the Open Government Licence v3.0.

[Company ownership](https://coolcode.ca/housing-pulse/uk/#company-files) uses only the catalogue metadata for [UK companies](https://use-land-property-data.service.gov.uk/datasets/ccod) and [overseas companies](https://use-land-property-data.service.gov.uk/datasets/ocod). `python3 scripts/uk_registry.py` reads `GET /api/v1/datasets/ccod` and `GET /api/v1/datasets/ocod` on the [official Use land and property data service](https://use-land-property-data.service.gov.uk/api-documentation) with the `UK_LAND_REGISTRY_API_KEY` GitHub Actions secret in the Authorization header. Redirects are refused. Only the complete-file year-month suffix, row count and check timestamp are stored. No ownership files, addresses, signed links or credentials are saved. A file released in December represents the previous month. Rows cannot be treated as unique homes, companies, transactions or housing units. The paired edition history grows with successful checks and retains prior values if the API is unavailable. Information produced by HM Land Registry. © Crown copyright 2026.

The existing monthly job also performs both UK checks. For an independent retry, use the **Refresh only UK data** option on that workflow. The default build uses saved editions offline.

## Residential sales in England and Wales

[Explore York](https://coolcode.ca/housing-pulse/sales/?example=york) or [try Cardiff](https://coolcode.ca/housing-pulse/sales/?example=cardiff). Each example represents one postcode. The group numbers are temporary labels assigned to matching registry address identifiers, never house numbers. Selecting an annual bar narrows the table. Select a row to compare earlier and later sales over the full filtered period. Clicking a price in the history opens the corresponding source record as JSON.

Use **Look up sales** to send a full postcode or an exact street and postal town directly to [HM Land Registry’s query service](https://landregistry.data.gov.uk/landregistry/query) in the browser. A street search can span postcodes. The result shows up to 1,000 sales at a time, newest first. Load older sales until the partial-results notice clears. Totals and medians describe loaded records that match the filters. Search terms stay out of the Housing Pulse URL. Address filtering happens locally. The app does not store live results, send addresses to CoolCode or offer address exports. Official results links send the search to the registry and record links send a transaction identifier.

The [Price Paid Data guide](https://www.gov.uk/guidance/about-the-price-paid-data) describes exclusions, corrections and registration delays. Category A covers standard sales from 1995. Switch to category B to see additional transactions identified from October 2013. The tool excludes the Other property type. It defaults to A when available. The median is the central price, or the mean of the two central prices for an even count. The history compares the first and last nominal sale prices for a single address ID. A rebuilt home or reused address can change what that represents. A postcode or address change can break a match. Recent months are incomplete. For area trends use the mix-adjusted [UK price index](https://coolcode.ca/housing-pulse/uk/).

Run `node scripts/sales.mjs` to refresh the six examples without a key. The existing monthly workflow runs on the 20th at 08:27 UTC and also supports manual UK updates. Each example drops address text and address IDs before saving. The collector retains the previous checked date and records for an unavailable, truncated or unexpectedly small response. Tests and ordinary push builds use the saved file offline. No credentials are needed for this feature.

Contains HM Land Registry data © Crown copyright and database right 2021. This data is licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). [Separate address conditions](https://www.gov.uk/government/statistical-data-sets/price-paid-data-downloads#licence) apply. Addresses are displayed only to show residential sale prices.

## After the sale

[Halifax residential tax comparison](https://coolcode.ca/housing-pulse/halifax-tax/) uses the same 2026 assessment notice for both values. Use the applicable taxable capped value and uncapped assessed value. If the notice has no cap, use the same assessed value twice to see the baseline. No address, account credentials or assessment values are submitted or saved.

The urban example includes transit, fire hydrants and right of way. Confirm each charge against the bill or maps. Switching tax areas clears these choices. The comparison applies the general rate, supplementary education, climate action, property valuation and mandatory education in all three areas. Community rates, private road and local improvement charges, rebates and transfer taxes are excluded. Each annual total is rounded once to cents, then the difference is divided by twelve. This holds rates fixed to isolate the assessment change. Future bills can differ.

Review [HRM's published schedule and maps](https://www.halifax.ca/home-property/property-taxes/tax-rates) and [PVSC's assessment rules](https://www.pvsc.ca/understand-your-assessment/capped-assessment-program) before changing editions. The December 21, 2026 check is separate from the monthly housing refresh. Update the edition and integer thousandths of a dollar per $100 in `web/halifax-tax/model.mjs`, dated page and notice labels, worked examples, tool record and tests together.
