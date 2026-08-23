# LUFTEN

Physics-based window-opening advisor. Tells you WHEN to open the windows
(absolute-humidity delta via Magnus, thermal alignment with the thermostat,
modeled CO2 freshness, condensation guard, rain/AQI/wind penalties), for HOW
LONG (Stosslueften duration from stack + wind ventilation physics,
urban-sheltered), and WHICH WAY the draft runs (front facade NNE, back SSW by
default; N-S / S-N / W-E / stack mode). 48 h forecast timeline, browser
notifications, humidity-corrected thermostat setpoints.

Zero-input by default: indoor state is modeled from 48 h of outdoor history
(0.25 ACH infiltration low-pass + occupancy schedule). Real data climbs a
provenance ladder when available: a local Ecowitt station > neighborhood PWS
blend (4 Weather Underground stations, median T/RH/wind, circular-mean
direction) > Open-Meteo forecast grid. Indoors: Aranet4 (Web Bluetooth,
CO2/T/RH) > Ecowitt > model. AQI: PurpleAir nodes (nearest 3, PM2.5 -> EPA
AQI) > regional. Plus a 5-day forecast card with sunrise/sunset.
WU + PurpleAir API keys go in the UI, stored in localStorage only.

## Configure

Constants at the top of the script in `luften.html`:

    LAT / LON        your coordinates (defaults to Richmond VA city centre)
    FRONT_AZ         front facade azimuth in degrees (18 = NNE)
    HEAT_SET / COOL_SET, VOL_M3, A_FRONT / A_BACK / A_SIDE
    SHELTER, N_INF, QUIET, OCCUPANTS
    PWS[]            Weather Underground station IDs to blend

Everything is approximate and says so in the UI. Set `LAT`/`LON` and
`FRONT_AZ` to your own building before trusting the draft direction.

Run: open `luften.html`, or `docker compose up -d` -> :8420, or
`python -m http.server`. Single file, no build, no cloud accounts.
Data: Open-Meteo + WU PWS + PurpleAir.

## Verify

    node test.js
