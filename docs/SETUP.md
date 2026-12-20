# TripReady setup

## Run it locally

Install Node.js 24 and open a terminal in the project folder.

```sh
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). You can try the app without Supabase. Saved cities go in `trips.json` until you connect the database.

## Connect Supabase

Run [schema.sql](schema.sql) in the Supabase SQL Editor. Check that the `trips` table appears in Table Editor.

For local testing, create a .env file in the project folder. Fill in `SUPABASE_URL` with your project URL and `SUPABASE_KEY` with your server secret key. Restart the app. Keep `.env` out of GitHub.

## Deploy to Vercel

Import the GitHub repo into Vercel. Check that Production has `SUPABASE_URL` and either `SUPABASE_SECRET_KEY` or `SUPABASE_KEY`. Deploy the project.

## Test the live site

Search for Paris, France. Check the forecast and holidays, then save Paris. Refresh the page to make sure it’s still there. Remove it and check that the row disappears from `trips`.
