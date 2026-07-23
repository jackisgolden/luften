# LUFTEN

Physics-based window-opening advisor for the building (
Richmond VA). A jgserv service - tailnet-only, it knows my address.

Tells you WHEN to open the windows (absolute-humidity delta via Magnus,
thermal alignment with the thermostat, modeled CO2 freshness, condensation
guard, rain/AQI/wind penalties), for HOW LONG (Stosslueften duration from
stack + wind ventilation physics, urban-sheltered), and WHICH WAY the draft
runs (porch faces NNE toward the front street, kitchen SSW; N-S / S-N / W-E / stack
mode). 48 h forecast timeline, browser notifications, humidity-corrected
thermostat setpoints.

Zero-input by default: indoor state is modeled from 48 h of outdoor history
(0.25 ACH infiltration low-pass + occupancy schedule). Live sensors override
the model when present: Aranet4 (Web Bluetooth, CO2/T/RH) and an Ecowitt
gateway (local LAN JSON; indoor T/RH + porch T/RH + optional wind).

Run: open luften.html, or `docker compose up -d` -> :8420, or
`python -m http.server`. Constants (location, facade bearing, thermostat,
window areas, quiet hours) at the top of the script. Everything approximate;
data: Open-Meteo. Single file, no build, no cloud.
