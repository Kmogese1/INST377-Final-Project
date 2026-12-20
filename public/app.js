const get = (id) => document.getElementById(id);

let savedCities = [];
let selectedCity;
let forecastChart;
let saving = false;
let holidayRequest = 0;
let weatherRequest = 0;
let useFahrenheit = true;

async function readResponse(response) {
  if (!response.ok) {
    throw new Error("The server could not complete the request.");
  }
  return response.json();
}

function cityName(city) {
  const parts = [city.city, city.region, city.country];
  return [...new Set(parts.filter(Boolean))].join(", ");
}

function sameCity(a, b) {
  return a.lat === b.lat && a.lon === b.lon;
}

function updateSaveButton() {
  if (!selectedCity) return;

  const saved = savedCities.some((city) => sameCity(city, selectedCity));
  const button = get("save");
  button.disabled = saving;
  button.innerHTML = saved
    ? '<i data-lucide="bookmark-check"></i> Remove from saved'
    : '<i data-lucide="bookmark"></i> Save city';
  button.onclick = () => loadSavedCities(saved ? "DELETE" : "POST", selectedCity);
  lucide.createIcons();
}

function displaySavedCities() {
  const list = get("saved");
  list.replaceChildren();
  get("empty").hidden = savedCities.length > 0;

  for (const city of savedCities) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    const params = new URLSearchParams({ q: city.city, lat: city.lat, lon: city.lon });
    link.href = "plan.html?" + params;
    link.textContent = cityName(city);

    const remove = document.createElement("button");
    remove.className = "secondary";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", "Remove " + cityName(city));
    remove.onclick = () => loadSavedCities("DELETE", city);
    item.append(link, remove);
    list.append(item);
  }
}

async function loadSavedCities(method = "GET", city) {
  if (saving) return;
  saving = true;
  updateSaveButton();
  try {
    let browserId = localStorage.getItem("trip-id");
    if (!browserId) {
      browserId = crypto.randomUUID();
      localStorage.setItem("trip-id", browserId);
    }
    const headers = { "X-Trip-ID": browserId };
    if (city) headers["Content-Type"] = "application/json";

    const response = await fetch("/api/trips", {
      method,
      headers,
      body: JSON.stringify(city),
    });
    const result = await readResponse(response);
    savedCities = result.items;
    displaySavedCities();
    get("message").textContent =
      result.storage === "local" ? "Local mode. Cities are saved on this computer." : "";
  } catch {
    get("message").textContent =
      "Couldn’t update saved cities. Check your connection and browser storage.";
  } finally {
    saving = false;
    updateSaveButton();
  }
}

function formatDate(date, options) {
  return new Date(date + "T12:00:00").toLocaleDateString("en-US", options);
}

async function loadHolidays() {
  const request = ++holidayRequest;
  const year = get("year").value;
  const list = get("calendar");
  const status = get("holiday-status");
  list.replaceChildren();
  status.textContent = "Looking up holidays…";

  try {
    const response = await fetch("/api/holidays?code=" + selectedCity.code + "&year=" + year);
    const holidays = await readResponse(response);
    if (request !== holidayRequest) return;

    status.textContent = holidays.length ? "" : "No national holidays found for this year.";
    holidays.sort((a, b) => a.date.localeCompare(b.date));
    for (const holiday of holidays) {
      const item = document.createElement("li");
      const date = document.createElement("time");
      date.dateTime = holiday.date;
      date.textContent = formatDate(holiday.date, { month: "short", day: "numeric" });
      item.append(date, holiday.name);
      list.append(item);
    }
  } catch {
    if (request === holidayRequest) {
      status.textContent = "Holiday dates are unavailable for this country or year.";
    }
  }
}

function condition(code) {
  if (code == null) return "No weather description";
  if (code === 0) return "Clear";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code <= 48) return "Fog";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  if (code <= 86) return "Snow showers";
  return "Thunderstorms";
}

function temperature(celsius) {
  if (celsius == null) return null;
  return Math.round(useFahrenheit ? celsius * 1.8 + 32 : celsius);
}

function degrees(value) {
  return value == null ? "—" : value + "°";
}

