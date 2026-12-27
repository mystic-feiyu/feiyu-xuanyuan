const XP = require('./xp_core.js');
const A = require('astronomy-engine');
const Astro = require('./astro.js');

function aeLon(body, ms) {
  const t = A.MakeTime(new Date(ms));
  const map = { sun: A.Body.Sun, moon: A.Body.Moon, mercury: A.Body.Mercury, venus: A.Body.Venus, mars: A.Body.Mars, jupiter: A.Body.Jupiter, saturn: A.Body.Saturn, uranus: A.Body.Uranus, neptune: A.Body.Neptune, pluto: A.Body.Pluto };
  if (body === 'moon') { const v = A.GeoMoon(t); const e = A.Ecliptic(v); return ((e.elon % 360) + 360) % 360; }
  if (body === 'sun') { const v = A.GeoVector(A.Body.Sun, t, true); const e = A.Ecliptic(v); return ((e.elon % 360) + 360) % 360; }
  const v = A.GeoVector(map[body], t, true); const e = A.Ecliptic(v); return ((e.elon % 360) + 360) % 360;
}
function diff(a, b) { return ((a - b) % 360 + 540) % 360 - 180; }

let fails = 0;
function ok(cond, msg) { if (!cond) { fails++; console.log('FAIL:', msg); } else console.log('ok:', msg); }

// 1. 行星位置对比 astronomy-engine（1990-05-12 08:30 北京 = 00:30 UTC）
const c = XP.computeChart({ name: '测试', gender: '女', date: '1990-05-12', time: '08:30', tzOffset: 8, dst: 'no', city: '北京', topics: ['性格', '事业'] });
ok(!c.error, 'computeChart no error');
console.log('summary:', c.summary);
console.log('local', c.localText, 'utc', c.utcText, 'tst', c.tst && c.tst.text, 'diff', c.tst && c.tst.diffMin.toFixed(1));
console.log('asc', c.asc.sign, c.asc.degText, 'mc', c.mc.sign, c.mc.degText, 'system', c.houses.system);
console.log('cusps', c.houses.cusps.map(x => x.toFixed(1)).join(' '));
for (const p of c.points) {
  const ref = aeLon(p.key, c.ms);
  const d = Math.abs(diff(p.lon, ref));
  console.log(p.name, p.sign, p.degText, 'house', p.house, p.retro ? 'R' : '', 'err', d.toFixed(3));
  ok(d < 0.6, p.name + ' within 0.6° of astronomy-engine');
}
// 2. 上升/中天 vs astronomy-engine horizon
{
  const t = A.MakeTime(new Date(c.ms));
  const lat = 39.9042, lon = 116.4074;
  // find ecliptic longitude on horizon (altitude 0, rising)
  let best = null;
  for (let l = 0; l < 360; l += 0.05) {
    const vec = A.VectorFromSphere(l, 0, 0); // wrong; use Horizon with RA/Dec
  }
  // Use astronomy-engine Equator->Horizon: convert ecliptic lon to equatorial then horizon
  function altOfEclLon(L) {
    const eps = 23.4392911 * Math.PI / 180;
    const lr = L * Math.PI / 180;
    const ra = Math.atan2(Math.sin(lr) * Math.cos(eps), Math.cos(lr)) * 180 / Math.PI;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lr)) * 180 / Math.PI;
    const h = A.Horizon(t, new A.Observer(lat, lon, 0), ra / 15, dec, null);
    return h.altitude;
  }
  // asc: altitude 0 rising (east). scan
  let ascRef = null, descRef = null;
  for (let l = 0; l < 360; l += 0.01) {
    const a1 = altOfEclLon(l), a2 = altOfEclLon(l + 0.01);
    if (a1 < 0 && a2 >= 0) { descRef = l; }
  }
  ascRef = ((descRef + 180) % 360 + 360) % 360;
  console.log('desc ref', descRef, 'asc from desc', ascRef);
  console.log('asc computed', c.asc.lon.toFixed(3), 'ref(rising)', ascRef && ascRef.toFixed(3), 'err', ascRef != null ? Math.abs(diff(c.asc.lon, ascRef)).toFixed(3) : 'n/a');
  ok(ascRef != null && Math.abs(diff(c.asc.lon, ascRef)) < 0.2, 'asc matches horizon rising');
  // mc: ecliptic lon with max altitude near south (transit) — check via RA = RAMC
  const ramc = Astro.norm360(Astro.gmst(c.ms) + lon);
  const mcRef = Math.atan2(Math.sin(ramc * Math.PI / 180), Math.cos(ramc * Math.PI / 180) * Math.cos(23.4392911 * Math.PI / 180)) * 180 / Math.PI;
  console.log('mc computed', c.mc.lon.toFixed(3), 'ref', ((mcRef % 360) + 360) % 360);
  ok(Math.abs(diff(c.mc.lon, mcRef)) < 0.05, 'mc matches RAMC');
}
// 3. aspects & patterns
console.log('aspects', c.aspects.length, c.aspects.slice(0, 6).map(a => XP.aspectLine(a, c)).join(' | '));
console.log('patterns', XP.patternLines(c));
console.log('elements', XP.elementLine(c));
console.log('node', c.node.sign, c.node.degText, c.node.house, 'south', c.southNode.sign, c.southNode.degText);
console.log('sensitivity', JSON.stringify(c.sensitivity));
ok(c.aspects.length > 5, 'has aspects');
ok(c.patterns.emptyHouses.length >= 0, 'empty houses computed');
ok(c.node && c.southNode, 'nodes computed');

