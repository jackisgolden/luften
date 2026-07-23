// LUFTEN physics test harness. Run: node test.js
// Any agent (or human) touching luften.html runs this BEFORE committing.
const vm = require('vm');
const src = require('fs').readFileSync(__dirname + '/luften.html', 'utf8')
  .match(/<script>([\s\S]*?)<\/script>/)[1];
const ctx = { Math, Date, Promise, JSON, console };
vm.createContext(ctx); vm.runInContext(src, ctx); // no `document` -> boot() skipped

let n = 0;
const ok = (cond, msg) => { if (!cond) throw new Error('FAIL: ' + msg); n++; console.log('OK', msg); };
const near = (x, y, tol, msg) => ok(Math.abs(x - y) <= tol, msg + ' (' + (+x).toFixed(2) + ')');

// psychrometrics anchors (Magnus)
near(ctx.absHum(20, 50), 8.65, 0.15, 'AH(20C,50%) ~8.6 g/m3');
near(ctx.absHum(30, 80), 24.3, 0.5, 'AH(30C,80%) ~24 g/m3');
near(ctx.dewC(20, 50), 9.26, 0.15, 'dew(20C,50%) ~9.3C');
near(ctx.dewC(25, 100), 25, 0.05, 'dew at saturation = T');
near(ctx.rhFrom(20, ctx.absHum(20, 50)), 50, 0.5, 'rhFrom inverts absHum');

// ventilation plausibility (urban-sheltered)
const v = ctx.ventilation(21, 10, 8, ctx.FRONT_AZ, 'cross');
ok(v.ach > 8 && v.ach < 35, 'cross vent in Stosslueften range: ' + v.ach.toFixed(1) + ' ACH');
ok(ctx.ventilation(21, 20, 3, 90, 'single').ach < 3, 'single-sided is weak');

// orientation contract: porch faces NNE (FRONT_AZ=18), kitchen SSW
ok(ctx.FRONT_AZ === 18, 'FRONT_AZ=18 (porch -> the front street). If you changed this, you re-surveyed the building, right?');
let D = ctx.draftDir(20, 12, 71, 60, false);
ok(D.dir === 'N→S' && D.inlet.includes('porch'), 'NNE wind enters porch: N→S');
D = ctx.draftDir(200, 10, 71, 60, false);
ok(D.dir === 'S→N' && D.inlet.includes('kitchen'), 'SSW wind enters kitchen: S→N');
ok(ctx.draftDir(290, 9, 71, 60, false).dir === 'W→E', 'broadside WNW -> W→E');
ok(ctx.draftDir(200, 2, 72, 55, true).dir === 'vertical (stack)', 'calm+dT -> stack mode');
ok(ctx.draftDir(90, 1, 70, 69, false).conf === 'low', 'dead calm -> low confidence (tissue test)');

// solar: Richmond sanity + facade mapping
const sj = ctx.solar(new Date(Date.UTC(2026, 5, 21, 17, 0)));
ok(sj.el > 70 && sj.el < 80, 'Jun 21 solar noon elevation ~76: ' + sj.el.toFixed(1));
const sd = ctx.solar(new Date(Date.UTC(2026, 11, 21, 17, 0)));
ok(sd.el > 26 && sd.el < 32, 'Dec 21 solar noon elevation ~29: ' + sd.el.toFixed(1));
ok(ctx.facadeSun(sd, (ctx.FRONT_AZ + 180) % 360) > 0.5, 'winter noon blasts SSW kitchen wall');
ok(ctx.facadeSun(sd, ctx.FRONT_AZ) < 0.01, 'NNE porch shaded at winter noon');

// indoor model: filter + occupants + season
const T = [], TF = [], RH = [];
const t0 = Date.UTC(2026, 6, 20, 4);
for (let i = 0; i < 96; i++) { T.push(new Date(t0 + i * 36e5).toISOString()); TF.push(77); RH.push(80); }
const mod = ctx.indoorModel({ time: T, tF: TF, rh: RH }, 70, null);
const dev = mod[70].ah - ctx.absHum(25, 80);
ok(dev > 0.1 && dev < 2.5, 'occupant moisture load +' + dev.toFixed(1) + ' g/m3 over outdoor');
ok(mod[70].tinF === 75, 'muggy week -> cooling setpoint assumed');
const RH2 = RH.slice(); for (let i = 60; i < 96; i++) RH2[i] = 30;
const mod2 = ctx.indoorModel({ time: T, tF: TF, rh: RH2 }, 70, null);
ok(mod2[70].ah > ctx.absHum(25, 30) + 1, 'indoor AH lags a dry front (low-pass)');

// sensor fusion
const now = Date.now();
const j = { wh25: [{ intemp: '73.4', inhumi: '45%' }], common_list: [
  { id: '0x02', val: '88.5 F' }, { id: '0x07', val: '71%' }, { id: '0x0B', val: '6.7 mph' }, { id: '0x0A', val: '203' }] };
