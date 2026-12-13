import {
  types,
  lookup,
  queryFor,
  unique,
  registryForm,
  parameters,
  limit,
  filtered,
  byAddress,
  stats,
  annual,
} from "./model.mjs";
const $ = (id) => document.getElementById(id);
const set = (id, text) => {
  $(id).textContent = text;
};
const el = (tag, text = "") =>
  Object.assign(document.createElement(tag), { textContent: text });
const gbp = (value) =>
  value === null
    ? "—"
    : value.toLocaleString("en-GB", {
        style: "currency",
        currency: "GBP",
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      });
const heading = (r) => r.address || "Group " + r.group;
const saleLabel = (n) => n + " sale" + (n === 1 ? "" : "s");
const perPage = 20;
let examples = [],
  view,
  groups = [],
  visible = [],
  selected,
  year,
  page = 0,
  run;
const keys = ["first", "last", "type", "tenure", "category", "term"];
const choices = () => Object.fromEntries(keys.map((k) => [k, $(k).value]));

function sourceLink(row, label) {
  const a = el("a", label);
  a.href = queryFor({ id: row.id });
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.title = "Open the original HM Land Registry sale record as JSON";
  return a;
}
function selectMode() {
  const street = $("mode").value === "street";
  $("form").querySelector(".query").classList.toggle("street", street);
  $("byCode").hidden = street;
  $("byTown").hidden = $("byStreet").hidden = !street;
  for (const k of ["postcode", "street", "town"]) {
    const enabled = (k === "postcode") !== street;
    $(k).disabled = !enabled;
    $(k).required = enabled;
  }
}
function stop() {
  run?.abort();
  run = undefined;
  $("go").disabled = $("more").disabled = false;
  set("status", "");
}
function example(p) {
  stop();
  $("form").reset();
  selectMode();
  $("postcode").value = p.code;
  openView({
    rows: p.rows,
    key: p.key,
    checked: p.checked,
    label: p.name + " · " + p.code,
    criteria: { code: p.code },
  });
}
async function live(more = false) {
  stop();
  let criteria;
  try {
    criteria = more
      ? view.criteria
      : parameters(
          $("mode").value,
          $("postcode").value,
          $("street").value,
          $("town").value,
        );
  } catch (e) {
    set("status", e.message);
    return;
  }
  const label = criteria.code || criteria.street + ", " + criteria.town;
  const offset = more ? view.offset : 0;
  const request = (run = new AbortController());
  const timer = setTimeout(() => request.abort(), 40000);
  $("go").disabled = $("more").disabled = true;
  set("status", "Searching HM Land Registry for " + label + "…");
  try {
    const response = await lookup(criteria, offset, request.signal);
    if (request !== run) return;
    if (!more && !response.rows.length) {
      clearLive(true);
      set(
        "status",
        "No matching residential sales for " +
          label +
          ". Check the exact postal town and street or try a full postcode in England or Wales.",
      );
      $("status").append(" ", registryLink(criteria));
      return;
    }
    const rows = unique(
      more ? [...view.rows, ...response.rows] : response.rows,
    );
    openView(
      {
        criteria,
        rows,
        offset: offset + response.rows.length,
        more: response.more,
        label,
        checked: new Date().toISOString().slice(0, 10),
      },
      more,
    );
    set("status", "Loaded " + saleLabel(rows.length) + " for " + label + ".");
  } catch {
    if (request === run) {
      set(
        "status",
        "HM Land Registry could not return sales for " +
          label +
          ". Try again or choose a saved example." +
          (view ? " The previous result is still shown." : ""),
      );
      $("status").append(" ", registryLink(criteria));
    }
  } finally {
    clearTimeout(timer);
    if (request === run) {
      run = undefined;
      $("go").disabled = $("more").disabled = false;
    }
  }
}
function registryLink(criteria) {
  const link = el("a", "Open the official search ↗");
  link.href = registryForm(criteria);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}
