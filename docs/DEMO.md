# How TripReady works

The idea was to help someone planning a trip answer two questions. What should I pack? Could a holiday affect what’s open?

## Try two places with the same name

Search for Paris and choose France. Then select Paris in Texas. The weather changes because the cities have different coordinates. The holidays change because they are in different countries. That’s why the city search comes first.

The line chart makes it easy to spot a cold night. The table below it gives exact temperatures and precipitation chances. Chart.js draws the lines, and Lucide changes the bookmark icon when you save a city.

## Check a city again

Save a city, go back to Home and open it again. Supabase keeps the city name and coordinates. TripReady asks for a fresh forecast each time, so you don’t end up looking at last week’s weather.

## How the work was organized

The API tests used Paris, France. That made it a useful starting point for checking the website. The next step was putting the forecast and holidays side by side. Both depend on the city search, but a problem loading holidays shouldn’t stop the forecast from showing.

The Week 13 Express setup keeps the database key on the server. Testing saved cities locally lets the search and display work be checked separately from the online database. The final check is to save and remove a city on the deployed site while watching the trips table in Supabase.