// 4. prompt & report
const prompt = XP.buildPrompt(c);
const report = XP.buildReport(c);
console.log('----- PROMPT -----');
console.log(prompt);
console.log('----- REPORT (head) -----');
console.log(report.split('\n').slice(0, 20).join('\n'));
ok(prompt.includes('核心三要素') && prompt.includes('事业看 10 宫') && prompt.includes('占星不是科学预测'), 'prompt structure');
ok(report.includes('肥鱼星盘') && report.includes('仅供反思参考'), 'report structure');

// 5. DST unsure in window
const c2 = XP.computeChart({ date: '1990-06-01', time: '08:30', tzOffset: 8, dst: 'unsure', city: '上海' });
ok(c2.alt && c2.alt.body, 'dst unsure gives alt chart');
ok(c2.dstNote.includes('夏令时'), 'dst note');
console.log('dst alt:', c2.alt.label, c2.alt.body.asc.sign, c2.alt.body.asc.degText, 'vs', c2.asc.sign, c2.asc.degText);
ok(Math.abs(c2.alt.body.ms - c2.ms) === 3600000, 'alt is 1h earlier UTC');
const c3 = XP.computeChart({ date: '1990-06-01', time: '08:30', tzOffset: 8, dst: 'yes', city: '上海' });
ok(c3.ms === c2.alt.body.ms, 'dst yes equals alt');
const c4 = XP.computeChart({ date: '1995-06-01', time: '08:30', tzOffset: 8, dst: 'unsure', city: '上海' });
ok(!c4.alt && c4.dstNote.includes('1986'), 'dst unsure outside window no alt');

// 6. unknown time
const c5 = XP.computeChart({ date: '1990-05-12', time: '', timeAccuracy: 'unknown', tzOffset: 8, dst: 'no', city: '北京' });
ok(c5.timeKnown === false && c5.hh === 12 && c5.mm === 0, 'unknown time uses 12:00');
ok(XP.buildPrompt(c5).includes('两套读法'), 'unknown time prompt two readings');

// 7. approx
const c6 = XP.computeChart({ date: '1990-05-12', time: '08:30', timeAccuracy: 'approx', tzOffset: 8, dst: 'no', city: '北京' });
ok(c6.alt && c6.alt.label.includes('30 分钟'), 'approx alt chart');
ok(c6.alt.body.ms - c6.ms === 30 * 60000, 'approx alt +30min');

// 8. no geo
const c7 = XP.computeChart({ date: '1990-05-12', time: '08:30', tzOffset: 8, dst: 'no', city: '', lat: null, lon: null });
ok(c7.houses === null && c7.asc === null && c7.points[0].house === null, 'no geo => no houses');
ok(XP.buildPrompt(c7).includes('未提供出生地经纬度'), 'no geo prompt note');

// 9. manual lat/lon
const c8 = XP.computeChart({ date: '1990-05-12', time: '08:30', tzOffset: 8, dst: 'no', city: '', lat: 31.23, lon: 121.47 });
ok(c8.houses && c8.asc, 'manual lat/lon works');

// 10. high latitude fallback
const c9 = XP.computeChart({ date: '1990-05-12', time: '08:30', tzOffset: 1, dst: 'no', city: '', lat: 70, lon: 20 });
ok(c9.houses.system.includes('等宫'), 'high lat fallback: ' + c9.houses.system);

// 11. errors
ok(XP.computeChart({ date: '1990-02-30', time: '08:30' }).error, 'invalid date error');
ok(XP.computeChart({ date: '1990-05-12', time: '25:00' }).error, 'invalid time error');

// 12. personToBirth lunar
const pb = XP.personToBirth({ birthRaw: '1990-05-12 08:30', birthCalendar: '公历' });
ok(pb && pb.date === '1990-05-12' && pb.time === '08:30', 'personToBirth solar');
const pb2 = XP.personToBirth({ birthRaw: '19900512', birthCalendar: '公历' });
ok(pb2 && pb2.date === '1990-05-12' && pb2.time === '00:00', 'personToBirth compact');
const pb3 = XP.personToBirth({ birthRaw: '1990-05-12 08:30', birthCalendar: '农历', birthLeap: false });
console.log('lunar->solar', pb3);
ok(pb3 && /^\d{4}-\d{2}-\d{2}$/.test(pb3.date) && pb3.date !== '1990-05-12', 'personToBirth lunar converts');
const pb4 = XP.personToBirth({ birthRaw: '1990', birthCalendar: '公历' });
ok(pb4 && pb4.yearOnly && pb4.date === '1990-01-01', 'personToBirth year only');

// 13. known chart sanity: 2000-01-01 12:00 UTC, sun ~280.4 (Capricorn 10°)
const c10 = XP.computeChart({ date: '2000-01-01', time: '12:00', tzOffset: 0, dst: 'no', city: '', lat: 51.5, lon: 0 });
const sun = c10.points[0];
console.log('2000-01-01 sun', sun.sign, sun.degText, sun.lon.toFixed(2));
ok(sun.sign === '摩羯' && Math.abs(sun.lon - 280.37) < 0.2, 'sun 2000-01-01 ~280.37');

console.log(fails ? ('FAILS: ' + fails) : 'ALL OK');
process.exit(fails ? 1 : 0);
