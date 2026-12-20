const express = require("express");
const bodyParser = require("body-parser");
const supabaseClient = require("@supabase/supabase-js");
const fs = require("node:fs");
const dotenv = require("dotenv");

const app = express();
const port = process.env.PORT || 3000;
if (!process.env.TRIP_FILE) dotenv.config({ quiet: true });

app.use(bodyParser.json({ limit: "5kb" }));
app.use(express.static(__dirname + "/public", { index: false }));

// Initialize Supabase Client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_KEY;
const local = !supabaseUrl && !supabaseKey && !process.env.VERCEL;
const file = process.env.TRIP_FILE || "trips.json";
const supabase =
  supabaseUrl && supabaseKey
    ? supabaseClient.createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

app.get("/", (req, res) => {
  res.sendFile("public/index.html", { root: __dirname });
});

function check(ok) {
  if (!ok) throw Object.assign(new Error("Invalid request"), { status: 400 });
}

async function getJSON(endpoint) {
  const r = await fetch(endpoint, {
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error("Provider status " + r.status);
  return r.json();
}

function validCoord(number, max) {
  return Number.isFinite(number) && Math.abs(number) <= max;
}

app.get("/api/cities", async (req, res) => {
  const name = String(req.query.q || "").trim();
  check(name.length >= 2 && name.length <= 80);
  const data = await getJSON(
    "https://geocoding-api.open-meteo.com/v1/search?" +
      new URLSearchParams({ name, count: 6, language: "en" }),
  );
  res.json(
    (data.results || [])
      .filter((c) => c.country_code)
      .map((c) => ({
        city: c.name,
        country: c.country || c.country_code,
        region: c.admin1 || "",
        code: c.country_code,
        lat: c.latitude,
        lon: c.longitude,
      })),
  );
});

app.get("/api/weather", async (req, res) => {
  const { lat, lon } = req.query;
  check(lat && lon && validCoord(+lat, 90) && validCoord(+lon, 180));
  res.json(
    await getJSON(
      "https://api.open-meteo.com/v1/forecast?" +
        new URLSearchParams({
          latitude: lat,
          longitude: lon,
          current: "temperature_2m,relative_humidity_2m,weather_code",
          daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max",
          forecast_days: 7,
          timezone: "auto",
        }),
    ),
  );
});

app.get("/api/holidays", async (req, res) => {
  const { code, year } = req.query;
  check(/^[A-Z]{2}$/.test(code) && /^20\d\d$/.test(year));
  const data = await getJSON("https://nagerholidays.com/api/v4/Holidays/" + code + "/" + year);
  res.json(
    data
      .filter((h) => h.nationalHoliday && h.holidayTypes.includes("Public"))
      .map(({ date, name }) => ({ date, name })),
  );
});

app.use("/api/trips", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!local && !supabase)
    return res.status(503).json({ error: "Connect Supabase to use bookmarks." });
  const owner = req.get("X-Trip-ID");
  check(/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(owner));
  req.owner = owner;
  next();
});

// Local testing works without a database. Vercel always uses Supabase.
function localTrips(owner, method, city) {
  let rows = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  if (method !== "GET") {
    rows = rows.filter(
      (row) => row.owner !== owner || row.lat !== city.lat || row.lon !== city.lon,
    );
    if (method === "POST") rows.unshift({ owner, ...city });
    fs.writeFileSync(file, JSON.stringify(rows));
  }
  return rows.filter((row) => row.owner === owner).map(({ owner, ...city }) => city);
}

async function databaseTrips(owner, method, city) {
  if (method === "POST") {
    const { error } = await supabase
      .from("trips")
      .upsert({ owner, ...city }, { onConflict: "owner,lat,lon" });
    if (error) throw error;
  }
  if (method === "DELETE") {
    const { error } = await supabase
      .from("trips")
      .delete()
      .eq("owner", owner)
      .eq("lat", city.lat)
      .eq("lon", city.lon);
    if (error) throw error;
  }
  const { data, error } = await supabase
    .from("trips")
    .select("city,country,region,code,lat,lon")
    .eq("owner", owner)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

async function sendTrips(req, res, city) {
  const items = local
    ? localTrips(req.owner, req.method, city)
    : await databaseTrips(req.owner, req.method, city);
  res.json({ storage: local ? "local" : "Supabase", items });
}

app.get("/api/trips", (req, res) => sendTrips(req, res));

app.post("/api/trips", (req, res) => {
  const { city, country, region, code, lat, lon } = req.body || {};
  check(validCoord(lat, 90) && validCoord(lon, 180));
  check([city, country, region].every((value) => typeof value === "string" && value.length <= 120));
  check(city.trim() && country.trim() && typeof code === "string" && /^[A-Z]{2}$/.test(code));
  return sendTrips(req, res, { city, country, region, code, lat, lon });
});

app.delete("/api/trips", (req, res) => {
  const { lat, lon } = req.body || {};
  check(validCoord(lat, 90) && validCoord(lon, 180));
  return sendTrips(req, res, { lat, lon });
});

app.use((err, req, res, next) => {
  const bad = err.status >= 400 && err.status < 500;
  res.status(bad ? err.status : 502).json({
    error: bad
      ? "Check your input and try again."
      : "Service unavailable. Please try again shortly.",
  });
});

if (require.main === module && !process.env.VERCEL)
  app.listen(port, () => console.log("TripReady at http://localhost:" + port));
module.exports = app;
