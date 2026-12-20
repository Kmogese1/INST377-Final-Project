const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");

test("Supabase client sends scoped reads, upserts and deletes to a mock REST server", async (t) => {
  const calls = [];
  const mock = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    calls.push({
      method: req.method,
      url: new URL(req.url, "http://localhost"),
      body: body && JSON.parse(body),
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end("[]");
  });
  mock.listen(0, "127.0.0.1");
  t.after(() => mock.close());
  await once(mock, "listening");
  process.env.SUPABASE_URL = "http://127.0.0.1:" + mock.address().port;
  process.env.SUPABASE_KEY = "fake-test-key";
  process.env.TRIP_FILE = "unused";
  const app = require("../index").listen(0, "127.0.0.1");
  t.after(() => app.close());
  await once(app, "listening");
  const owner = crypto.randomUUID();
  const city = {
    city: "Paris",
    region: "Paris",
    country: "France",
    code: "FR",
    lat: 48.85,
    lon: 2.35,
  };
  for (const method of ["POST", "GET", "DELETE"]) {
    const r = await fetch(
      "http://127.0.0.1:" + app.address().port + "/api/trips",
      {
        method,
        headers: { "Content-Type": "application/json", "X-Trip-ID": owner },
        body: method === "GET" ? undefined : JSON.stringify(city),
      },
    );
    assert.equal(r.status, 200);
    assert.equal((await r.json()).storage, "Supabase");
  }
  assert.deepEqual(
    calls.map((c) => c.method),
    ["POST", "GET", "GET", "DELETE", "GET"],
  );
  assert.deepEqual(calls[0].body, { owner, ...city });
  for (const call of calls.slice(1)) {
    assert.equal(call.url.pathname, "/rest/v1/trips");
    assert.equal(call.url.searchParams.get("owner"), "eq." + owner);
  }
  assert.equal(calls[3].url.searchParams.get("lon"), "eq.2.35");
});
