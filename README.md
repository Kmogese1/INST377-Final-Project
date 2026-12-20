# TripReady

[Open TripReady](https://inst-377-final-project-eight-jet.vercel.app/)

I made TripReady for INST377 so you can check the weather and public holidays in one place. Search for a city to see its seven-day forecast. You can also check holidays for this year or next year and save cities for later.

Try searching for Paris. Picking Texas instead of France changes both the forecast and the holiday list.

**Target browsers** include Chrome, Firefox, Edge and Safari on desktop, Chrome on Android and Safari on iPhone.

[Developer manual](#developer-manual)

## Developer manual

### Run the app

Install Node.js 24. In the project folder, run these commands to install the packages and start the server.

```sh
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). Run `npm test` to check the pages, API inputs and saved cities. The database test uses a mock Supabase server.

Locally, the app saves cities in `trips.json` unless you connect Supabase. To connect it, run [schema.sql](https://github.com/Kmogese1/INST377-Final-Project/blob/main/docs/schema.sql) in Supabase. Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in your local `.env` or in Vercel’s environment variables. Restart or redeploy after changes. Keep the key out of GitHub.

### API routes

| Request | What it does |
| --- | --- |
| GET /api/cities?q=Paris | Finds cities with that name |
| GET /api/weather?lat=48.85&lon=2.35 | Gets current weather and a seven-day forecast |
| GET /api/holidays?code=FR&year=2026 | Lists national holidays by country and year |
| GET /api/trips | Lists saved cities |
| POST /api/trips | Saves a city from the search results |
| DELETE /api/trips | Removes a city using its latitude and longitude |

The three trips routes use the browser’s `X-Trip-ID` header. POST takes a city result as JSON. DELETE only needs `lat` and `lon`.

### Limitations and future plans

Saved cities only show up in the same browser. The calendar also leaves out regional holidays. I’d like to add regional holidays and let people enter trip dates to see which holidays overlap.
