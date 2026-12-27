// 肥鱼星盘 · 核心逻辑（本命盘计算 + 相位/格局 + 提示词/报告生成）
(function (root) {
  'use strict';

  var Solar, Lunar;
  if (typeof root.Solar !== 'undefined') { Solar = root.Solar; Lunar = root.Lunar; }
  else if (typeof require !== 'undefined') { var lj = require('./node_modules/lunar-javascript/index.js'); Solar = lj.Solar; Lunar = lj.Lunar; }
  var Astro = root.Astro || (typeof require !== 'undefined' ? require('./astro.js') : null);

  /* ================= 常量 ================= */

  var BODIES = [
    { key: 'sun', name: '太阳' },
    { key: 'moon', name: '月亮' },
    { key: 'mercury', name: '水星' },
    { key: 'venus', name: '金星' },
    { key: 'mars', name: '火星' },
    { key: 'jupiter', name: '木星' },
    { key: 'saturn', name: '土星' },
    { key: 'uranus', name: '天王星' },
    { key: 'neptune', name: '海王星' },
    { key: 'pluto', name: '冥王星' }
  ];
  var BODY_NAME = {};
  BODIES.forEach(function (b) { BODY_NAME[b.key] = b.name; });
  BODY_NAME.node = '北交点';
  BODY_NAME.southNode = '南交点';
  BODY_NAME.asc = '上升';
  BODY_NAME.mc = '中天';

  var OUTER = { uranus: 1, neptune: 1, pluto: 1 };
  var ANGLE_KEYS = { asc: 1, mc: 1 };

  var SIGNS = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
  var SIGN_EN = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  var SIGN_ELEMENT = ['火', '土', '风', '水', '火', '土', '风', '水', '火', '土', '风', '水'];
  var SIGN_MODALITY = ['基本', '固定', '变动', '基本', '固定', '变动', '基本', '固定', '变动', '基本', '固定', '变动'];
  var ELEMENTS = ['火', '土', '风', '水'];
  var MODALITIES = ['基本', '固定', '变动'];

  var ASPECT_DEFS = [
    { angle: 0, name: '合相', short: '合', nature: 'neutral' },
    { angle: 60, name: '六合', short: '六合', nature: 'soft' },
    { angle: 90, name: '刑相', short: '刑', nature: 'hard' },
    { angle: 120, name: '三合', short: '三合', nature: 'soft' },
    { angle: 180, name: '冲相', short: '冲', nature: 'hard' }
  ];

  var TOPICS = ['性格', '感情', '事业', '财富', '家庭', '自我成长'];

  // 中国夏令时（1986–1991）：[年, 起始月, 起始日, 结束月, 结束日]
  var CN_DST = [
    [1986, 5, 4, 9, 14],
    [1987, 4, 12, 9, 13],
    [1988, 4, 10, 9, 11],
    [1989, 4, 16, 9, 17],
    [1990, 4, 15, 9, 16],
    [1991, 4, 14, 9, 15]
  ];

  var TZ_OPTIONS = [
    { v: 8, label: 'UTC+8 北京时间（中国）' },
    { v: 9, label: 'UTC+9 日本 / 韩国' },
    { v: 7, label: 'UTC+7 东南亚（泰国 / 越南 / 印尼）' },
    { v: 5.5, label: 'UTC+5:30 印度' },
    { v: 4, label: 'UTC+4 迪拜' },
    { v: 3, label: 'UTC+3 莫斯科' },
    { v: 2, label: 'UTC+2 开罗 / 南非' },
    { v: 1, label: 'UTC+1 欧洲中部' },
    { v: 0, label: 'UTC+0 英国 / 格林尼治' },
    { v: -3, label: 'UTC-3 巴西' },
    { v: -5, label: 'UTC-5 美东' },
    { v: -6, label: 'UTC-6 美中' },
    { v: -8, label: 'UTC-8 美西' },
    { v: 10, label: 'UTC+10 悉尼 / 墨尔本' },
    { v: 12, label: 'UTC+12 新西兰' }
  ];

  // [名称, 纬度, 经度, 分组, 时区]
  var CITIES = [
    ['北京', 39.9042, 116.4074, '直辖市', 8], ['上海', 31.2304, 121.4737, '直辖市', 8], ['天津', 39.3434, 117.3616, '直辖市', 8], ['重庆', 29.5630, 106.5516, '直辖市', 8],
    ['广州', 23.1291, 113.2644, '广东', 8], ['深圳', 22.5431, 114.0579, '广东', 8], ['东莞', 23.0207, 113.7518, '广东', 8], ['佛山', 23.0215, 113.1214, '广东', 8], ['珠海', 22.2707, 113.5767, '广东', 8], ['中山', 22.5176, 113.3928, '广东', 8], ['惠州', 23.1115, 114.4162, '广东', 8], ['汕头', 23.3541, 116.6819, '广东', 8], ['湛江', 21.2707, 110.3594, '广东', 8],
    ['杭州', 30.2741, 120.1551, '浙江', 8], ['宁波', 29.8683, 121.5440, '浙江', 8], ['温州', 27.9938, 120.6994, '浙江', 8], ['嘉兴', 30.7461, 120.7555, '浙江', 8], ['绍兴', 30.0303, 120.5802, '浙江', 8], ['金华', 29.0791, 119.6474, '浙江', 8], ['台州', 28.6564, 121.4208, '浙江', 8],
    ['南京', 32.0603, 118.7969, '江苏', 8], ['苏州', 31.2989, 120.5853, '江苏', 8], ['无锡', 31.4912, 120.3119, '江苏', 8], ['常州', 31.8107, 119.9741, '江苏', 8], ['南通', 31.9802, 120.8943, '江苏', 8], ['扬州', 32.3942, 119.4129, '江苏', 8], ['镇江', 32.1878, 119.4250, '江苏', 8], ['徐州', 34.2618, 117.1859, '江苏', 8],
    ['济南', 36.6512, 117.1201, '山东', 8], ['青岛', 36.0671, 120.3826, '山东', 8], ['烟台', 37.4638, 121.4479, '山东', 8], ['潍坊', 36.7069, 119.1618, '山东', 8], ['淄博', 36.8131, 118.0548, '山东', 8], ['临沂', 35.1047, 118.3564, '山东', 8],
    ['成都', 30.5728, 104.0668, '四川', 8], ['绵阳', 31.4675, 104.6796, '四川', 8],
    ['武汉', 30.5928, 114.3055, '湖北', 8], ['宜昌', 30.6919, 111.2865, '湖北', 8], ['襄阳', 32.0090, 112.1224, '湖北', 8],
    ['长沙', 28.2282, 112.9388, '湖南', 8], ['岳阳', 29.3571, 113.1289, '湖南', 8], ['常德', 29.0316, 111.6985, '湖南', 8], ['衡阳', 26.8938, 112.5719, '湖南', 8], ['株洲', 27.8274, 113.1339, '湖南', 8], ['湘潭', 27.8297, 112.9441, '湖南', 8], ['张家界', 29.1170, 110.4792, '湖南', 8],
    ['郑州', 34.7466, 113.6253, '河南', 8], ['洛阳', 34.6197, 112.4540, '河南', 8], ['开封', 34.7972, 114.3076, '河南', 8],
    ['石家庄', 38.0428, 114.5149, '河北', 8], ['唐山', 39.6305, 118.1802, '河北', 8], ['保定', 38.8740, 115.4646, '河北', 8], ['邯郸', 36.6256, 114.5391, '河北', 8], ['秦皇岛', 39.9354, 119.6005, '河北', 8],
    ['福州', 26.0745, 119.2965, '福建', 8], ['厦门', 24.4798, 118.0894, '福建', 8], ['泉州', 24.8741, 118.6757, '福建', 8], ['漳州', 24.5130, 117.6471, '福建', 8], ['莆田', 25.4541, 119.0078, '福建', 8],
    ['合肥', 31.8206, 117.2272, '安徽', 8], ['芜湖', 31.3529, 118.4331, '安徽', 8], ['蚌埠', 32.9163, 117.3897, '安徽', 8], ['安庆', 30.5435, 117.0635, '安徽', 8],
    ['沈阳', 41.8057, 123.4315, '辽宁', 8], ['大连', 38.9140, 121.6147, '辽宁', 8], ['鞍山', 41.1086, 122.9946, '辽宁', 8],
    ['长春', 43.8171, 125.3235, '吉林', 8], ['吉林', 43.8378, 126.5496, '吉林', 8], ['延吉', 42.8913, 129.5089, '吉林', 8],
    ['哈尔滨', 45.8038, 126.5350, '黑龙江', 8], ['大庆', 46.5893, 125.1038, '黑龙江', 8], ['齐齐哈尔', 47.3543, 123.9182, '黑龙江', 8], ['牡丹江', 44.5517, 129.6331, '黑龙江', 8], ['佳木斯', 46.8098, 130.3616, '黑龙江', 8],
    ['西安', 34.3416, 108.9398, '陕西', 8], ['咸阳', 34.3296, 108.7089, '陕西', 8], ['宝鸡', 34.3619, 107.2373, '陕西', 8],
    ['太原', 37.8706, 112.5489, '山西', 8], ['大同', 40.0768, 113.3001, '山西', 8],
    ['南昌', 28.6820, 115.8579, '江西', 8], ['赣州', 25.8310, 114.9348, '江西', 8], ['九江', 29.7051, 116.0019, '江西', 8],
    ['南宁', 22.8170, 108.3665, '广西', 8], ['桂林', 25.2742, 110.2900, '广西', 8], ['柳州', 24.3264, 109.4281, '广西', 8],
    ['昆明', 25.0389, 102.7183, '云南', 8], ['曲靖', 25.4900, 103.7962, '云南', 8], ['大理', 25.6065, 100.2676, '云南', 8], ['丽江', 26.8550, 100.2278, '云南', 8],
    ['贵阳', 26.6470, 106.6302, '贵州', 8], ['遵义', 27.7256, 106.9272, '贵州', 8],
    ['兰州', 36.0611, 103.8343, '甘肃', 8], ['天水', 34.5809, 105.7249, '甘肃', 8], ['敦煌', 40.1421, 94.6618, '甘肃', 8],
    ['西宁', 36.6171, 101.7782, '青海', 8], ['格尔木', 36.4064, 94.9033, '青海', 8],
    ['银川', 38.4872, 106.2309, '宁夏', 8],
    ['乌鲁木齐', 43.8256, 87.6168, '新疆', 8], ['克拉玛依', 45.5798, 84.8892, '新疆', 8], ['喀什', 39.4704, 75.9898, '新疆', 8], ['伊宁', 43.9169, 81.3241, '新疆', 8],
    ['拉萨', 29.6520, 91.1721, '西藏', 8], ['日喀则', 29.2670, 88.8807, '西藏', 8], ['林芝', 29.6490, 94.3615, '西藏', 8],
    ['呼和浩特', 40.8424, 111.7490, '内蒙古', 8], ['包头', 40.6574, 109.8403, '内蒙古', 8], ['满洲里', 49.5978, 117.3787, '内蒙古', 8], ['二连浩特', 43.6530, 111.9779, '内蒙古', 8],
    ['海口', 20.0444, 110.1999, '海南', 8], ['三亚', 18.2528, 109.5119, '海南', 8],
    ['香港', 22.3193, 114.1694, '港澳台', 8], ['澳门', 22.1987, 113.5439, '港澳台', 8], ['台北', 25.0330, 121.5654, '港澳台', 8],
    ['东京', 35.6762, 139.6503, '亚洲', 9], ['大阪', 34.6937, 135.5023, '亚洲', 9], ['首尔', 37.5665, 126.9780, '亚洲', 9], ['新加坡', 1.3521, 103.8198, '亚洲', 8], ['曼谷', 13.7563, 100.5018, '亚洲', 7], ['吉隆坡', 3.1390, 101.6869, '亚洲', 8], ['雅加达', -6.2088, 106.8456, '亚洲', 7], ['马尼拉', 14.5995, 120.9842, '亚洲', 8], ['河内', 21.0285, 105.8542, '亚洲', 7], ['胡志明市', 10.8231, 106.6297, '亚洲', 7], ['新德里', 28.6139, 77.2090, '亚洲', 5.5], ['孟买', 19.0760, 72.8777, '亚洲', 5.5], ['迪拜', 25.2048, 55.2708, '亚洲', 4],
    ['伦敦', 51.5074, -0.1278, '欧洲', 0], ['巴黎', 48.8566, 2.3522, '欧洲', 1], ['柏林', 52.5200, 13.4050, '欧洲', 1], ['罗马', 41.9028, 12.4964, '欧洲', 1], ['马德里', 40.4168, -3.7038, '欧洲', 1], ['阿姆斯特丹', 52.3676, 4.9041, '欧洲', 1], ['苏黎世', 47.3769, 8.5417, '欧洲', 1], ['莫斯科', 55.7558, 37.6173, '欧洲', 3],
    ['纽约', 40.7128, -74.0060, '美洲', -5], ['波士顿', 42.3601, -71.0589, '美洲', -5], ['华盛顿', 38.9072, -77.0369, '美洲', -5], ['多伦多', 43.6532, -79.3832, '美洲', -5], ['芝加哥', 41.8781, -87.6298, '美洲', -6], ['休斯敦', 29.7604, -95.3698, '美洲', -6], ['墨西哥城', 19.4326, -99.1332, '美洲', -6], ['洛杉矶', 34.0522, -118.2437, '美洲', -8], ['旧金山', 37.7749, -122.4194, '美洲', -8], ['西雅图', 47.6062, -122.3321, '美洲', -8], ['温哥华', 49.2827, -123.1207, '美洲', -8], ['圣保罗', -23.5505, -46.6333, '美洲', -3],
    ['悉尼', -33.8688, 151.2093, '大洋洲', 10], ['墨尔本', -37.8136, 144.9631, '大洋洲', 10], ['奥克兰', -36.8485, 174.7633, '大洋洲', 12],
    ['开罗', 30.0444, 31.2357, '非洲', 2], ['约翰内斯堡', -26.2041, 28.0473, '非洲', 2]
  ];

  /* ================= 基础工具 ================= */

  function pad2(n) { return String(n).padStart(2, '0'); }
  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function norm180(x) { x = x % 360; if (x > 180) x -= 360; if (x < -180) x += 360; return x; }

  function fmtDeg(deg) {
    var d = Math.floor(deg);
    var m = Math.round((deg - d) * 60);
    if (m === 60) { d += 1; m = 0; }
    return d + '°' + pad2(m) + '′';
  }

  function fmtOrb(x) { return (Math.round(x * 10) / 10).toFixed(1) + '°'; }

  function parseYmd(s) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s || '').trim());
    if (!m) return null;
    var y = parseInt(m[1], 10), mo = parseInt(m[2], 10), d = parseInt(m[3], 10);
    if (!(y >= 1900 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return null;
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== mo || dt.getUTCDate() !== d) return null;
    return { y: y, mo: mo, d: d };
  }

  function parseHM(s) {
    var m = /^(\d{1,2})[:：](\d{1,2})$/.exec(String(s || '').trim());
    if (!m) return null;
    var h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
    if (!(h >= 0 && h <= 23 && mi >= 0 && mi <= 59)) return null;
    return { h: h, mi: mi };
  }

  function getCity(name) {
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i][0] === name) return { name: CITIES[i][0], lat: CITIES[i][1], lon: CITIES[i][2], group: CITIES[i][3], tz: CITIES[i][4] };
    return null;
  }

  function tzLabel(tz) {
    if (tz === 0) return 'UTC+0';
    var sign = tz > 0 ? '+' : '-';
    var a = Math.abs(tz);
    var h = Math.floor(a), m = Math.round((a - h) * 60);
    return 'UTC' + sign + h + (m ? ':' + pad2(m) : '');
  }

  function dstWindow(y, mo, d) {
    for (var i = 0; i < CN_DST.length; i++) {
      var r = CN_DST[i];
      if (r[0] !== y) continue;
      var cur = mo * 100 + d, s = r[1] * 100 + r[2], e = r[3] * 100 + r[4];
      return {
        inWindow: cur >= s && cur <= e,
        year: y,
        start: r[1] + '月' + r[2] + '日',
        end: r[3] + '月' + r[4] + '日'
      };
    }
    return { inWindow: false, year: y };
  }

  /* ================= 相位容许度 ================= */

  function orbFor(a, b, angle) {
    var base = angle === 60 ? 6 : (angle === 90 ? 7 : 8);
    if (ANGLE_KEYS[a] || ANGLE_KEYS[b]) base -= 2;
    if (OUTER[a] || OUTER[b]) base -= 2;
    if (a === 'sun' || b === 'sun' || a === 'moon' || b === 'moon') base += 1;
    return Math.max(3, base);
  }

  function findAspect(a, b, lonA, lonB) {
    var diff = Math.abs(norm180(lonA - lonB));
    for (var i = 0; i < ASPECT_DEFS.length; i++) {
      var def = ASPECT_DEFS[i];
      var orb = Math.abs(diff - def.angle);
      var maxOrb = orbFor(a, b, def.angle);
      if (orb <= maxOrb) return { a: a, b: b, angle: def.angle, name: def.name, short: def.short, nature: def.nature, orb: orb, maxOrb: maxOrb };
    }
    return null;
  }

  /* ================= 单张盘计算 ================= */

  function signInfo(lon) {
    var l = norm360(lon);
    var idx = Math.floor(l / 30) % 12;
    return { index: idx, name: SIGNS[idx], en: SIGN_EN[idx], deg: l - idx * 30, degText: fmtDeg(l - idx * 30), element: SIGN_ELEMENT[idx], modality: SIGN_MODALITY[idx] };
  }

  function buildAt(y, mo, d, hh, mm, tzOffset, dstHours, lat, lon) {
    var ms = Date.UTC(y, mo - 1, d, hh, mm) - Math.round((tzOffset + dstHours) * 3600000);
    var hasGeo = typeof lat === 'number' && isFinite(lat) && typeof lon === 'number' && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
    var houses = hasGeo ? Astro.houses(ms, lat, lon) : null;

    var points = [];
    for (var i = 0; i < BODIES.length; i++) {
      var b = BODIES[i];
      var l = norm360(Astro.bodyLongitude(b.key, ms));
      var retro = (b.key === 'sun' || b.key === 'moon') ? false : Astro.isRetrograde(b.key, ms);
      var si = signInfo(l);
      points.push({
        key: b.key, name: b.name, lon: l, sign: si.name, signIndex: si.index, deg: si.deg, degText: si.degText,
        element: si.element, modality: si.modality, house: houses ? Astro.houseOf(l, houses.cusps) : null, retro: retro, isAngle: false
      });
    }
    var nodeLon = norm360(Astro.meanNode(ms));
    var nodeSi = signInfo(nodeLon);
    var nodePoint = {
      key: 'node', name: '北交点', lon: nodeLon, sign: nodeSi.name, signIndex: nodeSi.index, deg: nodeSi.deg, degText: nodeSi.degText,
      element: nodeSi.element, modality: nodeSi.modality, house: houses ? Astro.houseOf(nodeLon, houses.cusps) : null, retro: true, isAngle: false
    };
    var southLon = norm360(nodeLon + 180);
    var southSi = signInfo(southLon);
    var southPoint = {
      key: 'southNode', name: '南交点', lon: southLon, sign: southSi.name, signIndex: southSi.index, deg: southSi.deg, degText: southSi.degText,
      element: southSi.element, modality: southSi.modality, house: houses ? Astro.houseOf(southLon, houses.cusps) : null, retro: true, isAngle: false
    };

    var ascPoint = null, mcPoint = null;
    if (houses) {
      var as = signInfo(houses.asc), ms2 = signInfo(houses.mc);
      ascPoint = { key: 'asc', name: '上升', lon: houses.asc, sign: as.name, signIndex: as.index, deg: as.deg, degText: as.degText, element: as.element, modality: as.modality, house: 1, retro: false, isAngle: true };
      mcPoint = { key: 'mc', name: '中天', lon: houses.mc, sign: ms2.name, signIndex: ms2.index, deg: ms2.deg, degText: ms2.degText, element: ms2.element, modality: ms2.modality, house: 10, retro: false, isAngle: true };
    }

    // 相位：10 行星 + 上升/中天
    var aspectPool = points.slice();
    if (ascPoint) aspectPool.push(ascPoint);
    if (mcPoint) aspectPool.push(mcPoint);
    var aspects = [];
    for (var a = 0; a < aspectPool.length; a++) {
      for (var c = a + 1; c < aspectPool.length; c++) {
        var asp = findAspect(aspectPool[a].key, aspectPool[c].key, aspectPool[a].lon, aspectPool[c].lon);
        if (asp) aspects.push(asp);
      }
    }
    aspects.sort(function (x, y2) { return x.orb - y2.orb; });

    // 交点相位（合/冲，容许度 3°）
    var nodeAspects = [];
    for (var n = 0; n < points.length; n++) {
      var dN = Math.abs(norm180(points[n].lon - nodeLon));
      if (dN <= 3) nodeAspects.push({ a: points[n].key, b: 'node', angle: 0, name: '合相', orb: dN });
      else if (Math.abs(dN - 180) <= 3) nodeAspects.push({ a: points[n].key, b: 'node', angle: 180, name: '冲相', orb: Math.abs(dN - 180) });
    }

    // 格局
    var patterns = { grandTrines: [], tSquares: [], stelliumsSign: [], stelliumsHouse: [], emptyHouses: [] };
    var aspectMap = {};
    aspects.forEach(function (x) { aspectMap[x.a + '|' + x.b] = x; aspectMap[x.b + '|' + x.a] = x; });
    function getAsp(k1, k2) { return aspectMap[k1 + '|' + k2] || null; }

    var planetKeys = points.map(function (p) { return p.key; });
    var planetByKey = {};
    points.forEach(function (p) { planetByKey[p.key] = p; });

    // 大三角：三颗行星两两三合且同元素
    for (var i1 = 0; i1 < planetKeys.length; i1++) {
      for (var i2 = i1 + 1; i2 < planetKeys.length; i2++) {
        for (var i3 = i2 + 1; i3 < planetKeys.length; i3++) {
          var k1 = planetKeys[i1], k2 = planetKeys[i2], k3 = planetKeys[i3];
          var e1 = getAsp(k1, k2), e2 = getAsp(k2, k3), e3 = getAsp(k1, k3);
          if (e1 && e2 && e3 && e1.angle === 120 && e2.angle === 120 && e3.angle === 120 &&
            planetByKey[k1].element === planetByKey[k2].element && planetByKey[k2].element === planetByKey[k3].element) {
            patterns.grandTrines.push({ planets: [k1, k2, k3], element: planetByKey[k1].element });
          }
        }
      }
    }
    // T 三角：A 冲 B，C 同时刑 A 与 B
    for (var t1 = 0; t1 < planetKeys.length; t1++) {
      for (var t2 = t1 + 1; t2 < planetKeys.length; t2++) {
        var ka = planetKeys[t1], kb = planetKeys[t2];
        var opp = getAsp(ka, kb);
        if (!opp || opp.angle !== 180) continue;
        for (var t3 = 0; t3 < planetKeys.length; t3++) {
          var kc = planetKeys[t3];
          if (kc === ka || kc === kb) continue;
          var sq1 = getAsp(kc, ka), sq2 = getAsp(kc, kb);
          if (sq1 && sq2 && sq1.angle === 90 && sq2.angle === 90) {
            patterns.tSquares.push({ apex: kc, base: [ka, kb] });
          }
        }
      }
    }
    // 群星：同星座 ≥3；同宫 ≥3
    var bySign = {}, byHouse = {};
    points.forEach(function (p) {
      (bySign[p.sign] = bySign[p.sign] || []).push(p.key);
      if (p.house) (byHouse[p.house] = byHouse[p.house] || []).push(p.key);
    });
    Object.keys(bySign).forEach(function (s) { if (bySign[s].length >= 3) patterns.stelliumsSign.push({ sign: s, planets: bySign[s] }); });
    Object.keys(byHouse).forEach(function (h) { if (byHouse[h].length >= 3) patterns.stelliumsHouse.push({ house: parseInt(h, 10), planets: byHouse[h] }); });
    if (houses) {
      for (var hh2 = 1; hh2 <= 12; hh2++) if (!byHouse[hh2]) patterns.emptyHouses.push(hh2);
    }

    // 元素 / 模式 / 极性
    var elements = { 火: 0, 土: 0, 风: 0, 水: 0 };
    var modalities = { 基本: 0, 固定: 0, 变动: 0 };
    points.forEach(function (p) { elements[p.element]++; modalities[p.modality]++; });

    // 半球（有宫位时）
    var hemispheres = null;
    if (houses) {
      var east = 0, west = 0, south = 0, north = 0;
      points.forEach(function (p) {
        if (p.house >= 10 || p.house <= 3) east++; else west++;
        if (p.house >= 7) south++; else north++;
      });
      hemispheres = { east: east, west: west, south: south, north: north };
    }

    return {
      ms: ms,
      points: points,
      node: nodePoint,
      southNode: southPoint,
      asc: ascPoint,
      mc: mcPoint,
      houses: houses,
      aspects: aspects,
      nodeAspects: nodeAspects,
      patterns: patterns,
      elements: elements,
      modalities: modalities,
      hemispheres: hemispheres
    };
  }

  /* ================= 完整排盘 ================= */

  function computeChart(opts) {
    opts = opts || {};
    var date = parseYmd(opts.date);
    if (!date) return { error: '请填写有效的出生日期（阳历），如 1990-05-12' };
    var timeStr = String(opts.time || '').trim();
    var accuracy = opts.timeAccuracy === 'approx' ? 'approx' : (opts.timeAccuracy === 'unknown' ? 'unknown' : 'exact');
    var timeKnown = accuracy !== 'unknown' && !!timeStr;
    var hh = 12, mm = 0;
    if (timeKnown) {
      var tm = parseHM(timeStr);
      if (!tm) return { error: '出生时间格式应为 HH:MM，如 08:30' };
      hh = tm.h; mm = tm.mi;
    }
    var tzOffset = (typeof opts.tzOffset === 'number' && isFinite(opts.tzOffset)) ? opts.tzOffset : 8;
    var dst = opts.dst === 'yes' ? 'yes' : (opts.dst === 'unsure' ? 'unsure' : 'no');
    var cityName = String(opts.city || '').trim();
    var city = getCity(cityName);
    var lat = (typeof opts.lat === 'number' && isFinite(opts.lat)) ? opts.lat : (city ? city.lat : null);
    var lon = (typeof opts.lon === 'number' && isFinite(opts.lon)) ? opts.lon : (city ? city.lon : null);
    if (lat != null && (lat < -90 || lat > 90)) { lat = null; lon = null; }
    if (lon != null && (lon < -180 || lon > 180)) { lat = null; lon = null; }
    var hasGeo = lat != null && lon != null;

    var dw = dstWindow(date.y, date.mo, date.d);
    var dstHours = dst === 'yes' ? 1 : 0;
    var notes = [];
    var dstNote = '';
    if (dst === 'yes') {
      dstNote = '已按夏令时 +1 小时处理（钟表时间减 1 小时换算为 UTC）';
    } else if (dst === 'unsure') {
      if (dw.inWindow) {
        dstNote = date.y + ' 年 ' + dw.start + ' 至 ' + dw.end + ' 是中国夏令时区间，你不确定当时是否实行夏令时，因此给出两套排盘';
      } else if (date.y >= 1986 && date.y <= 1991) {
        dstNote = date.y + ' 年中国夏令时区间为 ' + dw.start + ' 至 ' + dw.end + '，出生日期不在区间内，按无夏令时处理';
      } else {
        dstNote = '中国仅在 1986–1991 年实行过夏令时，该日期不在区间内，按无夏令时处理';
      }
    } else {
      dstNote = '未采用夏令时';
    }

    var base = buildAt(date.y, date.mo, date.d, hh, mm, tzOffset, dstHours, lat, lon);

    // 真太阳时
    var tst = null;
    if (hasGeo) {
      var eot = Astro.equationOfTime(base.ms);
      var lonMin = (lon - tzOffset * 15) * 4;
      var tstMs = base.ms + lon * 240000 + eot * 60000;
      var td = new Date(tstMs);
      var tstH = td.getUTCHours(), tstM = td.getUTCMinutes();
      tst = { text: pad2(tstH) + ':' + pad2(tstM), lonMin: lonMin, eotMin: eot, diffMin: lonMin + eot };
    }

    // 上升对时间的敏感度
    var sensitivity = null;
    if (hasGeo) {
      var before = Astro.ascendant(base.ms - 30 * 60000, lat, lon);
      var after = Astro.ascendant(base.ms + 30 * 60000, lat, lon);
      var sb = signInfo(before), sa = signInfo(after);
      var moonBefore = Astro.moonLongitude(base.ms - 30 * 60000);
      var moonAfter = Astro.moonLongitude(base.ms + 30 * 60000);
      sensitivity = {
        ascBefore: { sign: sb.name, degText: sb.degText, lon: before },
        ascAfter: { sign: sa.name, degText: sa.degText, lon: after },
        signChange: sb.name !== sa.name,
        moonMove: Math.abs(norm180(moonAfter - moonBefore))
      };
    }

    // 备选盘
    var alt = null;
    if (dst === 'unsure' && dw.inWindow) {
      var altBody = buildAt(date.y, date.mo, date.d, hh, mm, tzOffset, 1, lat, lon);
      alt = { label: '若当时实行夏令时（钟表时间减 1 小时）', dstHours: 1, body: altBody };
    } else if (accuracy === 'approx' && timeKnown) {
      var altMs = base.ms + 30 * 60000;
      var ad = new Date(altMs + Math.round((tzOffset + dstHours) * 3600000));
      var altBody2 = buildAt(date.y, date.mo, date.d, ad.getUTCHours(), ad.getUTCMinutes(), tzOffset, dstHours, lat, lon);
      alt = { label: '若实际出生时间晚 30 分钟', dstHours: dstHours, body: altBody2 };
    }

    var chart = {
      input: {
        name: String(opts.name || '').trim(),
        gender: String(opts.gender || '').trim(),
        date: date.y + '-' + pad2(date.mo) + '-' + pad2(date.d),
        time: timeKnown ? (pad2(hh) + ':' + pad2(mm)) : '',
        timeAccuracy: accuracy,
        tzOffset: tzOffset,
        dst: dst,
        city: cityName,
        lat: lat, lon: lon,
        topics: Array.isArray(opts.topics) ? opts.topics.filter(function (t) { return TOPICS.indexOf(t) >= 0; }) : []
      },
      y: date.y, mo: date.mo, d: date.d,
      hh: hh, mm: mm,
      timeKnown: timeKnown,
      timeAccuracy: accuracy,
      tzOffset: tzOffset,
      tzLabel: tzLabel(tzOffset),
      dst: dst,
      dstApplied: dstHours === 1,
      dstHours: dstHours,
      dstNote: dstNote,
      dstWindow: dw,
      hasGeo: hasGeo,
      lat: lat, lon: lon,
      city: cityName,
      localText: date.y + '-' + pad2(date.mo) + '-' + pad2(date.d) + ' ' + pad2(hh) + ':' + pad2(mm),
      utcText: (function () { var u = new Date(base.ms); return u.getUTCFullYear() + '-' + pad2(u.getUTCMonth() + 1) + '-' + pad2(u.getUTCDate()) + ' ' + pad2(u.getUTCHours()) + ':' + pad2(u.getUTCMinutes()); })(),
      tst: tst,
      sensitivity: sensitivity,
      alt: alt,
      notes: notes
    };
    for (var k in base) chart[k] = base[k];
    chart.summary = summaryOf(chart);
    return chart;
  }

  function summaryOf(chart) {
    var sun = chart.points[0], moon = chart.points[1];
    var parts = ['太阳' + sun.sign, '月亮' + moon.sign];
    if (chart.asc) parts.push('上升' + chart.asc.sign);
    return parts.join(' · ');
  }

  function pointLine(p) {
    return p.name + ' ' + p.sign + '座 ' + p.degText + (p.house ? ' · 第 ' + p.house + ' 宫' : '') + (p.retro && p.key !== 'node' && p.key !== 'southNode' ? '（逆行）' : '');
  }

  function aspectLine(a, chart) {
    var na = BODY_NAME[a.a] || a.a, nb = BODY_NAME[a.b] || a.b;
    return na + ' ' + a.name + ' ' + nb + '（容许度 ' + fmtOrb(a.orb) + '）';
  }

  function patternLines(chart) {
    var out = [];
    var pt = chart.patterns;
    pt.grandTrines.forEach(function (g) {
      out.push('大三角（' + g.element + '象）：' + g.planets.map(function (k) { return BODY_NAME[k]; }).join(' — '));
    });
    pt.tSquares.forEach(function (t) {
      out.push('T 三角：顶点 ' + BODY_NAME[t.apex] + '，对冲轴 ' + BODY_NAME[t.base[0]] + ' — ' + BODY_NAME[t.base[1]]);
    });
    pt.stelliumsSign.forEach(function (s) {
      out.push('群星（' + s.sign + '座）：' + s.planets.map(function (k) { return BODY_NAME[k]; }).join('、'));
    });
    pt.stelliumsHouse.forEach(function (s) {
      out.push('群星（第 ' + s.house + ' 宫）：' + s.planets.map(function (k) { return BODY_NAME[k]; }).join('、'));
    });
    if (chart.houses) {
      out.push(pt.emptyHouses.length ? ('空宫：第 ' + pt.emptyHouses.join('、') + ' 宫无行星') : '空宫：无（十二宫均有行星）');
    }
    return out;
  }

  function elementLine(chart) {
    return '火 ' + chart.elements['火'] + ' · 土 ' + chart.elements['土'] + ' · 风 ' + chart.elements['风'] + ' · 水 ' + chart.elements['水'] +
      '；基本 ' + chart.modalities['基本'] + ' · 固定 ' + chart.modalities['固定'] + ' · 变动 ' + chart.modalities['变动'];
  }

  function timeNoteLines(chart) {
    var lines = [];
    var inp = chart.input;
    lines.push('时区：' + chart.tzLabel + '；夏令时：' + (chart.dst === 'yes' ? '是（+1 小时）' : (chart.dst === 'unsure' ? '不确定' : '否')) + '；' + chart.dstNote + '。');
    if (chart.tst) {
      lines.push('真太阳时：' + chart.tst.text + '（经度差 ' + (chart.tst.lonMin >= 0 ? '+' : '') + Math.round(chart.tst.lonMin) + ' 分，均时差 ' + (chart.tst.eotMin >= 0 ? '+' : '') + Math.round(chart.tst.eotMin) + ' 分，合计 ' + (chart.tst.diffMin >= 0 ? '+' : '') + Math.round(chart.tst.diffMin) + ' 分）。');
    } else {
      lines.push('真太阳时：未提供出生地经纬度，未计算。');
    }
    if (!chart.hasGeo) {
      lines.push('未提供出生地经纬度：只计算行星落座与相位，不计算上升、中天与宫位。');
    }
    if (chart.sensitivity) {
      var s = chart.sensitivity;
      lines.push('上升星座对出生时间敏感（约每 4 分钟移动 1°）：本盘上升 ' + chart.asc.sign + '座 ' + chart.asc.degText + '；若时间有 ±30 分钟误差，上升会在 ' + s.ascBefore.sign + '座 ' + s.ascBefore.degText + ' 至 ' + s.ascAfter.sign + '座 ' + s.ascAfter.degText + ' 之间' + (s.signChange ? '（会换星座）' : '（星座不变）') + '。');
    }
    if (chart.timeAccuracy === 'unknown' || !chart.timeKnown) {
      lines.push('出生时间未知：按正午 12:00 排盘，行星落座可信，上升/中天/宫位与月亮度数仅供参考。请给两套读法：一套按正午 12:00 排盘（宫位仅作参考），一套只按行星落座（不看宫位与上升）。');
    } else if (chart.timeAccuracy === 'approx') {
      lines.push('出生时间大概（±30 分钟）：请对上升/宫位给两套读法（按填写时间与备选时间各一套），并指出两套共同成立的部分。');
    }
    if (chart.alt) {
      var ab = chart.alt.body;
      lines.push('备选盘（' + chart.alt.label + '）：' + (ab.asc ? ('上升 ' + ab.asc.sign + '座 ' + ab.asc.degText + '，中天 ' + ab.mc.sign + '座 ' + ab.mc.degText + '，') : '') + '月亮 ' + ab.points[1].sign + '座 ' + ab.points[1].degText + (ab.points[1].house ? '（第 ' + ab.points[1].house + ' 宫）' : '') + '。');
    }
    return lines;
  }

  function buildPrompt(chart) {
    var inp = chart.input;
    var lines = [];
    lines.push('你是现代心理占星师。请根据下面这张本命盘做解读：把占星当作一套自我理解的符号语言，而不是命运预测。');
    lines.push('');
    lines.push('【基本信息】');
    lines.push('称呼：' + (inp.name || '未填写') + (inp.gender ? '（' + inp.gender + '）' : ''));
    lines.push('出生：阳历 ' + chart.localText + '（钟表时间，' + chart.tzLabel + '）' + (chart.timeKnown ? '' : '（时间未知，按正午 12:00 排盘）'));
    lines.push('出生地：' + (chart.city || '未填写') + (chart.hasGeo ? '（北纬 ' + chart.lat.toFixed(2) + '°，东经 ' + chart.lon.toFixed(2) + '°）' : '（未提供经纬度）'));
    lines.push('宫位制：' + (chart.houses ? chart.houses.system : '未计算（无经纬度）'));
    lines.push('关注议题：' + (inp.topics.length ? inp.topics.join('、') : '未指定（按通用解读）'));
    lines.push('');
    lines.push('【时间口径】');
    timeNoteLines(chart).forEach(function (l) { lines.push('- ' + l); });
    lines.push('');
    lines.push('【行星落座落宫】');
    chart.points.forEach(function (p) { lines.push(pointLine(p)); });
    lines.push('北交点 ' + chart.node.sign + '座 ' + chart.node.degText + (chart.node.house ? ' · 第 ' + chart.node.house + ' 宫' : '') + '；南交点 ' + chart.southNode.sign + '座 ' + chart.southNode.degText + (chart.southNode.house ? ' · 第 ' + chart.southNode.house + ' 宫' : ''));
    lines.push('');
    lines.push('【上升与中天】');
    if (chart.asc) lines.push('上升：' + chart.asc.sign + '座 ' + chart.asc.degText + '；中天：' + chart.mc.sign + '座 ' + chart.mc.degText);
    else lines.push('未计算（未提供出生地经纬度）');
    lines.push('');
    lines.push('【主要相位】（合相 0° / 六合 60° / 刑相 90° / 三合 120° / 冲相 180°，括号内为容许度）');
    if (chart.aspects.length) chart.aspects.forEach(function (a) { lines.push(aspectLine(a, chart)); });
    else lines.push('无主要相位');
    if (chart.nodeAspects.length) {
      lines.push('交点相位：' + chart.nodeAspects.map(function (a) { return BODY_NAME[a.a] + ' ' + a.name + ' 北交点（容许度 ' + fmtOrb(a.orb) + '）'; }).join('；'));
    }
    lines.push('');
    lines.push('【格局】');
    var pl = patternLines(chart);
    if (pl.length) pl.forEach(function (l) { lines.push('- ' + l); });
    else lines.push('- 无明显格局');
    lines.push('');
    lines.push('【元素与模式】');
    lines.push(elementLine(chart));
    if (chart.hemispheres) lines.push('半球：东 ' + chart.hemispheres.east + ' / 西 ' + chart.hemispheres.west + '；南 ' + chart.hemispheres.south + ' / 北 ' + chart.hemispheres.north);
    lines.push('');
    lines.push('【解读要求】');
    lines.push('1. 先确认时区 / 夏令时 / 真太阳时口径，并说明上升星座对出生时间敏感；时间不准时给两套读法。');
    lines.push('2. 解读顺序：核心三要素（太阳、月亮、上升）→ 性格动力（水星、金星、火星与元素/模式）→ 主题宫位（事业看 10 宫、关系看 7 宫、家庭看 4 宫、财富看 2/8 宫）→ 相位张力与天赋（硬相位、软相位、格局）。');
    lines.push('3. 结合关注议题：' + (inp.topics.length ? inp.topics.join('、') : '通用解读') + '。');
    lines.push('4. 凯龙星未计算，可在相关处自行补充提及；南北交点可结合成长方向提及。');
    lines.push('5. 结尾注明：占星不是科学预测，而是一套自我理解的符号语言，仅供反思参考。');
    return lines.join('\n');
  }

  function buildReport(chart) {
    var inp = chart.input;
    var lines = [];
    lines.push('肥鱼星盘 · 本命盘数据报告');
    lines.push('称呼：' + (inp.name || '未填写') + (inp.gender ? '（' + inp.gender + '）' : ''));
    lines.push('出生：阳历 ' + chart.localText + '（' + chart.tzLabel + '）' + (chart.timeKnown ? '' : '（时间未知，按正午 12:00 排盘）'));
    lines.push('出生地：' + (chart.city || '未填写') + (chart.hasGeo ? '（北纬 ' + chart.lat.toFixed(2) + '°，东经 ' + chart.lon.toFixed(2) + '°）' : '（未提供经纬度）'));
    lines.push('宫位制：' + (chart.houses ? chart.houses.system : '未计算'));
    lines.push('关注议题：' + (inp.topics.length ? inp.topics.join('、') : '未指定'));
    lines.push('');
    lines.push('【时间口径】');
    timeNoteLines(chart).forEach(function (l) { lines.push('- ' + l); });
    lines.push('');
    lines.push('【行星落座落宫】');
    chart.points.forEach(function (p) { lines.push(pointLine(p)); });
    lines.push('北交点 ' + chart.node.sign + '座 ' + chart.node.degText + (chart.node.house ? ' · 第 ' + chart.node.house + ' 宫' : '') + '；南交点 ' + chart.southNode.sign + '座 ' + chart.southNode.degText + (chart.southNode.house ? ' · 第 ' + chart.southNode.house + ' 宫' : ''));
    lines.push('');
    lines.push('【上升与中天】');
    if (chart.asc) lines.push('上升：' + chart.asc.sign + '座 ' + chart.asc.degText + '；中天：' + chart.mc.sign + '座 ' + chart.mc.degText);
    else lines.push('未计算（未提供出生地经纬度）');
    lines.push('');
    lines.push('【主要相位】');
    if (chart.aspects.length) chart.aspects.forEach(function (a) { lines.push(aspectLine(a, chart)); });
    else lines.push('无主要相位');
    lines.push('');
    lines.push('【格局】');
    var pl = patternLines(chart);
    if (pl.length) pl.forEach(function (l) { lines.push('- ' + l); });
    else lines.push('- 无明显格局');
    lines.push('');
    lines.push('【元素与模式】');
    lines.push(elementLine(chart));
    lines.push('');
    lines.push('说明：本工具只做天文历算与相位/宫位计算，不构成科学预测；占星是一套自我理解的符号语言，仅供反思参考。');
    return lines.join('\n');
  }

  /* ================= 人物库（与六爻/择日互通） ================= */

  var PEOPLE_KEY = 'fy_people_v1';
  var PEOPLE_DEL_KEY = 'fy_people_del_v1';

  function loadPeople() {
    try {
      var raw = localStorage.getItem(PEOPLE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function savePeople(list) {
    try { localStorage.setItem(PEOPLE_KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }

  function loadTombstones() {
    try {
      var raw = localStorage.getItem(PEOPLE_DEL_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveTombstones(list) {
    try { localStorage.setItem(PEOPLE_DEL_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function newPersonId() {
    try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function normalizePerson(p) {
    p = p && typeof p === 'object' ? p : {};
    return {
      id: typeof p.id === 'string' && p.id ? p.id : newPersonId(),
      name: String(p.name || '').trim().slice(0, 30),
      gender: ['男', '女', '不便透露', '保密'].indexOf(p.gender) >= 0 ? p.gender : '不便透露',
      birthRaw: String(p.birthRaw || '').slice(0, 40),
      birthTime: typeof p.birthTime === 'number' && isFinite(p.birthTime) ? p.birthTime : null,
      birthYearOnly: !!p.birthYearOnly,
      birthCalendar: p.birthCalendar === '农历' ? '农历' : '公历',
      birthLeap: !!p.birthLeap,
      relation: String(p.relation || '').slice(0, 100),
      city: String(p.city || '').slice(0, 30),
      residence: String(p.residence || '').slice(0, 30),
      tzOffset: typeof p.tzOffset === 'number' && isFinite(p.tzOffset) ? p.tzOffset : null,
      dst: p.dst === 'yes' || p.dst === 'unsure' ? p.dst : 'no',
      lat: typeof p.lat === 'number' && isFinite(p.lat) ? p.lat : null,
      lon: typeof p.lon === 'number' && isFinite(p.lon) ? p.lon : null,
      createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
      updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now()
    };
  }

  // 把人物档案的出生信息转成星盘表单可用的阳历日期/时间
  function personToBirth(p) {
    if (!p) return null;
    var raw = String(p.birthRaw || '').trim();
    if (!raw) return null;
    var parsed = parseBirthRaw(raw);
    if (!parsed) return null;
    if (parsed.yearOnly) return { date: parsed.y + '-01-01', time: '', yearOnly: true, approxDate: true };
    var y = parsed.y, mo = parsed.mo, d = parsed.d, h = parsed.h, mi = parsed.mi;
    if (p.birthCalendar === '农历') {
      try {
        var lm = p.birthLeap ? -mo : mo;
        var solar = Lunar.fromYmdHms(y, lm, d, h, mi, 0).getSolar();
        y = solar.getYear(); mo = solar.getMonth(); d = solar.getDay();
      } catch (e) { return null; }
    }
    return { date: y + '-' + pad2(mo) + '-' + pad2(d), time: pad2(h) + ':' + pad2(mi), yearOnly: false };
  }

  function parseBirthRaw(input) {
    if (input == null) return null;
    var s = String(input).trim();
    if (!s) return null;
    s = s.replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
    s = s.replace(/[：]/g, ':').replace(/[．。]/g, '.').replace(/[／]/g, '/').replace(/[－—]/g, '-');
    function build(y, mo, d, h, mi) {
      if (!(y >= 1900 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && h >= 0 && h <= 23 && mi >= 0 && mi <= 59)) return null;
      var dt = new Date(Date.UTC(y, mo - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== mo || dt.getUTCDate() !== d) return null;
      return { y: y, mo: mo, d: d, h: h, mi: mi, yearOnly: false };
    }
    if (/^\d+$/.test(s)) {
      var n = s.length, y, mo, d, h, mi;
      if (n === 4) {
        y = parseInt(s, 10);
        if (y < 1900 || y > 2100) return null;
        return { y: y, mo: 1, d: 1, h: 0, mi: 0, yearOnly: true };
      }
      if (n === 6) { y = 2000 + parseInt(s.slice(0, 2), 10); mo = parseInt(s.slice(2, 4), 10); d = parseInt(s.slice(4, 6), 10); h = 0; mi = 0; }
      else if (n === 8) {
        var f4 = parseInt(s.slice(0, 4), 10);
        if (f4 >= 1900 && f4 <= 2100) { y = f4; mo = parseInt(s.slice(4, 6), 10); d = parseInt(s.slice(6, 8), 10); h = 0; mi = 0; }
        else { y = 2000 + parseInt(s.slice(0, 2), 10); mo = parseInt(s.slice(2, 4), 10); d = parseInt(s.slice(4, 6), 10); h = parseInt(s.slice(6, 8), 10); mi = 0; }
      } else if (n === 10) {
        var g4 = parseInt(s.slice(0, 4), 10);
        if (g4 >= 1900 && g4 <= 2100) { y = g4; mo = parseInt(s.slice(4, 6), 10); d = parseInt(s.slice(6, 8), 10); h = parseInt(s.slice(8, 10), 10); mi = 0; }
        else { y = 2000 + parseInt(s.slice(0, 2), 10); mo = parseInt(s.slice(2, 4), 10); d = parseInt(s.slice(4, 6), 10); h = parseInt(s.slice(6, 8), 10); mi = parseInt(s.slice(8, 10), 10); }
      } else if (n === 12 || n === 14) {
        y = parseInt(s.slice(0, 4), 10); mo = parseInt(s.slice(4, 6), 10); d = parseInt(s.slice(6, 8), 10); h = parseInt(s.slice(8, 10), 10); mi = parseInt(s.slice(10, 12), 10);
      } else return null;
      return build(y, mo, d, h, mi);
    }
    var m = s.match(/^(\d{2,4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*[日号]?(?:[\sT]*(\d{1,2})\s*[:时点]\s*(\d{1,2})\s*分?)?$/);
    if (m) {
      var yy = parseInt(m[1], 10);
      if (m[1].length === 2) yy = 2000 + yy;
      return build(yy, parseInt(m[2], 10), parseInt(m[3], 10), m[4] != null ? parseInt(m[4], 10) : 0, m[5] != null ? parseInt(m[5], 10) : 0);
    }
    return null;
  }

  var api = {
    BODIES: BODIES,
    BODY_NAME: BODY_NAME,
    SIGNS: SIGNS,
    SIGN_EN: SIGN_EN,
    SIGN_ELEMENT: SIGN_ELEMENT,
    SIGN_MODALITY: SIGN_MODALITY,
    ELEMENTS: ELEMENTS,
    MODALITIES: MODALITIES,
    ASPECT_DEFS: ASPECT_DEFS,
    TOPICS: TOPICS,
    TZ_OPTIONS: TZ_OPTIONS,
    CITIES: CITIES,
    CN_DST: CN_DST,
    PEOPLE_KEY: PEOPLE_KEY,
    PEOPLE_DEL_KEY: PEOPLE_DEL_KEY,
    getCity: getCity,
    tzLabel: tzLabel,
    dstWindow: dstWindow,
    parseYmd: parseYmd,
    parseHM: parseHM,
    parseBirthRaw: parseBirthRaw,
    personToBirth: personToBirth,
    normalizePerson: normalizePerson,
    loadPeople: loadPeople,
    savePeople: savePeople,
    loadTombstones: loadTombstones,
    saveTombstones: saveTombstones,
    computeChart: computeChart,
    buildPrompt: buildPrompt,
    buildReport: buildReport,
    summaryOf: summaryOf,
    pointLine: pointLine,
    aspectLine: aspectLine,
    patternLines: patternLines,
    elementLine: elementLine,
    timeNoteLines: timeNoteLines,
    fmtDeg: fmtDeg,
    fmtOrb: fmtOrb
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XPCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
