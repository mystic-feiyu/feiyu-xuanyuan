// 精简天文历算：太阳/月亮/水星/金星/火星/木星/土星 黄经、月相、逆行、上升星座、月亮空亡
// 算法参考 Meeus《Astronomical Algorithms》第 12/25/32/47 章，精度约 0.01°~0.05°（足够判星座/相位/空亡）
(function (root) {
  'use strict';

  var DEG = Math.PI / 180;
  var RAD = 180 / Math.PI;

  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function norm180(x) { x = x % 360; if (x > 180) x -= 360; if (x < -180) x += 360; return x; }
  function sinD(x) { return Math.sin(x * DEG); }
  function cosD(x) { return Math.cos(x * DEG); }
  function tanD(x) { return Math.tan(x * DEG); }
  function atan2D(y, x) { return Math.atan2(y, x) * RAD; }

  function julianDay(ms) { return ms / 86400000 + 2440587.5; }
  function centuries(ms) { return (julianDay(ms) - 2451545.0) / 36525; }

  // ---------- 太阳视黄经（Meeus ch.25） ----------
  function sunLongitude(ms) {
    var T = centuries(ms);
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    var M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sinD(M)
      + (0.019993 - 0.000101 * T) * sinD(2 * M)
      + 0.000289 * sinD(3 * M);
    var trueLon = L0 + C;
    var omega = 125.04 - 1934.136 * T;
    return norm360(trueLon - 0.00569 - 0.00478 * sinD(omega));
  }

  // ---------- 月亮黄经（Meeus ch.47，60 项周期项） ----------
  var MOON_LR = [
    [0, 0, 1, 0, 6288774, -20905355],
    [2, 0, -1, 0, 1274027, -3699111],
    [2, 0, 0, 0, 658314, -2955968],
    [0, 0, 2, 0, 213618, -569925],
    [0, 1, 0, 0, -185116, 48888],
    [0, 0, 0, 2, -114332, -3149],
    [2, 0, -2, 0, 58793, 246158],
    [2, -1, -1, 0, 57066, -152138],
    [2, 0, 1, 0, 53322, -170733],
    [2, -1, 0, 0, 45758, -204586],
    [0, 1, -1, 0, -40923, -129620],
    [1, 0, 0, 0, -34720, 108743],
    [0, 1, 1, 0, -30383, 104755],
    [2, 0, 0, -2, 15327, 10321],
    [0, 0, 1, 2, -12528, 0],
    [0, 0, 1, -2, 10980, 79661],
    [4, 0, -1, 0, 10675, -34782],
    [0, 0, 3, 0, 10034, -23210],
    [4, 0, -2, 0, 8548, -21636],
    [2, 1, -1, 0, -7888, 24208],
    [2, 1, 0, 0, -6766, 30824],
    [1, 0, -1, 0, -5163, -8379],
    [1, 1, 0, 0, 4987, -16675],
    [2, -1, 1, 0, 4036, -12831],
    [2, 0, 2, 0, 3994, -10445],
    [4, 0, 0, 0, 3861, -11650],
    [2, 0, -3, 0, 3665, 14403],
    [0, 1, -2, 0, -2689, -7003],
    [2, 0, -1, 2, -2602, 0],
    [2, -1, -2, 0, 2390, 10056],
    [1, 0, 1, 0, -2348, 6322],
    [2, -2, 0, 0, 2236, -9884],
    [0, 1, 2, 0, -2120, 5751],
    [0, 2, 0, 0, -2069, 0],
    [2, -2, -1, 0, 2048, -4950],
    [2, 0, 1, -2, -1773, 4130],
    [2, 0, 0, 2, -1595, 0],
    [4, -1, -1, 0, 1215, -3958],
    [0, 0, 2, 2, -1110, 0],
    [3, 0, -1, 0, -892, 3258],
    [2, 1, 1, 0, -810, 2616],
    [4, -1, -2, 0, 759, -1897],
    [0, 2, -1, 0, -713, -2117],
    [2, 2, -1, 0, -700, 2354],
    [2, 1, -2, 0, 691, 0],
    [2, -1, 0, -2, 596, 0],
    [4, 0, 1, 0, 549, -1423],
    [0, 0, 4, 0, 537, -1117],
    [4, -1, 0, 0, 520, -1571],
    [1, 0, -2, 0, -487, -1739],
    [2, 1, 0, -2, -399, 0],
    [0, 0, 2, -2, -381, -4421],
    [1, 1, 1, 0, 351, 0],
    [3, 0, -2, 0, -340, 0],
    [4, 0, -3, 0, 330, 0],
    [2, -1, 2, 0, 327, 0],
    [0, 2, 1, 0, -323, 1165],
    [1, 1, -1, 0, 299, 0],
    [2, 0, 3, 0, 294, 0],
    [2, 0, -1, -2, 0, 8752]
  ];

  function moonLongitude(ms) {
    var T = centuries(ms);
    var Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T + T * T * T / 538841 - T * T * T * T / 65194000;
    var D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + T * T * T / 545868 - T * T * T * T / 113065000;
    var M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + T * T * T / 24490000;
    var Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + T * T * T / 69699 - T * T * T * T / 14712000;
    var F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T * T - T * T * T / 3526000 + T * T * T * T / 863310000;
    var A1 = 119.75 + 131.849 * T;
    var A2 = 53.09 + 479264.290 * T;
    var E = 1 - 0.002516 * T - 0.0000074 * T * T;
    var sumL = 0;
    for (var i = 0; i < MOON_LR.length; i++) {
      var t = MOON_LR[i];
      var arg = t[0] * D + t[1] * M + t[2] * Mp + t[3] * F;
      var e = t[1] === 0 ? 1 : (Math.abs(t[1]) === 1 ? E : E * E);
      sumL += t[4] * e * sinD(arg);
    }
    sumL += 3958 * sinD(A1) + 1962 * sinD(Lp - F) + 318 * sinD(A2);
    return norm360(Lp + sumL / 1000000);
  }

  // ---------- 行星地心黄经（Meeus ch.32 低精度轨道根数） ----------
  // [a, a', e, e', i, i', L, L', w, w', N, N']（每世纪变化率）
  var PLANETS = {
    mercury: [0.387098310, 0, 0.20563175, 0.000020406, 7.004986, -0.0059516, 252.250906, 149472.6746358, 77.456119, 0.1588643, 48.330893, -0.1254227],
    venus: [0.723329820, 0, 0.00677192, -0.000047765, 3.394662, -0.0008568, 181.979801, 58517.8156760, 131.563703, 0.0048746, 76.679920, -0.2776942],
    earth: [1.000001018, 0, 0.01670863, -0.000042037, 0, 0, 100.466457, 35999.3728565, 102.937348, 0.3225557, 0, 0],
    mars: [1.523679342, 0, 0.09340065, 0.000090484, 1.849726, -0.0081313, 355.433000, 19140.2993039, 336.060234, 0.4439018, 49.558093, -0.2949846],
    jupiter: [5.202603191, 0.000000191, 0.04849793, 0.000163225, 1.303413, -0.0019872, 34.351519, 3034.9056606, 14.331207, 0.2155209, 100.464441, 0.2049554],
    saturn: [9.554909192, -0.000002139, 0.05554814, -0.000346641, 2.488878, 0.0019360, 50.077444, 1222.1138488, 93.056787, 0.5665496, 113.665503, -0.2566722],
    uranus: [19.18916464, -0.00196176, 0.04725744, -0.00004397, 0.77263783, -0.00242939, 313.23810451, 428.48202785, 170.95427630, 0.40805281, 74.01692503, 0.04240589],
    neptune: [30.06992276, 0.00026291, 0.00859048, 0.00005105, 1.77004347, 0.00035372, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664],
    pluto: [39.48211675, -0.00031596, 0.24882730, 0.00005170, 17.14001206, 0.00004818, 238.92903833, 145.20780515, 224.06891629, -0.04062942, 110.30393684, -0.01183482]
  };

  function heliocentric(name, T) {
    var p = PLANETS[name];
    var a = p[0] + p[1] * T;
    var e = p[2] + p[3] * T;
    var inc = p[4] + p[5] * T;
    var L = p[6] + p[7] * T;
    var wbar = p[8] + p[9] * T;
    var N = p[10] + p[11] * T;
    var w = wbar - N;
    var M = norm180(L - wbar);
    var E = M + e * RAD * sinD(M);
    for (var k = 0; k < 8; k++) {
      var dE = (E - e * RAD * sinD(E) - M) / (1 - e * cosD(E));
      E -= dE;
      if (Math.abs(dE) < 1e-7) break;
    }
    var xv = a * (cosD(E) - e);
    var yv = a * Math.sqrt(1 - e * e) * sinD(E);
    var v = atan2D(yv, xv);
    var r = Math.sqrt(xv * xv + yv * yv);
    var u = v + w;
    var xh = r * (cosD(N) * cosD(u) - sinD(N) * sinD(u) * cosD(inc));
    var yh = r * (sinD(N) * cosD(u) + cosD(N) * sinD(u) * cosD(inc));
    var zh = r * sinD(u) * sinD(inc);
    return { x: xh, y: yh, z: zh, r: r };
  }

  function planetLongitude(name, ms) {
    var T = centuries(ms);
    var e = heliocentric('earth', T);
    var p = heliocentric(name, T);
    var xg = p.x - e.x, yg = p.y - e.y, zg = p.z - e.z;
    // 表 32.A 的根数参考 J2000 春分点，换算到当日春分点需加岁差
    return norm360(atan2D(yg, xg) + 1.396971 * T);
  }

  function bodyLongitude(name, ms) {
    if (name === 'sun') return sunLongitude(ms);
    if (name === 'moon') return moonLongitude(ms);
    return planetLongitude(name, ms);
  }

  // 行星是否逆行（以 ±0.5 天黄经变化判断）
  function isRetrograde(name, ms) {
    var a = bodyLongitude(name, ms - 43200000);
    var b = bodyLongitude(name, ms + 43200000);
    return norm180(b - a) < 0;
  }

  // 行星在 [startMs, endMs] 内的逆行区间（前后各多扫 35 天）
  function retrogradeWindows(name, startMs, endMs) {
    var from = startMs - 35 * 86400000;
    var to = endMs + 35 * 86400000;
    var step = 86400000;
    var wins = [];
    var prevT = from;
    var prev = isRetrograde(name, from);
    var curStart = prev ? from : null;
    for (var t = from + step; t <= to; t += step) {
      var cur = isRetrograde(name, t);
      if (cur && !prev) {
        // 二分找精确起点
        var lo = prevT, hi = t;
        for (var i = 0; i < 20; i++) { var mid = (lo + hi) / 2; if (isRetrograde(name, mid)) hi = mid; else lo = mid; }
        curStart = hi;
      } else if (!cur && prev) {
        var lo2 = prevT, hi2 = t;
        for (var j = 0; j < 20; j++) { var mid2 = (lo2 + hi2) / 2; if (isRetrograde(name, mid2)) lo2 = mid2; else hi2 = mid2; }
        wins.push({ start: curStart, end: hi2 });
        curStart = null;
      }
      prev = cur;
      prevT = t;
    }
    if (prev && curStart != null) wins.push({ start: curStart, end: to });
    return wins;
  }

  // ---------- 月相 ----------
  var PHASE_NAMES = ['新月', '蛾眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'];

  function moonPhase(ms) {
    var elong = norm360(moonLongitude(ms) - sunLongitude(ms));
    var idx = Math.round(elong / 45) % 8;
    var illum = (1 - cosD(elong)) / 2;
    return { elong: elong, index: idx, name: PHASE_NAMES[idx], illum: illum, waxing: elong < 180 };
  }

  // 月相精确时刻（新月/上弦/满月/下弦）在 [startMs, endMs] 内
  function phaseEvents(startMs, endMs) {
    var events = [];
    var targets = [0, 90, 180, 270];
    var names = ['新月', '上弦月', '满月', '下弦月'];
    var step = 3 * 3600000;
    var from = startMs - 2 * 86400000;
    var to = endMs + 2 * 86400000;
    var prevT = from;
    var prevE = norm360(moonLongitude(from) - sunLongitude(from));
    for (var t = from + step; t <= to; t += step) {
      var curE = norm360(moonLongitude(t) - sunLongitude(t));
      for (var k = 0; k < 4; k++) {
        var target = targets[k];
        var dPrev = norm180(prevE - target);
        var dCur = norm180(curE - target);
        // 跨越目标（考虑 0/360 环绕）
        var crossed = (dPrev < 0 && dCur >= 0 && (dCur - dPrev) < 90) || (dPrev > 0 && dCur <= 0 && (dPrev - dCur) < 90);
        if (crossed) {
          var lo = prevT, hi = t;
          for (var i = 0; i < 24; i++) {
            var mid = (lo + hi) / 2;
            var dm = norm180(norm360(moonLongitude(mid) - sunLongitude(mid)) - target);
            var dl = norm180(norm360(moonLongitude(lo) - sunLongitude(lo)) - target);
            if ((dl < 0 && dm >= 0) || (dl > 0 && dm <= 0)) hi = mid; else lo = mid;
          }
          var evT = hi;
          if (evT >= startMs && evT <= endMs) events.push({ ms: evT, name: names[k], target: target });
        }
      }
      prevE = curE;
      prevT = t;
    }
    events.sort(function (a, b) { return a.ms - b.ms; });
    return events;
  }

  // ---------- 星座 ----------
  var SIGNS = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
  var SIGN_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  function signIndex(lon) { return Math.floor(norm360(lon) / 30) % 12; }
  function signName(lon) { return SIGNS[signIndex(lon)]; }
  function signDegree(lon) { return norm360(lon) % 30; }

  // ---------- 上升星座 ----------
  function gmst(ms) {
    var T = centuries(ms);
    var jd = julianDay(ms);
    var g = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - T * T * T / 38710000;
    return norm360(g);
  }
  function obliquity(ms) {
    var T = centuries(ms);
    return 23.439291 - 0.0130042 * T - 1.64e-7 * T * T;
  }
  function ascendant(ms, lat, lon) {
    var ramc = norm360(gmst(ms) + lon);
    var eps = obliquity(ms);
    var y = -cosD(ramc);
    var x = sinD(ramc) * cosD(eps) + tanD(lat) * sinD(eps);
    var asc = norm360(atan2D(y, x) + 180);
    return asc;
  }
  function midheaven(ms, lon) {
    var ramc = norm360(gmst(ms) + lon);
    var eps = obliquity(ms);
    return norm360(atan2D(sinD(ramc), cosD(ramc) * cosD(eps)));
  }

  // ---------- 北交点（平交点） ----------
  function meanNode(ms) {
    var T = centuries(ms);
    return norm360(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + T * T * T / 467441 - T * T * T * T / 60616000);
  }

  // ---------- 均时差（分钟，真太阳时 - 平太阳时） ----------
  function equationOfTime(ms) {
    var T = centuries(ms);
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    var lam = sunLongitude(ms);
    var eps = obliquity(ms);
    var alpha = norm360(atan2D(cosD(eps) * sinD(lam), cosD(lam)));
    var omega = 125.04 - 1934.136 * T;
    var dpsi = -0.00478 * sinD(omega);
    var e = L0 - 0.0057183 - alpha + dpsi * cosD(eps);
    e = norm180(e);
    return e * 4;
  }

  // ---------- 宫位（普拉西度制 Placidus；高纬度退回等宫制） ----------
  function raToLon(ra, eps) {
    return norm360(atan2D(sinD(ra), cosD(ra) * cosD(eps)));
  }

  function placidusCusp(ramc, eps, lat, kind) {
    // kind: 11, 12, 2, 3
    var ra, i, lam, dec, ad, f;
    if (kind === 11) {
      ra = ramc + 30;
      for (i = 0; i < 30; i++) {
        lam = raToLon(ra, eps);
        dec = Math.asin(sinD(eps) * sinD(lam)) * RAD;
        ad = Math.asin(Math.max(-1, Math.min(1, tanD(dec) * tanD(lat)))) * RAD;
        f = ramc + (90 + ad) / 3;
        if (Math.abs(f - ra) < 1e-7) break;
        ra = f;
      }
      return raToLon(ra, eps);
    }
    if (kind === 12) {
      ra = ramc + 60;
      for (i = 0; i < 30; i++) {
        lam = raToLon(ra, eps);
        dec = Math.asin(sinD(eps) * sinD(lam)) * RAD;
        ad = Math.asin(Math.max(-1, Math.min(1, tanD(dec) * tanD(lat)))) * RAD;
        f = ramc + 2 * (90 + ad) / 3;
        if (Math.abs(f - ra) < 1e-7) break;
        ra = f;
      }
      return raToLon(ra, eps);
    }
    if (kind === 2) {
      ra = ramc + 120;
      for (i = 0; i < 30; i++) {
        lam = raToLon(ra, eps);
        dec = Math.asin(sinD(eps) * sinD(lam)) * RAD;
        ad = Math.asin(Math.max(-1, Math.min(1, tanD(dec) * tanD(lat)))) * RAD;
        f = ramc + 180 - 2 * (90 - ad) / 3;
        if (Math.abs(f - ra) < 1e-7) break;
        ra = f;
      }
      return raToLon(ra, eps);
    }
    ra = ramc + 150;
    for (i = 0; i < 30; i++) {
      lam = raToLon(ra, eps);
      dec = Math.asin(sinD(eps) * sinD(lam)) * RAD;
      ad = Math.asin(Math.max(-1, Math.min(1, tanD(dec) * tanD(lat)))) * RAD;
      f = ramc + 180 - (90 - ad) / 3;
      if (Math.abs(f - ra) < 1e-7) break;
      ra = f;
    }
    return raToLon(ra, eps);
  }

  function houses(ms, lat, lon) {
    var ramc = norm360(gmst(ms) + lon);
    var eps = obliquity(ms);
    var asc = ascendant(ms, lat, lon);
    var mc = midheaven(ms, lon);
    var cusps = [];
    if (Math.abs(lat) >= 66) {
      // 极圈附近 Placidus 不适用：等宫制（从上升起每 30° 一宫）
      for (var i = 0; i < 12; i++) cusps.push(norm360(asc + i * 30));
      return { system: '等宫制（高纬度回退）', cusps: cusps, asc: asc, mc: mc };
    }
    var c11 = placidusCusp(ramc, eps, lat, 11);
    var c12 = placidusCusp(ramc, eps, lat, 12);
    cusps[0] = asc;
    cusps[1] = placidusCusp(ramc, eps, lat, 2);
    cusps[2] = placidusCusp(ramc, eps, lat, 3);
    cusps[3] = norm360(mc + 180);
    cusps[4] = norm360(c11 + 180);
    cusps[5] = norm360(c12 + 180);
    cusps[6] = norm360(asc + 180);
    cusps[7] = norm360(cusps[1] + 180);
    cusps[8] = norm360(cusps[2] + 180);
    cusps[9] = mc;
    cusps[10] = c11;
    cusps[11] = c12;
    return { system: '普拉西度制（Placidus）', cusps: cusps, asc: asc, mc: mc };
  }

  function houseOf(lon, cusps) {
    var l = norm360(lon);
    for (var i = 0; i < 12; i++) {
      var a = norm360(cusps[i]);
      var b = norm360(cusps[(i + 1) % 12]);
      var span = norm360(b - a);
      var off = norm360(l - a);
      if (off < span) return i + 1;
    }
    return 1;
  }

  // ---------- 月亮空亡 ----------
  var VOC_PLANETS = ['sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'];
  var ASPECTS = [0, 60, 90, 120, 180];

  function hasAspectCrossing(prevMoon, curMoon, prevPlanets, curPlanets) {
    for (var p = 0; p < VOC_PLANETS.length; p++) {
      var prevDiff = norm180(prevMoon - prevPlanets[p]);
      var curDiff = norm180(curMoon - curPlanets[p]);
      for (var a = 0; a < ASPECTS.length; a++) {
        var t = ASPECTS[a];
        var d0 = norm180(prevDiff - t);
        var d1 = norm180(curDiff - t);
        if ((d0 < 0 && d1 >= 0) || (d0 > 0 && d1 <= 0)) {
          var dd = Math.abs(d1 - d0);
          if (dd > 180) dd = 360 - dd;
          if (dd < 90) return true;
        }
      }
    }
    return false;
  }

  // 返回 [startMs, endMs] 内的月亮空亡区间（单次扫描：记录相位与换座事件，空亡 = 换座前最后一个相位之后到换座）
  function vocWindowsRange(startMs, endMs) {
    var step = 10 * 60000;
    var from = startMs - 2 * 86400000;
    var to = endMs + 2 * 86400000;
    var events = [];
    var prevT = from;
    var prevMoon = moonLongitude(from);
    var prevSign = signIndex(prevMoon);
    var prevPlanets = VOC_PLANETS.map(function (n) { return bodyLongitude(n, from); });
    for (var t = from + step; t <= to; t += step) {
      var moon = moonLongitude(t);
      var sign = signIndex(moon);
      var planets = VOC_PLANETS.map(function (n) { return bodyLongitude(n, t); });
      if (sign !== prevSign) {
        var lo = prevT, hi = t;
        for (var i = 0; i < 16; i++) { var mid = (lo + hi) / 2; if (signIndex(moonLongitude(mid)) === prevSign) lo = mid; else hi = mid; }
        events.push({ ms: hi, type: 'ingress' });
        prevSign = sign;
      } else {
        for (var p = 0; p < VOC_PLANETS.length; p++) {
          var pd0 = norm180(prevMoon - prevPlanets[p]);
          var pd1 = norm180(moon - planets[p]);
          for (var a = 0; a < ASPECTS.length; a++) {
            var target = ASPECTS[a];
            var d0 = norm180(pd0 - target), d1 = norm180(pd1 - target);
            if ((d0 < 0 && d1 >= 0) || (d0 > 0 && d1 <= 0)) {
              var dd = Math.abs(d1 - d0);
              if (dd > 180) dd = 360 - dd;
              if (dd < 90) {
                var lo2 = prevT, hi2 = t;
                for (var k = 0; k < 16; k++) {
                  var mid2 = (lo2 + hi2) / 2;
                  var dm = norm180(norm180(moonLongitude(mid2) - bodyLongitude(VOC_PLANETS[p], mid2)) - target);
                  if ((d0 < 0 && dm >= 0) || (d0 > 0 && dm <= 0)) hi2 = mid2; else lo2 = mid2;
                }
                events.push({ ms: hi2, type: 'aspect' });
              }
            }
          }
        }
      }
      prevMoon = moon; prevPlanets = planets; prevT = t;
    }
    events.sort(function (a, b) { return a.ms - b.ms; });
    var wins = [];
    var lastAspect = null;
    var lastIngress = null;
    for (var e = 0; e < events.length; e++) {
      var ev = events[e];
      if (ev.type === 'aspect') {
        lastAspect = ev.ms;
      } else {
        if (lastAspect != null) {
          if (ev.ms > lastAspect) wins.push({ start: lastAspect, end: ev.ms });
        } else if (lastIngress != null && ev.ms > lastIngress) {
          wins.push({ start: lastIngress, end: ev.ms });
        }
        lastAspect = null;
        lastIngress = ev.ms;
      }
    }
    return wins;
  }

  function vocWindowsInDay(dayStartMs, dayEndMs) {
    var all = vocWindowsRange(dayStartMs, dayEndMs);
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var s = Math.max(all[i].start, dayStartMs);
      var e = Math.min(all[i].end, dayEndMs);
      if (e > s) out.push({ start: s, end: e });
    }
    return out;
  }

  function vocAt(ms) {
    var w = vocWindowsRange(ms - 3600000, ms + 3600000);
    for (var i = 0; i < w.length; i++) {
      if (ms >= w[i].start && ms <= w[i].end) return { void: true, since: w[i].start, until: w[i].end };
    }
    return { void: false, since: null, until: null };
  }

  // ---------- 相位 ----------
  function aspectBetween(lonA, lonB, orb) {
    var d = Math.abs(norm180(lonA - lonB));
    var defs = [[0, '合相'], [60, '六合'], [90, '刑相'], [120, '三合'], [180, '冲相']];
    for (var i = 0; i < defs.length; i++) {
      if (Math.abs(d - defs[i][0]) <= orb) return { name: defs[i][1], angle: defs[i][0], orb: Math.abs(d - defs[i][0]) };
    }
    return null;
  }

  var api = {
    julianDay: julianDay,
    sunLongitude: sunLongitude,
    moonLongitude: moonLongitude,
    planetLongitude: planetLongitude,
    bodyLongitude: bodyLongitude,
    isRetrograde: isRetrograde,
    retrogradeWindows: retrogradeWindows,
    moonPhase: moonPhase,
    phaseEvents: phaseEvents,
    PHASE_NAMES: PHASE_NAMES,
    SIGNS: SIGNS,
    SIGN_EN: SIGN_EN,
    signIndex: signIndex,
    signName: signName,
    signDegree: signDegree,
    gmst: gmst,
    obliquity: obliquity,
    ascendant: ascendant,
    midheaven: midheaven,
    meanNode: meanNode,
    equationOfTime: equationOfTime,
    houses: houses,
    houseOf: houseOf,
    vocAt: vocAt,
    vocWindowsRange: vocWindowsRange,
    vocWindowsInDay: vocWindowsInDay,
    aspectBetween: aspectBetween,
    norm360: norm360,
    norm180: norm180
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Astro = api;
})(typeof window !== 'undefined' ? window : this);
