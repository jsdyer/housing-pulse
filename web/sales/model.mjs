// HM Land Registry Price Paid Data. Keep addresses in browser memory only.
export const source = "https://landregistry.data.gov.uk/landregistry/query";
export const credit =
  "Contains HM Land Registry data © Crown copyright and database right 2021. This data is licensed under the Open Government Licence v3.0.";
export const types = {
  terraced: "Terraced",
  detached: "Detached",
  "semi-detached": "Semi-detached",
  "flat-maisonette": "Flat or maisonette",
};
const idPattern =
  /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/i;
export const limit = 1000;
export function postcode(value) {
  const s = value.toUpperCase().replace(/\s/g, "");
  if (!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(s))
    throw Error("Enter a full England or Wales postcode, such as YO23 1AL.");
  return s.slice(0, -3) + " " + s.slice(-3);
}
function place(s) {
  const value = s
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .toUpperCase();
  if (!/^[\p{L}\d .,'()&/-]{2,90}$/u.test(value))
    throw Error(
      "Enter both the street and its postal town using the names from the register.",
    );
  return value;
}
export function parameters(mode, code, street, town) {
  if (mode === "street") return { street: place(street), town: place(town) };
  return { code: postcode(code) };
}
export function queryFor(criteria, offset = 0) {
  if (!Number.isSafeInteger(offset) || offset < 0)
    throw Error("Invalid offset");
  let match;
  if (criteria.id) {
    if (!idPattern.test(criteria.id)) throw Error("Invalid transaction ID");
    match =
      "VALUES ?r { <http://landregistry.data.gov.uk/data/ppi/transaction/" +
      criteria.id +
      "/current> } ?a common:postcode ?postcode .";
  } else if (criteria.code) {
    match = '?a common:postcode "' + postcode(criteria.code) + '" .';
  } else {
    match =
      '?a common:postcode ?postcode ; common:street "' +
      place(criteria.street) +
      '" ; common:town "' +
      place(criteria.town) +
      '" .';
  }
  const query = `PREFIX ppi: <http://landregistry.data.gov.uk/def/ppi/>
PREFIX common: <http://landregistry.data.gov.uk/def/common/>
SELECT * WHERE {
${match}
?r ppi:propertyAddress ?a; ppi:transactionDate ?date; ppi:pricePaid ?price; ppi:propertyType ?type; ppi:estateType ?tenure; ppi:newBuild ?new; ppi:transactionCategory ?category .
FILTER (?type IN (common:detached,common:semi-detached,common:terraced,common:flat-maisonette))
OPTIONAL {?a common:paon ?house} OPTIONAL {?a common:saon ?flat} OPTIONAL {?a common:street ?street} OPTIONAL {?a common:town ?town}
} ORDER BY DESC(?date) ?r LIMIT ${criteria.id ? 1 : limit + 1} OFFSET ${offset}`;
  return source + "?" + new URLSearchParams({ query, output: "json" });
}
export function registryForm(criteria) {
  return (
    "https://landregistry.data.gov.uk/app/ppd/ppd_data.html?" +
    new URLSearchParams(
      criteria.code
        ? { postcode: criteria.code }
        : { street: criteria.street, town: criteria.town },
    )
  );
}
function record(raw, criteria) {
  const s = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k, v.value]),
  );
  const type = s.type.split("/").at(-1);
  const tenure = s.tenure.split("/").at(-1);
  const category = {
    standardPricePaidTransaction: "A",
    additionalPricePaidTransaction: "B",
  }[s.category.split("/").at(-1)];
  const id = s.r.match(
    /^https?:\/\/landregistry\.data\.gov\.uk\/data\/ppi\/transaction\/([^/]+)\/current$/,
  )?.[1];
  const group = s.a.match(
    /^https?:\/\/landregistry\.data\.gov\.uk\/data\/ppi\/address\/([a-z0-9-]+)$/i,
  )?.[1];
  const price = Number(s.price),
    date = s.date;
  if (
    !group ||
    !idPattern.test(id) ||
    !Object.hasOwn(types, type) ||
    !["freehold", "leasehold"].includes(tenure) ||
    !["true", "false"].includes(s.new) ||
    !["A", "B"].includes(category) ||
    !Number.isSafeInteger(price) ||
    price < 1 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date < "1995-01-01" ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error("Unexpected sale fields");
  const street = [s.house, s.street].filter(Boolean).join(" ");
  const address = [s.flat, street, s.town, s.postcode || criteria.code]
    .filter(Boolean)
    .join(", ");
  return {
    id,
    group,
    address,
    price,
    date,
    type,
    category,
    tenure,
    fresh: s.new === "true",
  };
}
export function readPage(data, criteria) {
  const rows = data?.results?.bindings;
  if (!Array.isArray(rows) || rows.length > limit + 1)
    throw Error("Unexpected register response");
  return {
    rows: rows.slice(0, limit).map((r) => record(r, criteria)),
    more: rows.length > limit,
  };
}
export async function lookup(criteria, offset, signal) {
  const res = await fetch(queryFor(criteria, offset), {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  if (!res.ok) throw Error("Source unavailable");
  return readPage(await res.json(), criteria);
}
export function unique(rows) {
  return [...new Map(rows.map((r) => [r.id, r])).values()].sort(
    (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
  );
}
// All address text and source address IDs are dropped before saving examples.
export function snapshot(rows) {
  const groups = [...new Set(rows.map((r) => r.group))].sort();
  return unique(rows).map(
    ({ id, date, price, type, tenure, category, fresh, group }) => ({
      id,
      date,
      price,
      type,
      tenure,
      category,
      fresh,
      group: String(groups.indexOf(group) + 1).padStart(2, "0"),
    }),
  );
}
export function stats(rows) {
  if (!rows.length) return { count: 0, median: null, repeat: 0 };
  const sorted = rows.map((r) => r.price).sort((a, b) => a - b);
  const n = sorted.length;
  return {
    count: n,
    median: (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2,
    low: sorted[0],
    high: sorted[n - 1],
    repeat: byAddress(rows).filter((g) => g.length > 1).length,
  };
}
export function byAddress(rows) {
  const map = new Map();
  for (const row of rows) {
    if (!map.has(row.group)) map.set(row.group, []);
    map.get(row.group).push(row);
  }
  return [...map.values()]
    .map((g) => g.sort((a, b) => a.date.localeCompare(b.date)))
    .sort(
      (a, b) =>
        b.length - a.length ||
        b.at(-1).date.localeCompare(a.at(-1).date) ||
        a[0].group.localeCompare(b[0].group),
    );
}
export function filtered(rows, { first, last, category, type, tenure, term }) {
  const q = term.toLowerCase().trim();
  return rows.filter(
    (r) =>
      r.date.slice(0, 4) >= first &&
      r.date.slice(0, 4) <= last &&
      (!type || r.type === type) &&
      (!category || category === r.category) &&
      (!tenure || r.tenure === tenure) &&
      (!q || (r.address || "Group " + r.group).toLowerCase().includes(q)),
  );
}
export function annual(rows, first, last) {
  const years = new Map();
  for (const row of rows) {
    const year = Number(row.date.slice(0, 4));
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(row);
  }
  return Array.from({ length: Number(last) - Number(first) + 1 }, (_, i) => {
    const year = Number(first) + i;
    return { year, ...stats(years.get(year) || []) };
  });
}
