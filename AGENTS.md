# AGENTS.md — luften

Single-file physics webapp. The whole app is `luften.html`; there is no build
step, no framework, no dependency. Keep it that way — that constraint IS the
architecture (portable, auditable, runs from file://).

## Contract
- All physics lives in top-level `function` declarations (absHum, dewC,
  ventilation, draftDir, solar, indoorModel, parseEcowitt, mergeNow,
  scoreHour). They must stay top-level plain functions: `test.js` loads the
  <script> into a bare VM (no `document`) and calls them directly.
- `boot()` is the only DOM code and must stay behind
  `if (typeof document !== "undefined")`.
- Editable constants at the top of the script (LAT/LON, FRONT_AZ, thermostat,
  window areas, SHELTER, QUIET). FRONT_AZ=18: the porch faces NNE toward
  the front street, kitchen faces SSW. Do not "fix" this to match a hunch — it was
  wrong once already and the correction came from the human who lives there.
- Everything is approximate and says so in the UI. Sensors (Aranet4 via Web
  Bluetooth, Ecowitt via LAN JSON) override the model; stale (>10 min)
  sensor data falls back to model. Never let a dead sensor freeze the app.

## Verify — mandatory before any commit
    node test.js
28 physics checks: Magnus anchors, ventilation plausibility, draft-direction
orientation contract, NOAA solar sanity, indoor-model filter behavior, sensor
fusion, scoring behavior. If you change physics intentionally, change the
test in the same commit and say why in the message.

## Deploy
jgserv pilot service: `docker compose up -d` -> :8420, tailnet-only
(it contains a home address). See jackisgolden/jgserv.