const o = ctx.parseEcowitt(j);
ok(o.inT === 73.4 && o.outT === 88.5 && o.windDeg === 203, 'Ecowitt livedata parse');
let ind = { tinF: 71, ah: 9, rh: 50, co2: 900 }, cur = { tF: 80, rh: 60, windMph: 5, windDeg: 100 };
let fsrc = ctx.mergeNow(ind, cur, { aT: 73, aRH: 58, co2: 1250, aranetTs: now, outT: 88.5, ecoTs: now }, now);
ok(fsrc.co2 === 'Aranet4' && fsrc.outT === 'porch' && ind.co2 === 1250, 'sensors override model');
near(ind.ah, ctx.absHum(ctx.f2c(73), 58), 0.01, 'AH recomputed from sensor T/RH');
ind = { tinF: 71, ah: 9, rh: 50, co2: 900 }; cur = { tF: 80, rh: 60, windMph: 5, windDeg: 100 };
fsrc = ctx.mergeNow(ind, cur, { aT: 73, co2: 1250, aranetTs: now - 11 * 60e3 }, now);
ok(fsrc.inT === 'model' && ind.co2 === 900, 'stale sensors (>10 min) fall back to model');

// scoring behavior
const I = { tinF: 71, ah: 9.5, rh: 52, co2: 900 };
const dry = ctx.scoreHour({ tF: 66, rh: 35, windMph: 8, windDeg: 20, precip: 0, pop: 0, aqi: 30 }, I);
const wet = ctx.scoreHour({ tF: 88, rh: 85, windMph: 8, windDeg: 200, precip: 0, pop: 0, aqi: 30 }, I);
const rain = ctx.scoreHour({ tF: 66, rh: 35, windMph: 8, windDeg: 20, precip: 2, pop: 90, aqi: 30 }, I);
ok(dry.s >= 70, 'dry mild day scores OPEN: ' + dry.s.toFixed(0));
ok(wet.s < 45, 'muggy day scores CLOSED: ' + wet.s.toFixed(0));
ok(rain.s < dry.s - 20, 'rain penalty applies');
const stale = ctx.scoreHour({ tF: 30, rh: 70, windMph: 6, windDeg: 20, precip: 0, pop: 0, aqi: 30 }, { tinF: 70, ah: 8, rh: 45, co2: 1500 });
ok(stale.dur <= 8, 'freezing Stosslueften capped at 8 min');

// neighborhood stations + hyper-local AQI (v3)
const pj = { observations: [{ stationID: 'KVARICHM435', humidity: 62, winddir: 200,
  epoch: Math.floor(now / 1000), imperial: { temp: 84.2, windSpeed: 5.1, precipRate: 0 } }] };
const po = ctx.parsePws(pj);
ok(po.tF === 84.2 && po.rh === 62 && po.windDeg === 200, 'WU PWS observation parse');
ok(ctx.parsePws({}) === null, 'malformed PWS payload -> null, not crash');
const bl = ctx.blendStations([
  { tF: 80, rh: 60, windMph: 4, windDeg: 350, ts: now },
  { tF: 82, rh: 64, windMph: 6, windDeg: 10, ts: now },
  { tF: 99, rh: 50, windMph: 5, windDeg: 0, ts: now - 30 * 60e3 }], now);
ok(bl.n === 2 && bl.tF === 81, 'stale station dropped; median blend of the fresh pair');
ok(bl.windDeg < 1 || bl.windDeg > 359, 'wind dir circular mean: 350 + 10 -> ~0, not 180');
ok(ctx.blendStations([{ tF: 80, ts: now - 60 * 60e3 }], now) === null, 'all-stale -> null (fall back to forecast)');
ok(ctx.pm25ToAqi(9.0) === 50 && ctx.pm25ToAqi(35.4) === 100 && ctx.pm25ToAqi(55.4) === 150, 'EPA PM2.5 -> AQI breakpoint anchors');
ok(ctx.pm25ToAqi(-1) === null && ctx.pm25ToAqi(null) === null, 'AQI rejects garbage input');
ind = { tinF: 71, ah: 9, rh: 50, co2: 900 }; cur = { tF: 80, rh: 60, windMph: 5, windDeg: 100, precip: 0 };
fsrc = ctx.mergeNow(ind, cur, { pws: { tF: 75, rh: 55, windMph: 9, windDeg: 210, precipRate: 0.5, n: 3 }, pwsTs: now }, now);
ok(fsrc.outT === 'stations(3)' && cur.tF === 75 && cur.precip === 0.5, 'PWS blend stamps out forecast (incl. rain seen at stations)');
fsrc = ctx.mergeNow(ind, cur, { pws: { tF: 75, rh: 55, windMph: 9, windDeg: 210, n: 3 }, pwsTs: now, outT: 88.5, ecoTs: now }, now);
ok(fsrc.outT === 'porch', 'provenance priority: porch sensor beats neighborhood blend');
ok(ctx.wmoText(0) === 'clear' && ctx.wmoText(95) === 'thunderstorms' && ctx.wmoText(61) === 'rain', 'WMO codes render readable');

console.log('\nALL ' + n + ' CHECKS PASS');
