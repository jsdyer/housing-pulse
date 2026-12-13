import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  annual,
  byAddress,
  credit,
  filtered,
  limit,
  parameters,
  postcode,
  queryFor,
  readPage,
  registryForm,
  snapshot,
  source,
  stats,
  unique,
} from "../web/sales/model.mjs";

const id = "00000000-0000-0000-0000-000000000012";
const example = {
  r: "http://landregistry.data.gov.uk/data/ppi/transaction/" + id + "/current",
  a: "http://landregistry.data.gov.uk/data/ppi/address/abcdef",
  category: "standardPricePaidTransaction",
  tenure: "freehold",
  date: "2008-02-29",
  price: "240000",
  new: "false",
  type: "terraced",
  house: "2",
  street: "TEST ROAD",
  town: "TEST",
};
const raw = (e) =>
  Object.fromEntries(Object.entries(e).map(([k, value]) => [k, { value }]));
const page = (xs) =>
  readPage({ results: { bindings: xs.map(raw) } }, { code: "YO23 1AL" });
test("Search accepts only complete postcodes, exact names or a transaction ID", () => {
  assert.equal(postcode(" yo231Al "), "YO23 1AL");
  assert.equal(postcode("W1A1AA"), "W1A 1AA");
  assert.throws(() => postcode("YO23"));
  const street = parameters("street", "", " queen’s  lane ", "York");
  assert.deepEqual(street, { street: "QUEEN'S LANE", town: "YORK" });
  assert.throws(() => queryFor({ ...street, town: 'York" . ?a ?b ?c' }));
  assert.throws(() => queryFor({ id: "x>" }));
  assert.throws(() => queryFor({ code: "YO23 1AL" }, -1));
  const url = new URL(queryFor(street, limit));
  assert.equal(url.origin + url.pathname, source);
  assert.match(url.searchParams.get("query"), /common:town "YORK"/);
  assert.match(url.searchParams.get("query"), /LIMIT 1001 OFFSET 1000/);
  assert.ok(
    new URL(queryFor({ id })).searchParams
      .get("query")
      .includes(id + "/current>"),
  );
  assert.equal(
    new URL(registryForm(street)).searchParams.get("street"),
    street.street,
  );
});
test("Parser checks source records and discards private address details for examples", () => {
  const {
    rows: [row],
    more,
  } = page([example]);
  assert.equal(row.address, "2 TEST ROAD, TEST, YO23 1AL");
  assert.equal(row.category, "A");
  assert.equal(row.fresh, false);
  assert.equal(row.price, 240000);
  assert.equal(more, false);
  assert.equal(
    page([{ ...example, category: "additionalPricePaidTransaction" }]).rows[0]
      .category,
    "B",
  );
  assert.throws(() => page([{ ...example, date: "2008-02-30" }]));
  assert.throws(() => page([{ ...example, type: "other" }]));
  assert.throws(() => page([{ ...example, price: "-1" }]));
  assert.throws(() => page([{ ...example, r: "https://example.com/" }]));
  assert.throws(() => readPage({}, {}));
  assert.equal(page(Array(limit + 1).fill(example)).more, true);
  const saved = snapshot([row, row]);
  assert.equal(saved.length, 1);
  assert.equal(saved[0].group, "01");
  assert.equal(saved[0].id, id);
  assert.doesNotMatch(JSON.stringify(saved), /TEST ROAD|abcdef|address/);
});
test("Medians and exact matches refer to loaded, filtered sales and keep empty years", () => {
  const row = page([example]).rows[0];
  const sales = unique([
    row,
    { ...row, id: "2", price: 320000, date: "2010-06-01" },
    {
      ...row,
      id: "3",
      price: 100000,
      date: "2020-05-01",
      category: "B",
      group: "cafe",
    },
  ]);
  assert.equal(stats(sales).median, 240000);
  const selected = filtered(sales, {
    first: "2008",
    last: "2020",
    category: "A",
    term: "2 test",
  });
  assert.deepEqual(stats(selected), {
    count: 2,
    low: 240000,
    high: 320000,
    median: 280000,
    repeat: 1,
  });
  assert.deepEqual(
    byAddress(sales)[0].map((r) => r.date),
    ["2008-02-29", "2010-06-01"],
  );
  assert.deepEqual(
    annual(selected, 2008, 2010).map((x) => x.median),
    [240000, null, 320000],
  );
  assert.equal(
    filtered(sales, { first: "2008", last: "2020", type: "detached", term: "" })
      .length,
    0,
  );
});
test("Dated saved examples carry attribution, no address text and no duplicates", () => {
  const data = JSON.parse(
    readFileSync(new URL("../web/data/sale-examples.json", import.meta.url)),
  );
  assert.equal(data.credit, credit);
  assert.ok(data.places.some((p) => p.key === "cardiff"));
  assert.ok(data.places.some((p) => p.key === "york"));
  for (const p of data.places) {
    assert.equal(p.code, postcode(p.code));
    assert.match(p.checked, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(unique(p.rows), p.rows);
    assert.ok(p.rows.length >= 10);
    for (const row of p.rows) {
      assert.deepEqual(Object.keys(row).sort(), [
        "category",
        "date",
        "fresh",
        "group",
        "id",
        "price",
        "tenure",
        "type",
      ]);
      assert.match(row.group, /^\d+$/);
      assert.ok(row.price > 0);
      assert.ok(queryFor({ id: row.id }));
    }
  }
});
