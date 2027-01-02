# Weather

Status: scoped, not started.

## Branch dependencies

The backend (task 1) does not depend on the placeholder and can start from
`main` now.

The UI builds on the `design-spike` branch, which is not yet merged. It adds
`WeatherPlaceholder` (`frontend/src/components/weather/WeatherPlaceholder`),
the date headings in `frontend/src/components/calendar/CalendarDateStrip` and
the `FormGroup` and `FormRow` settings layout. Merge it before the settings and
household controls (tasks 2 and 3) and the displays (task 5). The services and
logic in tasks 2–4 can be written from `main`.

## Scope

Show the daily condition and high/low temperature in the calendar's Day and
multi-day headings and on the kiosk.

- Weather source and temperature unit are saved per device, so a travelling
  phone does not change the kiosk. Defaults: household location, Fahrenheit.
- **Use Location** uses the device's location when available and otherwise
  falls back to the household location. Turning it off selects the household
  location.
- Provider: [Open-Meteo](https://open-meteo.com/) for forecasts and geocoding.

Out of scope: current and hourly conditions, alerts, event locations,
historical weather and background weather jobs.

## Requirements

### Settings

A **Weather** group in Settings with:

- A **Use Location** toggle that says the location is sent to Open-Meteo. Ask
  for browser permission only when the user turns it on.
- A **°F / °C** selector.
- The active source: device location, household location or unavailable.
- When permission is denied, location is unavailable or the page is not a
  secure context, fall back to the household location and say why. Do not
  prompt repeatedly.
- When neither location is available, a message saying how to set one up.

### Household location

- Owners and admins search by city or postal code and choose a result. They can
  replace or clear it. Members can only view it.
- Store the display name and coordinates with the household.
- Existing households have no location until one is set. Do not infer it from
  the time zone.

### Forecast display

- Replace the Day heading's placeholder, add compact weather to multi-day
  headings and show today's forecast on the kiosk.
- Give the condition, high and low as accessible text. An icon is never the
  only indication.
- Dates outside the forecast window, including past dates, show nothing
  invented or historical.
- A weather failure never blocks calendar or kiosk content.
- Next to the weather, link to Open-Meteo and the CC BY 4.0 licence and say
  that the data is adapted.

## Tasks

Follow [AGENTS.md](../AGENTS.md) and the guides in
[.github/instructions](../.github/instructions).

### 1. Household location (backend)

Independent of `design-spike`.

- [ ] Add migration `018` with nullable location name, latitude and longitude
      on households. Check coordinate ranges and require all three together.
      `design-spike` already uses `017`; the runner accepts the gap, so either
      branch can merge first.
- [ ] Extend the models, zod schemas, repository reads and API responses.
- [ ] Add a location update separate from the name and time zone update, so
      concurrent edits don't overwrite each other. Use the existing
      owner/admin policy and stale-household guard.
- [ ] Seed a household location through the service.
- [ ] Test the upgrade of existing households, validation, owner/admin access,
      member denial, clearing, the stale-household case and the seed.

### 2. Household location (frontend)

Depends on task 1.

- [ ] Extend the household models and schemas, and handle cached household
      snapshots saved without the new fields. Test the upgrade and offline
      behavior.
- [ ] Add a geocoding service that validates responses with zod.
- [ ] Add the search, select and clear controls, and refresh the household
      resource after a change.

### 3. Weather settings and location source

- [ ] Add device-local storage for the source and unit.
- [ ] Add a geolocation service. Never persist device coordinates.
- [ ] Add source selection and fallback in a controller and view-model.
- [ ] Add the Weather settings group.
- [ ] Test source selection, fallback, permission denial and that denial does
      not prompt again.

### 4. Forecast data

Depends on task 3.

- [ ] Add a forecast service for the daily weather code, high and low, for up
      to 16 days in the calendar's display time zone. Validate with zod and
      handle missing values, invalid responses, network errors, timeouts and
      HTTP failures.
- [ ] Match forecasts to calendar dates by date, not array position.
- [ ] Share one forecast across the visible dates. Key it by location and time
      zone, and never show the previous location's forecast after a change.
- [ ] Cache in memory for 30 minutes and refresh while a weather view is open.
      If a refresh fails, keep a matching forecast for up to 6 hours, marked
      stale; after that show unavailable. Do not persist device-location
      forecasts.
- [ ] Respect aborts and rate limits, with no retry loops or duplicate
      requests.
- [ ] Keep coordinates and search terms out of logs.
- [ ] Test schemas, date and time zone matching, units, cache expiry, the stale
      limit and location changes.

### 5. Display

Depends on task 4.

- [ ] Load with `use()`, `Suspense` and a weather-only error boundary.
- [ ] Add weather to the Day headings, multi-day headings and kiosk, with
      attribution.
- [ ] Check phone, tablet, desktop and kiosk layouts in each theme.

### 6. Verification

Depends on tasks 2 and 5.

- [ ] Allow only the Open-Meteo forecast and geocoding origins in the CSP in
      `frontend/Caddyfile`. The current `default-src 'self'` blocks both.
- [ ] Add end-to-end tests with mocked geolocation and Open-Meteo: settings,
      household fallback, Day, multi-day and kiosk displays, unavailable states
      and accessible labels.
- [ ] Verify the CSP and HTTPS geolocation on a production build.
- [ ] Update `README.md` and `PROJECT.md`.
- [ ] Run the focused suites, then `npm run format` and `npm run check`.

## Notes

- Estimate: 6–10 developer days.
- Open-Meteo's [free tier](https://open-meteo.com/en/terms) is for
  non-commercial use and is limited to 600 calls a minute, 5,000 an hour and
  10,000 a day. Its [licence](https://open-meteo.com/en/licence) requires
  attribution.
- Open-Meteo receives each request's coordinates or search term and the
  device's IP address.
- Geolocation needs HTTPS or localhost. A kiosk or phone using the app over
  plain HTTP on the LAN gets the household location.