function showForecast(data) {
  const { daily, current } = data;
  const unit = useFahrenheit ? "F" : "C";
  const high = daily.temperature_2m_max.map(temperature);
  const low = daily.temperature_2m_min.map(temperature);
  const now = temperature(current.temperature_2m);
  const date = formatDate(current.time.slice(0, 10), { month: "short", day: "numeric" });
  const time = current.time.slice(11, 16);

  get("weather-status").textContent = "";
  get("weather").hidden = false;
  get("now").textContent =
    (now == null ? "" : degrees(now) + unit + " · ") + condition(current.weather_code);
  get("time").textContent =
    date +
    " at " +
    time +
    " local time · Humidity " +
    (current.relative_humidity_2m == null ? "unavailable" : current.relative_humidity_2m + "%");
  get("unit").textContent = useFahrenheit ? "Show °C" : "Show °F";
  get("unit").onclick = () => {
    useFahrenheit = !useFahrenheit;
    showForecast(data);
  };

  const table = get("forecast");
  table.replaceChildren();
  daily.time.forEach((day, i) => {
    const row = table.insertRow();
    const chance = daily.precipitation_probability_max[i];
    row.insertCell().textContent = formatDate(day, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    row.insertCell().textContent = degrees(high[i]);
    row.insertCell().textContent = degrees(low[i]);
    row.insertCell().textContent = chance == null ? "—" : chance + "%";
  });

  forecastChart?.destroy();
  forecastChart = new Chart(get("chart"), {
    type: "line",
    data: {
      labels: daily.time.map((day) => formatDate(day, { weekday: "short" })),
      datasets: [
        { label: "High °" + unit, data: high, borderColor: "#bd5428", backgroundColor: "#bd5428" },
        {
          label: "Low °" + unit,
          data: low,
          borderColor: "#16716e",
          backgroundColor: "#16716e",
          borderDash: [6, 3],
        },
      ],
    },
    options: { animation: false, maintainAspectRatio: false },
  });
}

async function showCity(city) {
  // A second search can finish before the first one. Only show the latest result.
  const request = ++weatherRequest;
  selectedCity = city;
  get("summary").hidden = false;
  get("place").textContent = city.city;
  get("location").textContent = [city.region, city.country].filter(Boolean).join(", ");
  updateSaveButton();
  loadHolidays();

  get("weather").hidden = true;
  get("weather-status").textContent = "Loading the forecast…";
  try {
    const response = await fetch("/api/weather?lat=" + city.lat + "&lon=" + city.lon);
    const data = await readResponse(response);
    if (request === weatherRequest) showForecast(data);
  } catch {
    if (request === weatherRequest) {
      get("weather-status").textContent = "The forecast didn’t load. Try searching again.";
    }
  }
}

async function searchCity(bookmarksReady) {
  const params = new URLSearchParams(location.search);
  const query = (params.get("q") || "").trim();
  const status = get("search-status");
  document.querySelector('input[name="q"]').value = query;

  if (!query) {
    status.textContent = "Search for a city or pick one from your saved list.";
    return;
  }

  status.textContent = "Finding cities…";
  let coords;
  if (params.has("lat") && params.has("lon")) {
    coords = { lat: Number(params.get("lat")), lon: Number(params.get("lon")) };
    await bookmarksReady;
    const saved = savedCities.find((city) => sameCity(city, coords));
    if (saved) {
      status.textContent = "";
      return showCity(saved);
    }
  }

  try {
    const response = await fetch("/api/cities?q=" + encodeURIComponent(query));
    const cities = await readResponse(response);
    if (!cities.length) {
      status.textContent = "No matches. Check the spelling or try a nearby city.";
      return;
    }

    status.textContent = "";
    const select = get("cities");
    cities.forEach((city, i) => select.add(new Option(cityName(city), i)));
    if (coords) {
      const match = cities.findIndex((city) => sameCity(city, coords));
      if (match >= 0) select.selectedIndex = match;
    }
    select.onchange = () => showCity(cities[select.selectedIndex]);
    get("matches").hidden = cities.length < 2;
    showCity(cities[select.selectedIndex]);
  } catch {
    status.textContent = "Couldn’t load cities. Please try again.";
  }
}

lucide.createIcons();
if (get("saved")) {
  const bookmarksReady = loadSavedCities();
  if (get("cities")) {
    const year = new Date().getFullYear();
    get("year").add(new Option(year, year));
    get("year").add(new Option(year + 1, year + 1));
    get("year").onchange = loadHolidays;
    searchCity(bookmarksReady);
  }
}