function clearSearchLink(key = "") {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  if (key) url.searchParams.set("example", key);
  history.replaceState(null, "", url);
  $("share").hidden = !key;
  $("share").href = url;
  for (const b of $("examples").querySelectorAll("button"))
    b.setAttribute("aria-pressed", String(b.dataset.key === key));
}
function openView(data, more = false) {
  const old = more ? choices() : null;
  const extend = more && old.first === $("first").options[0].value;
  view = data;
  const preset = Boolean(view.key);
  clearSearchLink(view.key);
  $("viewer").hidden = false;
  set(
    "edition",
    (preset ? "SAVED EXAMPLE · CHECKED " : "LIVE LOOKUP · RETRIEVED ") +
      data.checked +
      " UTC",
  );
  set("title", data.label);
  $("official").href = registryForm(data.criteria);
  $("forget").hidden = preset;
  set(
    "sourceNote",
    preset
      ? "One postcode only. Group numbers link records with the same registry address. To see the addresses, look up this postcode above."
      : "Exact register address matches only. Refine by flat or house number below. Prices come from the transfer records.",
  );
  const a = el("a", "How the data works");
  a.href = "#methods";
  $("sourceNote").append(" ", a);
  $("partial").hidden = !data.more;
  set(
    "warning",
    "Only the newest " +
      data.rows.length +
      " sales are loaded. Totals and comparisons cover these records.",
  );
  $("more").textContent =
    "Load up to " + limit.toLocaleString("en-GB") + " older sales";
  set("filterName", preset ? "Filter by group" : "Filter by address or flat");
  set("colLabel", preset ? "Address group" : "Address");
  $("term").placeholder = preset
    ? "e.g. " + data.rows[0].group
    : "e.g. 12 or Flat 2";
  const low = Number(data.rows.at(-1).date.slice(0, 4)),
    high = Number(data.rows[0].date.slice(0, 4));
  const years = Array.from({ length: high - low + 1 }, (_, i) =>
    String(low + i),
  );
  for (const id of ["first", "last"])
    $(id).replaceChildren(...years.map((y) => new Option(y, y)));
  if (old) {
    for (const k of keys) $(k).value = old[k];
    if (extend) $("first").value = low;
    update();
  } else reset();
}
function reset() {
  $("first").selectedIndex = 0;
  $("last").selectedIndex = $("last").options.length - 1;
  $("term").value = $("type").value = $("tenure").value = "";
  $("category").value = view.rows.some((r) => r.category === "A") ? "A" : "";
  $("sort").value = "new";
  $("metric").value = "median";
  selected = null;
  update();
}
function update() {
  const filters = choices();
  visible = filtered(view.rows, filters);
  $("empty").hidden = !!visible.length;
  $("analysis").hidden = $("ledger").hidden = !visible.length;
  if (!visible.length) {
    set(
      "empty",
      "No matching sales for this selection. Reset the filters or include both categories.",
    );
    return;
  }
  const s = stats(visible);
  set("count", s.count.toLocaleString("en-GB"));
  set("median", gbp(s.median));
  set("span", gbp(s.low) + " – " + gbp(s.high));
  set("repeat", s.repeat);
  groups = byAddress(visible);
  const opts = groups.map(
    (g) => new Option(heading(g[0]) + " · " + saleLabel(g.length), g[0].group),
  );
  $("group").replaceChildren(...opts);
  if (groups.some((g) => g[0].group === selected)) $("group").value = selected;
  selected = $("group").value;
  year = undefined;
  page = 0;
  drawYears();
  drawHome();
  drawRows();
}
function drawYears() {
  const years = annual(
    visible,
    Number($("first").value),
    Number($("last").value),
  );
  const key = $("metric").value;
  const max = Math.max(1, ...years.map((y) => y[key] ?? 0));
  $("plot").replaceChildren(
    ...years.map((x) => {
      const b = el("button");
      b.title =
        x.year +
        " · " +
        saleLabel(x.count) +
        (x.count ? " · Median " + gbp(x.median) : "");
      b.setAttribute("aria-label", b.title);
      b.dataset.year = x.year;
      b.disabled = !x.count;
      if (x.count) {
        const shape = el("span");
        shape.style.height = (x[key] / max) * 100 + "%";
        b.append(shape);
        b.onclick = () => {
          year = year === x.year ? undefined : x.year;
          page = 0;
          highlightYear();
          drawRows();
        };
      }
      return b;
    }),
  );
  const ends = [years[0].year, years.at(-1).year];
  $("axis").replaceChildren(
    el("span", ends[0]),
    el("span", "Peak " + (key === "median" ? gbp(max) : saleLabel(max))),
    el("span", ends[0] === ends[1] ? "" : ends[1]),
  );
  highlightYear();
}
function highlightYear() {
  for (const b of $("plot").children)
    b.setAttribute("aria-pressed", String(Number(b.dataset.year) === year));
  const rows = year
    ? visible.filter((r) => Number(r.date.slice(0, 4)) === year)
    : visible;
  set(
    "yearInfo",
    (year || "All selected years") +
      " · " +
      saleLabel(rows.length) +
      " · Median " +
      gbp(stats(rows).median),
  );
  $("all").hidden = $("showAll").hidden = !year;
}
function drawHome() {
  const group = groups.find((g) => g[0].group === selected);
  const a = group[0],
    b = group.at(-1);
  const text =
    group.length === 1
      ? "One recorded sale in this selection."
      : a.date === b.date
        ? "Multiple transfers on one date."
        : gbp(a.price) +
          " in " +
          a.date.slice(0, 4) +
          " to " +
          gbp(b.price) +
          " in " +
          b.date.slice(0, 4) +
          " · " +
          (b.price / a.price - 1).toLocaleString("en-GB", {
            style: "percent",
            signDisplay: "exceptZero",
            maximumFractionDigits: 1,
          });
  set("delta", text);
  const highest = Math.max(...group.map((r) => r.price));
  $("trail").replaceChildren(
    ...group.map((r) => {
      const link = sourceLink(r, "");
      const bar = el("i");
      bar.style.width = (r.price / highest) * 100 + "%";
      link.append(bar, el("span", r.date), el("strong", gbp(r.price) + " ↗"));
      return link;
    }),
  );
  set(
    "detail",
    "Each bar opens its sale record. The history uses the full filtered period, even when you inspect one year. Renovations, address changes and inflation can affect comparisons.",
  );
}
function drawRows() {
  const mode = $("sort").value;
  const ordered = visible.filter(
    (r) => !year || Number(r.date.slice(0, 4)) === year,
  );
  if (mode === "old") ordered.reverse();
  if (mode === "high") ordered.sort((a, b) => b.price - a.price);
  if (mode === "low") ordered.sort((a, b) => a.price - b.price);
  const i = page * perPage;
  set("ledgerTitle", (year ? year + " · " : "") + saleLabel(ordered.length));
  set(
    "ledgerNote",
    "Select " +
      (view.key ? "a group" : "an address") +
      " to follow it through the full filtered period. The source links open individual registry records in JSON.",
  );
  $("rows").replaceChildren(
    ...ordered.slice(i, i + perPage).map((r) => {
      const tr = el("tr");
      if (r.group === selected) tr.className = "selected";
      const b = el("button", heading(r));
      b.className = "address";
      b.onclick = () => {
        selected = r.group;
        $("group").value = selected;
        drawHome();
        drawRows();
        $("history").focus();
      };
      const addr = el("td");
      addr.append(b);
      const link = el("td");
      link.append(sourceLink(r, "Record ↗"));
      tr.append(
        el("td", r.date),
        el("td", gbp(r.price)),
        addr,
        el("td", types[r.type] + (r.fresh ? " · New build" : "")),
        el(
          "td",
          (r.tenure === "leasehold" ? "Leasehold" : "Freehold") +
            " · " +
            r.category,
        ),
        link,
      );
      return tr;
    }),
  );
  $("prev").disabled = i === 0;
  $("next").disabled = i + perPage >= ordered.length;
  set(
    "page",
    i +
      1 +
      "–" +
      Math.min(i + perPage, ordered.length) +
      " of " +
      ordered.length,
  );
}
function allYears() {
  year = undefined;
  page = 0;
  highlightYear();
  drawRows();
}
function clearLive(keepQuery = false) {
  stop();
  if (!keepQuery) {
    $("form").reset();
    selectMode();
  }
  $("term").value = "";
  $("rows").replaceChildren();
  $("group").replaceChildren();
  $("trail").replaceChildren();
  set("title", "");
  set("delta", "");
  $("official").removeAttribute("href");
  $("viewer").hidden = true;
  visible = [];
  groups = [];
  selected = null;
  view = null;
  clearSearchLink();
  set(
    "status",
    "Live search cleared. Choose an example or start another search.",
  );
}
async function init() {
  $("mode").onchange = selectMode;
  $("form").onsubmit = (e) => {
    e.preventDefault();
    live();
  };
  $("form").oninput = stop;
  $("forget").onclick = () => clearLive();
  $("more").onclick = () => live(true);
  $("clear").onclick = reset;
  $("type").append(
    ...Object.entries(types).map(([id, name]) => new Option(name, id)),
  );
  for (const key of keys) {
    $(key).oninput = () => {
      if ($("first").value > $("last").value) {
        if (key === "first") $("last").value = $("first").value;
        else $("first").value = $("last").value;
      }
      update();
    };
  }
  $("group").onchange = () => {
    selected = $("group").value;
    drawHome();
    drawRows();
  };
  $("metric").onchange = drawYears;
  $("sort").onchange = () => {
    page = 0;
    drawRows();
  };
  $("prev").onclick = () => {
    page--;
    drawRows();
    $("ledger").focus();
  };
  $("next").onclick = () => {
    page++;
    drawRows();
    $("ledger").focus();
  };
  $("all").onclick = $("showAll").onclick = allYears;
  $("seeYear").onclick = () => $("ledger").focus();
  const response = await fetch("../data/sale-examples.json");
  examples = (await response.json()).places;
  for (const p of examples) {
    const b = el("button", p.name);
    b.dataset.key = p.key;
    b.onclick = () => example(p);
    $("examples").append(b);
  }
  const key = new URLSearchParams(location.search).get("example");
  if (
    !run &&
    !view &&
    !$("postcode").value &&
    !$("street").value &&
    !$("town").value
  )
    example(examples.find((p) => p.key === key) || examples[0]);
}
init().catch(() =>
  set(
    "status",
    "The saved examples could not load. Search for a postcode or street above.",
  ),
);
