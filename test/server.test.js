const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const dir = fs.mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "trip-"),
);
process.env.TRIP_FILE = dir + "/data.json";
process.env.SUPABASE_URL = "";
process.env.SUPABASE_KEY = "";
process.env.VERCEL = "";
const server = require("../index").listen(0, "127.0.0.1");
after(() => {
  server.close();
  fs.rmSync(dir, { recursive: true });
});
const owner = crypto.randomUUID();
const city = {
  city: "Paris",
  country: "France",
  region: "Paris",
  lat: 48.85,
  lon: 2.35,
  code: "FR",
};
async function request(path, method = "GET", body, id = owner) {
  if (!server.listening) await require("events").once(server, "listening");
  return fetch("http://127.0.0.1:" + server.address().port + path, {
    method,
    headers: { "X-Trip-ID": id, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
test("pages and browser libraries load", async () => {
  for (const p of ["/", "/plan.html", "/about.html", "/icons.js", "/chart.js"])
    assert.equal((await request(p)).status, 200);
});
test("invalid parameters are rejected", async () => {
  for (const p of [
    "cities?q=x",
    "weather?lat=95&lon=2",
    "holidays?code=X&year=2026",
  ])
    assert.equal((await request("/api/" + p)).status, 400);
  assert.equal((await request("/api/trips", "POST", {})).status, 400);
});
test("bookmarks persist, deduplicate and stay separate", async () => {
  const list = async (...args) =>
    (await (await request("/api/trips", ...args)).json()).items;
  await list("POST", city);
  await list("POST", city);
  assert.deepEqual(await list(), [city]);
  assert.deepEqual(await list("GET", undefined, crypto.randomUUID()), []);
  assert.deepEqual(await list("DELETE", city), []);
  assert.deepEqual(await list(), []);
});
