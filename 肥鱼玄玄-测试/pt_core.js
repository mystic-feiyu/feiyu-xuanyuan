// 肥鱼玄玄 · 提示词工具核心（东玄 / 西玄 / 中西合参 23 个提示词工具 + 排盘数据）
(function (root) {
  'use strict';

  var Solar, Lunar, LunarUtil;
  if (typeof root.Solar !== 'undefined') { Solar = root.Solar; Lunar = root.Lunar; LunarUtil = root.LunarUtil; }
  else if (typeof require !== 'undefined') { var lj = require('./node_modules/lunar-javascript/index.js'); Solar = lj.Solar; Lunar = lj.Lunar; LunarUtil = lj.LunarUtil; }
  var Astro = root.Astro || (typeof require !== 'undefined' ? require('./astro.js') : null);
  var XP = root.XPCore || (typeof require !== 'undefined' ? require('./xp_core.js') : null);

  function pad2(n) { return String(n).padStart(2, '0'); }
  function norm360(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function norm180(x) { x = x % 360; if (x > 180) x -= 360; if (x < -180) x += 360; return x; }
  function join(arr) { return arr.filter(function (x) { return x != null && x !== ''; }).join('；'); }

  /* ================= 基础表 ================= */

  var TRIGRAMS = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];
  var TRIGRAM_BITS = [[1, 1, 1], [1, 1, 0], [1, 0, 1], [1, 0, 0], [0, 1, 1], [0, 1, 0], [0, 0, 1], [0, 0, 0]];
  var TRIGRAM_WX = ['金', '金', '火', '木', '木', '水', '土', '土'];
  var TRIGRAM_NATURE = ['天', '泽', '火', '雷', '风', '水', '山', '地'];
  var HEX_NAMES = [
    ['乾为天', '天泽履', '天火同人', '天雷无妄', '天风姤', '天水讼', '天山遁', '天地否'],
    ['泽天夬', '兑为泽', '泽火革', '泽雷随', '泽风大过', '泽水困', '泽山咸', '泽地萃'],
    ['火天大有', '火泽睽', '离为火', '火雷噬嗑', '火风鼎', '火水未济', '火山旅', '火地晋'],
    ['雷天大壮', '雷泽归妹', '雷火丰', '震为雷', '雷风恒', '雷水解', '雷山小过', '雷地豫'],
    ['风天小畜', '风泽中孚', '风火家人', '风雷益', '巽为风', '风水涣', '风山渐', '风地观'],
    ['水天需', '水泽节', '水火既济', '水雷屯', '水风井', '坎为水', '水山蹇', '水地比'],
    ['山天大畜', '山泽损', '山火贲', '山雷颐', '山风蛊', '山水蒙', '艮为山', '山地剥'],
    ['地天泰', '地泽临', '地火明夷', '地雷复', '地风升', '地水师', '地山谦', '坤为地']
  ];

  var XLR = [
    { name: '大安', wx: '木', dir: '东', attr: '安稳、守成、事情按部就班' },
    { name: '留连', wx: '土', dir: '南', attr: '拖延、纠缠、需要等待' },
    { name: '速喜', wx: '火', dir: '南', attr: '快速、喜讯、进展顺利' },
    { name: '赤口', wx: '金', dir: '西', attr: '口舌、争执、注意沟通' },
    { name: '小吉', wx: '水', dir: '北', attr: '小有收获、贵人相助' },
    { name: '空亡', wx: '土', dir: '中', attr: '落空、不确定、宜缓' }
  ];

  var TAROT_MAJOR = ['愚者', '魔术师', '女祭司', '皇后', '皇帝', '教皇', '恋人', '战车', '力量', '隐士', '命运之轮', '正义', '倒吊人', '死神', '节制', '恶魔', '高塔', '星星', '月亮', '太阳', '审判', '世界'];
  var TAROT_SUITS = ['权杖', '圣杯', '宝剑', '星币'];
  var TAROT_RANKS = ['王牌', '二', '三', '四', '五', '六', '七', '八', '九', '十', '侍从', '骑士', '王后', '国王'];
  var TAROT_DECK = (function () {
    var d = TAROT_MAJOR.slice();
    TAROT_SUITS.forEach(function (s) { TAROT_RANKS.forEach(function (r) { d.push(s + r); }); });
    return d;
  })();

  var LENORMAND = ['骑士', '四叶草', '船', '房屋', '树', '云', '蛇', '棺材', '花束', '镰刀', '鞭子', '鸟', '孩子', '狐狸', '熊', '星', '鹳', '狗', '塔', '花园', '山', '路', '老鼠', '心', '戒指', '书', '信', '男人', '女人', '百合', '太阳', '月亮', '钥匙', '鱼', '锚', '十字'];

  var RUNES = ['菲胡 Fehu', '乌鲁兹 Uruz', '苏里萨兹 Thurisaz', '安苏兹 Ansuz', '莱多 Raidho', '肯纳兹 Kenaz', '吉布 Gebo', '乌纳 Wunjo', '哈加拉兹 Hagalaz', '奈达斯 Nauthiz', '伊萨 Isa', '耶拉 Jera', '艾瓦兹 Eihwaz', '佩尔索 Perthro', '阿尔吉兹 Algiz', '索维洛 Sowilo', '提瓦兹 Tiwaz', '贝卡诺 Berkano', '艾哈兹 Ehwaz', '曼纳兹 Mannaz', '拉古兹 Laguz', '英格瓦兹 Ingwaz', '达加兹 Dagaz', '奥萨拉 Othala'];

  var MAYAN_SEALS = ['红龙', '白风', '蓝夜', '黄种子', '红蛇', '白世界桥', '蓝手', '黄星星', '红月', '白狗', '蓝猴', '黄人', '红天行者', '白巫师', '蓝鹰', '黄战士', '红地球', '白镜子', '蓝风暴', '黄太阳'];
  var MAYAN_TONES = ['磁性', '月亮', '电力', '自我存在', '超频', '韵律', '共振', '银河', '太阳', '行星', '光谱', '水晶', '宇宙'];

  var DICE_PLANETS = ['太阳', '月亮', '水星', '金星', '火星', '木星', '土星', '天王星', '海王星', '冥王星'];
  var DICE_SIGNS = ['白羊', '金牛', '双子', '巨蟹', '狮子', '处女', '天秤', '天蝎', '射手', '摩羯', '水瓶', '双鱼'];
  var DICE_HOUSES = ['1 宫', '2 宫', '3 宫', '4 宫', '5 宫', '6 宫', '7 宫', '8 宫', '9 宫', '10 宫', '11 宫', '12 宫'];

  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(arr) { return arr[rnd(arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* ================= 八字 ================= */

  function parseBirth(v) {
    var p = XP.parseBirthRaw(v.birth);
    if (!p) return null;
    if (p.yearOnly) return null;
    return p;
  }

  function baziOf(v) {
    var p = parseBirth(v);
    if (!p) return { error: '请填写完整的出生时间（如 2001-04-23 04:50）' };
    var y = p.y, mo = p.mo, d = p.d, h = p.h, mi = p.mi;
    var notes = [];
    if (v.calendar === '农历') {
      try {
        var sl = Lunar.fromYmdHms(y, v.leap ? -mo : mo, d, h, mi, 0).getSolar();
        notes.push('农历 ' + p.y + '-' + pad2(p.mo) + '-' + pad2(p.d) + ' ' + pad2(p.h) + ':' + pad2(p.mi) + (v.leap ? '（闰月）' : '') + ' → 阳历 ' + sl.getYear() + '-' + pad2(sl.getMonth()) + '-' + pad2(sl.getDay()) + ' ' + pad2(sl.getHour()) + ':' + pad2(sl.getMinute()));
        y = sl.getYear(); mo = sl.getMonth(); d = sl.getDay(); h = sl.getHour(); mi = sl.getMinute();
      } catch (e) { return { error: '农历日期无效（该年无此闰月或该月无此日）' }; }
    }
    var tstText = '';
    var lon = (typeof v.lon === 'number' && isFinite(v.lon)) ? v.lon : null;
    if (lon != null) {
      var ms = Date.UTC(y, mo - 1, d, h, mi) - 8 * 3600000;
      var eot = Astro.equationOfTime(ms);
      var lonMin = (lon - 120) * 4;
      var diff = lonMin + eot;
      var tms = ms + lon * 240000 + eot * 60000;
      var td = new Date(tms);
      var ty = td.getUTCFullYear(), tmo = td.getUTCMonth() + 1, tdd = td.getUTCDate(), th = td.getUTCHours(), tmi = td.getUTCMinutes();
      tstText = '真太阳时：' + ty + '-' + pad2(tmo) + '-' + pad2(tdd) + ' ' + pad2(th) + ':' + pad2(tmi) + '（经度差 ' + (lonMin >= 0 ? '+' : '') + lonMin.toFixed(1) + ' 分 + 均时差 ' + (eot >= 0 ? '+' : '') + eot.toFixed(1) + ' 分 = ' + (diff >= 0 ? '+' : '') + diff.toFixed(1) + ' 分）';
      var shiBefore = Math.floor(((h + 1) % 24) / 2), shiAfter = Math.floor(((th + 1) % 24) / 2);
      if (shiBefore !== shiAfter) tstText += '；已跨时辰（钟表 ' + pad2(h) + ':' + pad2(mi) + ' → 真太阳时 ' + pad2(th) + ':' + pad2(tmi) + '）';
      y = ty; mo = tmo; d = tdd; h = th; mi = tmi;
    } else {
      tstText = '真太阳时：未提供出生地经度，按北京时间（UTC+8）排盘，未做真太阳时校正';
    }
    var solar = Solar.fromYmdHms(y, mo, d, h, mi, 0);
    var lunar = solar.getLunar();
    var ec = lunar.getEightChar();
    var pillars = [
      { name: '年柱', gz: ec.getYear(), gan: ec.getYearGan(), zhi: ec.getYearZhi(), hide: ec.getYearHideGan(), ssGan: ec.getYearShiShenGan(), ssZhi: ec.getYearShiShenZhi(), nayin: ec.getYearNaYin(), xunkong: ec.getYearXunKong(), wuxing: ec.getYearWuXing(), dishi: ec.getYearDiShi() },
      { name: '月柱', gz: ec.getMonth(), gan: ec.getMonthGan(), zhi: ec.getMonthZhi(), hide: ec.getMonthHideGan(), ssGan: ec.getMonthShiShenGan(), ssZhi: ec.getMonthShiShenZhi(), nayin: ec.getMonthNaYin(), xunkong: ec.getMonthXunKong(), wuxing: ec.getMonthWuXing(), dishi: ec.getMonthDiShi() },
      { name: '日柱', gz: ec.getDay(), gan: ec.getDayGan(), zhi: ec.getDayZhi(), hide: ec.getDayHideGan(), ssGan: ec.getDayShiShenGan(), ssZhi: ec.getDayShiShenZhi(), nayin: ec.getDayNaYin(), xunkong: ec.getDayXunKong(), wuxing: ec.getDayWuXing(), dishi: ec.getDayDiShi() },
      { name: '时柱', gz: ec.getTime(), gan: ec.getTimeGan(), zhi: ec.getTimeZhi(), hide: ec.getTimeHideGan(), ssGan: ec.getTimeShiShenGan(), ssZhi: ec.getTimeShiShenZhi(), nayin: ec.getTimeNaYin(), xunkong: ec.getTimeXunKong(), wuxing: ec.getTimeWuXing(), dishi: ec.getTimeDiShi() }
    ];
    var wxCount = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
    pillars.forEach(function (pl) {
      var g = LunarUtil.WU_XING_GAN[pl.gan], z = LunarUtil.WU_XING_ZHI[pl.zhi];
      if (g) wxCount[g]++;
      if (z) wxCount[z]++;
    });
    var genderInt = v.gender === '女' ? 0 : 1;
    var yun = ec.getYun(genderInt);
    var dayun = [];
    var dy = yun.getDaYun();
    for (var i = 0; i < dy.length; i++) {
      var gz = dy[i].getGanZhi();
      if (!gz) continue;
      dayun.push({ gz: gz, startYear: dy[i].getStartYear(), endYear: dy[i].getEndYear(), startAge: dy[i].getStartAge(), endAge: dy[i].getEndAge() });
    }
    var liunian = [];
    var nowY = new Date().getFullYear();
    for (var yy = nowY; yy < nowY + 6; yy++) {
      var ln = Solar.fromYmd(yy, 7, 1).getLunar().getYearInGanZhiByLiChun();
      liunian.push({ year: yy, gz: ln });
    }
    return {
      solarText: y + '-' + pad2(mo) + '-' + pad2(d) + ' ' + pad2(h) + ':' + pad2(mi),
      lunarText: lunar.getYear() + '年' + lunar.getMonthInChinese() + '月' + lunar.getDayInChinese(),
      shengXiao: lunar.getYearShengXiaoByLiChun(),
      tstText: tstText,
      notes: notes,
      pillars: pillars,
      dayGan: ec.getDayGan(),
      dayZhi: ec.getDayZhi(),
      dayMaster: ec.getDayGan() + ec.getDayZhi(),
      wxCount: wxCount,
      yun: { startYear: yun.getStartYear(), startMonth: yun.getStartMonth(), startDay: yun.getStartDay(), forward: yun.isForward(), dayun: dayun },
      liunian: liunian,
      taiYuan: ec.getTaiYuan(),
      mingGong: ec.getMingGong(),
      shenGong: ec.getShenGong(),
      prevJieQi: lunar.getPrevJieQi().getName() + ' ' + lunar.getPrevJieQi().getSolar().toYmdHms(),
      nextJieQi: lunar.getNextJieQi().getName() + ' ' + lunar.getNextJieQi().getSolar().toYmdHms()
    };
  }

  function baziDataText(b) {
    var lines = [];
    lines.push('公历：' + b.solarText + '；农历：' + b.lunarText + '；生肖：' + b.shengXiao);
    if (b.notes.length) lines.push(b.notes.join('；'));
    lines.push(b.tstText);
    lines.push('四柱：' + b.pillars.map(function (p) { return p.gz; }).join(' '));
    lines.push('日主：' + b.dayGan + '（' + b.dayMaster + '）');
    b.pillars.forEach(function (p) {
      lines.push(p.name + ' ' + p.gz + '：天干十神 ' + p.ssGan + '；地支藏干 ' + p.hide.join('、') + '（' + p.ssZhi.join('、') + '）；纳音 ' + p.nayin + '；旬空 ' + p.xunkong + '；地势 ' + p.dishi);
    });
    lines.push('五行统计（天干+地支）：木 ' + b.wxCount['木'] + ' · 火 ' + b.wxCount['火'] + ' · 土 ' + b.wxCount['土'] + ' · 金 ' + b.wxCount['金'] + ' · 水 ' + b.wxCount['水']);
    lines.push('大运：' + (b.yun.forward ? '顺行' : '逆行') + '，出生后 ' + b.yun.startYear + ' 年 ' + b.yun.startMonth + ' 个月 ' + b.yun.startDay + ' 天起运');
    lines.push('大运序列：' + b.yun.dayun.map(function (d) { return d.gz + '（' + d.startYear + '–' + d.endYear + '，' + d.startAge + '–' + d.endAge + ' 岁）'; }).join('；'));
    lines.push('未来流年：' + b.liunian.map(function (l) { return l.year + ' ' + l.gz; }).join('；'));
    lines.push('胎元 ' + b.taiYuan + '；命宫 ' + b.mingGong + '；身宫 ' + b.shenGong);
    lines.push('节气：上一节气 ' + b.prevJieQi + '；下一节气 ' + b.nextJieQi);
    return lines.join('\n');
  }

  var SHI_SHEN_ORDER = ['比肩', '劫财', '食神', '伤官', '偏财', '正财', '七杀', '正官', '偏印', '正印'];
  var GAN_WX = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  var GAN_YINYANG = { 甲: 1, 乙: 0, 丙: 1, 丁: 0, 戊: 1, 己: 0, 庚: 1, 辛: 0, 壬: 1, 癸: 0 };
  var WX_KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  var WX_SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };

  function shiShenOf(dayGan, otherGan) {
    var a = GAN_WX[dayGan], b = GAN_WX[otherGan];
    var same = GAN_YINYANG[dayGan] === GAN_YINYANG[otherGan];
    if (a === b) return same ? '比肩' : '劫财';
    if (WX_SHENG[a] === b) return same ? '食神' : '伤官';
    if (WX_KE[a] === b) return same ? '偏财' : '正财';
    if (WX_KE[b] === a) return same ? '七杀' : '正官';
    if (WX_SHENG[b] === a) return same ? '偏印' : '正印';
    return '';
  }

  var ZHI_LIUHE = { 子: '丑', 丑: '子', 寅: '亥', 亥: '寅', 卯: '戌', 戌: '卯', 辰: '酉', 酉: '辰', 巳: '申', 申: '巳', 午: '未', 未: '午' };
  var ZHI_CHONG = { 子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅', 卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳' };
  var ZHI_HAI = { 子: '未', 未: '子', 丑: '午', 午: '丑', 寅: '巳', 巳: '寅', 卯: '辰', 辰: '卯', 申: '亥', 亥: '申', 酉: '戌', 戌: '酉' };
  var ZHI_XING = { 子: '卯', 卯: '子', 寅: '巳', 巳: '申', 申: '寅', 丑: '戌', 戌: '未', 未: '丑', 辰: '辰', 午: '午', 酉: '酉', 亥: '亥' };
  var SANHE = [['申', '子', '辰', '水'], ['亥', '卯', '未', '木'], ['寅', '午', '戌', '火'], ['巳', '酉', '丑', '金']];
  var LIUHE_PAIR = [['子', '丑', '土'], ['寅', '亥', '木'], ['卯', '戌', '火'], ['辰', '酉', '金'], ['巳', '申', '水'], ['午', '未', '土']];

  function zhiRelation(a, b) {
    var out = [];
    if (ZHI_LIUHE[a] === b) out.push('六合');
    if (ZHI_CHONG[a] === b) out.push('相冲');
    if (ZHI_HAI[a] === b) out.push('相害');
    if (ZHI_XING[a] === b) out.push('相刑');
    for (var i = 0; i < SANHE.length; i++) if (SANHE[i].indexOf(a) >= 0 && SANHE[i].indexOf(b) >= 0 && a !== b) out.push('三合' + SANHE[i][3] + '局');
    return out;
  }

  /* ================= 星盘数据 ================= */

  function chartOf(v) {
    var opts = { name: v.name || '', gender: v.gender || '', date: v.date, time: v.time || '', timeAccuracy: v.timeAccuracy || 'exact', tzOffset: typeof v.tzOffset === 'number' ? v.tzOffset : 8, dst: v.dst || 'no', city: v.city || '', lat: typeof v.lat === 'number' ? v.lat : null, lon: typeof v.lon === 'number' ? v.lon : null, topics: v.topics || [] };
    return XP.computeChart(opts);
  }

  function chartDataText(c) {
    if (!c || c.error) return '（星盘计算失败：' + (c && c.error ? c.error : '未知错误') + '）';
    var lines = [];
    lines.push('出生：阳历 ' + c.localText + '（' + c.tzLabel + '，夏令时：' + (c.dst === 'yes' ? '是' : c.dst === 'unsure' ? '不确定' : '否') + '）；出生地：' + (c.city || '未填') + (c.hasGeo ? '（北纬 ' + c.lat.toFixed(2) + '°，东经 ' + c.lon.toFixed(2) + '°）' : '（未提供经纬度）'));
    if (c.tst) lines.push('真太阳时：' + c.tst.text);
    lines.push('宫位制：' + (c.houses ? c.houses.system : '未计算'));
    lines.push('行星：' + c.points.map(function (p) { return p.name + ' ' + p.sign + ' ' + p.degText + (p.house ? ' 第' + p.house + '宫' : '') + (p.retro ? '（逆）' : ''); }).join('；'));
    lines.push('北交点 ' + c.node.sign + ' ' + c.node.degText + (c.node.house ? ' 第' + c.node.house + '宫' : '') + '；南交点 ' + c.southNode.sign + ' ' + c.southNode.degText + (c.southNode.house ? ' 第' + c.southNode.house + '宫' : ''));
    if (c.asc) lines.push('上升 ' + c.asc.sign + ' ' + c.asc.degText + '；中天 ' + c.mc.sign + ' ' + c.mc.degText);
    lines.push('主要相位：' + (c.aspects.length ? c.aspects.map(function (a) { return XP.aspectLine(a, c); }).join('；') : '无'));
    lines.push('格局：' + (XP.patternLines(c).join('；') || '无明显格局'));
    lines.push('元素与模式：' + XP.elementLine(c));
    return lines.join('\n');
  }

  /* ================= 各工具计算 ================= */

  function computeMeihua(v) {
    var basis = v.basis || '当前时间';
    var upper, lower, moving, basisText;
    if (basis === '三个数字') {
      var nums = String(v.numbers || '').split(/[^0-9]+/).filter(function (x) { return x !== ''; }).map(function (x) { return parseInt(x, 10); });
      if (nums.length < 3) return { error: '请填写三个数字（如 3 7 5）' };
      var a = nums[0], b = nums[1], c = nums[2];
      upper = ((a % 8) || 8); lower = ((b % 8) || 8); moving = ((c % 6) || 6);
      basisText = '数字起卦：上卦 ' + a + ' → ' + upper + '，下卦 ' + b + ' → ' + lower + '，动爻 ' + c + ' → 第 ' + moving + ' 爻';
    } else if (basis === '字数') {
      var t = String(v.text || '').trim();
      if (!t) return { error: '请填写用于起卦的文字' };
      var n = t.length;
      upper = ((n % 8) || 8); lower = (((n + 1) % 8) || 8); moving = ((n % 6) || 6);
      basisText = '字数起卦：共 ' + n + ' 字';
    } else if (basis === '外应') {
      var e = String(v.text || '').trim();
      if (!e) return { error: '请描述外应现象' };
      var sum = 0;
      for (var i = 0; i < e.length; i++) sum += e.charCodeAt(i);
      upper = ((sum % 8) || 8); lower = (((sum + e.length) % 8) || 8); moving = ((sum % 6) || 6);
      basisText = '外应起卦：' + e;
    } else {
      var now = new Date();
      var lunar = Solar.fromYmdHms(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), 0).getLunar();
      var yz = lunar.getYearZhiIndex() + 1;
      var mo = Math.abs(lunar.getMonth());
      var dd = lunar.getDay();
      var hz = lunar.getTimeZhiIndex() + 1;
      upper = (((yz + mo + dd) % 8) || 8);
      lower = (((yz + mo + dd + hz) % 8) || 8);
      moving = (((yz + mo + dd + hz) % 6) || 6);
      basisText = '时间起卦：农历 ' + lunar.getYear() + '年' + lunar.getMonthInChinese() + '月' + lunar.getDayInChinese() + ' ' + lunar.getTimeZhi() + '时（年支数 ' + yz + ' + 月 ' + mo + ' + 日 ' + dd + ' + 时支数 ' + hz + '）';
    }
    var bits = TRIGRAM_BITS[lower - 1].concat(TRIGRAM_BITS[upper - 1]);
    var ben = HEX_NAMES[upper - 1][lower - 1];
    var huLowerBits = [bits[1], bits[2], bits[3]];
    var huUpperBits = [bits[2], bits[3], bits[4]];
    function trigramOf(b3) { for (var k = 0; k < 8; k++) if (TRIGRAM_BITS[k][0] === b3[0] && TRIGRAM_BITS[k][1] === b3[1] && TRIGRAM_BITS[k][2] === b3[2]) return k + 1; return 1; }
    var huLower = trigramOf(huLowerBits), huUpper = trigramOf(huUpperBits);
    var hu = HEX_NAMES[huUpper - 1][huLower - 1];
    var bianBits = bits.slice();
    bianBits[moving - 1] = bianBits[moving - 1] ? 0 : 1;
    var bianLower = trigramOf(bianBits.slice(0, 3)), bianUpper = trigramOf(bianBits.slice(3, 6));
    var bian = HEX_NAMES[bianUpper - 1][bianLower - 1];
    var ti, yong, tiWx, yongWx;
    if (moving <= 3) { yong = lower; ti = upper; } else { yong = upper; ti = lower; }
    tiWx = TRIGRAM_WX[ti - 1]; yongWx = TRIGRAM_WX[yong - 1];
    var rel;
    if (tiWx === yongWx) rel = '体用比和（同五行）';
    else if (WX_SHENG[yongWx] === tiWx) rel = '用生体（' + yongWx + '生' + tiWx + '），有利';
    else if (WX_SHENG[tiWx] === yongWx) rel = '体生用（' + tiWx + '生' + yongWx + '），泄气';
    else if (WX_KE[yongWx] === tiWx) rel = '用克体（' + yongWx + '克' + tiWx + '），受制';
    else if (WX_KE[tiWx] === yongWx) rel = '体克用（' + tiWx + '克' + yongWx + '），可控';
    else rel = '体用关系平和';
    return {
      text: [
        basisText,
        '上卦：' + TRIGRAMS[upper - 1] + '（' + TRIGRAM_NATURE[upper - 1] + '，' + TRIGRAM_WX[upper - 1] + '）；下卦：' + TRIGRAMS[lower - 1] + '（' + TRIGRAM_NATURE[lower - 1] + '，' + TRIGRAM_WX[lower - 1] + '）；动爻：第 ' + moving + ' 爻',
        '本卦：' + ben + '；互卦：' + hu + '；变卦：' + bian,
        '体卦：' + TRIGRAMS[ti - 1] + '（' + tiWx + '）；用卦：' + TRIGRAMS[yong - 1] + '（' + yongWx + '）；体用生克：' + rel
      ].join('\n')
    };
  }

  function computeXiaoliuren(v) {
    var basis = v.basis || '当前时间';
    var idx, detail;
    if (basis === '三个数字') {
      var nums = String(v.numbers || '').split(/[^0-9]+/).filter(function (x) { return x !== ''; }).map(function (x) { return parseInt(x, 10); });
      if (nums.length < 3) return { error: '请填写三个数字（如 3 7 5）' };
      idx = ((nums[0] - 1) + (nums[1] - 1) + (nums[2] - 1)) % 6;
      if (idx < 0) idx += 6;
      detail = '数字起课：' + nums.slice(0, 3).join('、') + ' → 落宫 ' + XLR[idx].name;
    } else {
      var now = new Date();
      var lunar = Solar.fromYmdHms(now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), 0).getLunar();
      var mo = Math.abs(lunar.getMonth());
      var dd = lunar.getDay();
      var hz = lunar.getTimeZhiIndex() + 1;
      idx = ((mo - 1) + (dd - 1) + (hz - 1)) % 6;
      detail = '时间起课：农历 ' + lunar.getMonthInChinese() + '月' + lunar.getDayInChinese() + ' ' + lunar.getTimeZhi() + '时（月 ' + mo + '、日 ' + dd + '、时支序 ' + hz + '）→ 落宫 ' + XLR[idx].name;
    }
    var p = XLR[idx];
    return { text: [detail, '落宫：' + p.name + '（五行 ' + p.wx + '，方位 ' + p.dir + '，属性：' + p.attr + '）'].join('\n') };
  }

  function computeDice(v) {
    var face = String(v.face || '').trim();
    if (face) return { text: '骰面（用户提供）：' + face };
    var p = pick(DICE_PLANETS), s = pick(DICE_SIGNS), h = pick(DICE_HOUSES);
    return { text: '骰面（工具随机模拟，非真实掷骰）：' + p + ' + ' + s + ' + ' + h };
  }

  function computeTarot(v, n) {
    var given = String(v.cards || '').trim();
    if (given) return { text: '抽牌（用户提供）：' + given };
    var deck = shuffle(TAROT_DECK);
    var out = [];
    for (var i = 0; i < n; i++) out.push('位置 ' + (i + 1) + '：' + deck[i] + ' ' + (rnd(2) ? '正位' : '逆位'));
    return { text: '抽牌（工具随机模拟，非真实抽牌）：' + out.join('；') };
  }

  function computeLenormand(v, n) {
    var given = String(v.cards || '').trim();
    if (given) return { text: '抽牌（用户提供）：' + given };
    var deck = shuffle(LENORMAND);
    return { text: '抽牌（工具随机模拟，非真实抽牌）：' + deck.slice(0, n).join('、') };
  }

  function computeRunes(v, n) {
    var given = String(v.cards || '').trim();
    if (given) return { text: '抽符（用户提供）：' + given };
    var deck = shuffle(RUNES);
    var out = [];
    for (var i = 0; i < n; i++) out.push('第 ' + (i + 1) + ' 符：' + deck[i] + ' ' + (rnd(2) ? '正位' : '逆位'));
    return { text: '抽符（工具随机模拟，非真实抽符）：' + out.join('；') };
  }

  function reduceNum(n, keepMaster) {
    while (n > 9) {
      if (keepMaster && (n === 11 || n === 22 || n === 33)) return n;
      var s = 0; var t = String(n);
      for (var i = 0; i < t.length; i++) s += parseInt(t.charAt(i), 10);
      n = s;
    }
    return n;
  }

  function letterValue(ch) {
    var c = ch.toUpperCase();
    if (c < 'A' || c > 'Z') return 0;
    return ((c.charCodeAt(0) - 65) % 9) + 1;
  }

  function computeNumerology(v) {
    var p = XP.parseYmd(v.date);
    if (!p) return { error: '请填写出生日期' };
    var ds = '' + p.y + pad2(p.mo) + pad2(p.d);
    var sum = 0;
    for (var i = 0; i < ds.length; i++) sum += parseInt(ds.charAt(i), 10);
    var life = reduceNum(sum, true);
    var birthday = reduceNum(p.d, true);
    var lines = [];
    lines.push('出生日期：' + p.y + '-' + pad2(p.mo) + '-' + pad2(p.d) + '（数字和 ' + sum + '）');
    lines.push('生命道路数：' + life + '；生日数：' + birthday);
    var name = String(v.name || '').trim();
    if (name && /^[A-Za-z\s'.-]+$/.test(name)) {
      var letters = name.replace(/[^A-Za-z]/g, '').toUpperCase();
      var total = 0, vowels = 0, cons = 0;
      for (var k = 0; k < letters.length; k++) {
        var val = letterValue(letters.charAt(k));
        total += val;
        if ('AEIOU'.indexOf(letters.charAt(k)) >= 0) vowels += val; else cons += val;
      }
      var expr = reduceNum(total, true), soul = reduceNum(vowels, true), pers = reduceNum(cons, true);
      var nowY = new Date().getFullYear();
      var py = reduceNum(reduceNum(nowY) + reduceNum(p.mo) + reduceNum(p.d), true);
      lines.push('姓名（拉丁字母）：' + name + ' → 字母值合计 ' + total);
      lines.push('表达数：' + expr + '；灵魂数（元音）：' + soul + '；人格数（辅音）：' + pers);
      lines.push('成熟数：' + reduceNum(expr + life, true) + '；个人年数（' + nowY + ' 年）：' + py);
    } else if (name) {
      lines.push('姓名：' + name + '（中文姓名请按拼音字母或康熙笔画由 AI 分别计算，工具只计算了出生日期数字）');
    }
    return { text: lines.join('\n') };
  }

  function computeMayan(v) {
    var p = XP.parseYmd(v.date);
    if (!p) return { error: '请填写出生日期（阳历）' };
    var base = Date.UTC(1987, 6, 26);
    var days = Math.floor((Date.UTC(p.y, p.mo - 1, p.d) - base) / 86400000);
    var kin = ((days + 34 - 1) % 260 + 260) % 260 + 1;
    var tone = ((kin - 1) % 13) + 1;
    var seal = ((kin - 1) % 20) + 1;
    var wave = Math.floor((kin - 1) / 13) + 1;
    return {
      text: [
        '出生日期（阳历）：' + p.y + '-' + pad2(p.mo) + '-' + pad2(p.d) + '（基准日 1987-07-26 = Kin 34，Dreamspell 体系）',
        'Kin ' + kin + '：' + MAYAN_TONES[tone - 1] + '的' + MAYAN_SEALS[seal - 1],
        '太阳图腾：' + MAYAN_SEALS[seal - 1] + '（第 ' + seal + ' 个）；银河调性：' + MAYAN_TONES[tone - 1] + '（第 ' + tone + ' 调性）；波符：第 ' + wave + ' 波符'
      ].join('\n')
    };
  }

  function computeSynastry(v) {
    var a = chartOf({ name: 'A', gender: v.genderA, date: v.dateA, time: v.timeA, city: v.cityA, tzOffset: typeof v.tzA === 'number' ? v.tzA : 8, dst: v.dstA || 'no' });
    var b = chartOf({ name: 'B', gender: v.genderB, date: v.dateB, time: v.timeB, city: v.cityB, tzOffset: typeof v.tzB === 'number' ? v.tzB : 8, dst: v.dstB || 'no' });
    if (a.error) return { error: 'A 的出生信息有误：' + a.error };
    if (b.error) return { error: 'B 的出生信息有误：' + b.error };
    var lines = [];
    lines.push('【A 的星盘】');
    lines.push(chartDataText(a));
    lines.push('');
    lines.push('【B 的星盘】');
    lines.push(chartDataText(b));
    lines.push('');
    lines.push('【比较盘：A 行星 × B 行星的主要相位（容许度 ≤ 6°，合/冲/刑/三合/六合）】');
    var cross = [];
    a.points.forEach(function (pa) {
      b.points.forEach(function (pb) {
        var asp = null;
        var defs = [[0, '合相'], [60, '六合'], [90, '刑相'], [120, '三合'], [180, '冲相']];
        var d = Math.abs(norm180(pa.lon - pb.lon));
        for (var i = 0; i < defs.length; i++) {
          var orb = Math.abs(d - defs[i][0]);
          if (orb <= 6) { asp = { name: defs[i][1], orb: orb }; break; }
        }
        if (asp) cross.push('A ' + pa.name + ' ' + asp.name + ' B ' + pb.name + '（' + asp.orb.toFixed(1) + '°）');
      });
    });
    lines.push(cross.length ? cross.join('；') : '无明显跨盘相位');
    if (a.houses && b.houses) {
      lines.push('');
      lines.push('【宫位叠加】');
      lines.push('A 的行星落入 B 的宫位：' + a.points.map(function (p) { return p.name + '→B 第' + Astro.houseOf(p.lon, b.houses.cusps) + '宫'; }).join('；'));
      lines.push('B 的行星落入 A 的宫位：' + b.points.map(function (p) { return p.name + '→A 第' + Astro.houseOf(p.lon, a.houses.cusps) + '宫'; }).join('；'));
    }
    return { text: lines.join('\n') };
  }

  function computeTransit(v) {
    var c = chartOf({ name: v.name || '', gender: v.gender || '', date: v.date, time: v.time || '', city: v.city || '', tzOffset: typeof v.tzOffset === 'number' ? v.tzOffset : 8, dst: v.dst || 'no' });
    if (c.error) return { error: c.error };
    var lines = [];
    lines.push('【本命盘】');
    lines.push(chartDataText(c));
    lines.push('');
    var period = String(v.period || '').trim();
    var startMs = Date.now(), endMs = Date.now() + 180 * 86400000;
    var m = /(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/.exec(period);
    if (m) {
      startMs = Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
      var m2 = null, rest = period.slice(m.index + m[0].length);
      m2 = /(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/.exec(rest);
      if (m2) endMs = Date.UTC(parseInt(m2[1], 10), parseInt(m2[2], 10) - 1, parseInt(m2[3], 10));
      else endMs = startMs + 180 * 86400000;
    } else {
      var mm = /(\d+)\s*个?月/.exec(period);
      if (mm) endMs = startMs + parseInt(mm[1], 10) * 30 * 86400000;
      var yy = /(\d+)\s*年/.exec(period);
      if (yy) endMs = startMs + parseInt(yy[1], 10) * 365 * 86400000;
    }
    var samples = [startMs, startMs + (endMs - startMs) / 2, endMs];
    var outer = ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
    var natalKeys = ['sun', 'moon', 'mercury', 'venus', 'mars', 'asc', 'mc'];
    lines.push('【行运抽样（' + new Date(startMs).toISOString().slice(0, 10) + ' 至 ' + new Date(endMs).toISOString().slice(0, 10) + '）】');
    samples.forEach(function (ms) {
      var parts = [];
      outer.forEach(function (k) {
        var lon = norm360(Astro.bodyLongitude(k, ms));
        var si = XP.SIGNS[Math.floor(lon / 30) % 12];
        parts.push(XP.BODY_NAME[k] + ' ' + si + ' ' + XP.fmtDeg(lon % 30));
      });
      lines.push(new Date(ms).toISOString().slice(0, 10) + '：' + parts.join('；'));
      var hits = [];
      outer.forEach(function (k) {
        var lon = norm360(Astro.bodyLongitude(k, ms));
        natalKeys.forEach(function (nk) {
          var np = null;
          if (nk === 'asc') np = c.asc; else if (nk === 'mc') np = c.mc; else np = c.points.filter(function (p) { return p.key === nk; })[0];
          if (!np) return;
          var d = Math.abs(norm180(lon - np.lon));
          var defs = [[0, '合相'], [90, '刑相'], [120, '三合'], [180, '冲相']];
          for (var i = 0; i < defs.length; i++) {
            if (Math.abs(d - defs[i][0]) <= 2) { hits.push(XP.BODY_NAME[k] + ' ' + defs[i][1] + ' 本命' + np.name + '（' + Math.abs(d - defs[i][0]).toFixed(1) + '°）'); break; }
          }
        });
      });
      lines.push('  行运相位：' + (hits.length ? hits.join('；') : '无（容许度 2° 内）'));
    });
    var age = Math.floor((Date.now() - c.ms) / (365.2422 * 86400000));
    lines.push('当前年龄约 ' + age + ' 岁；土星回归约在 29 岁与 58 岁前后，木星约每 12 年回到本命位置。');
    return { text: lines.join('\n') };
  }

  /* ================= 工具定义 ================= */

  function opt(list) { return list; }

  var TOOLS = [
    {
      id: 'e1', cat: '东玄', code: 'E1', name: '八字排盘', sub: '子平八字 · 命局解读',
      desc: '输入性别、出生时间与出生地，工具排出四柱、藏干、十神、纳音、旬空、五行统计、大运与流年，并生成子平八字解读提示词。',
      fields: [
        { key: 'gender', label: '性别', type: 'seg', options: ['男', '女'], def: '男' },
        { key: 'birth', label: '出生时间', type: 'text', ph: '如 2001-04-23 04:50', def: '' },
        { key: 'calendar', label: '历法', type: 'seg', options: ['公历', '农历'], def: '公历' },
        { key: 'leap', label: '闰月', type: 'check', def: false, showIf: function (v) { return v.calendar === '农历'; } },
        { key: 'city', label: '出生地', type: 'text', ph: '如 陕西省商洛市山阳县', def: '' },
        { key: 'lon', label: '出生地经度（可选，用于真太阳时）', type: 'number', ph: '如 109.94', def: '' },
        { key: 'focus', label: '关注方向', type: 'chips', options: ['事业', '财运', '感情', '学业', '健康', '综合'], def: [] }
      ],
      compute: function (v) { var b = baziOf(v); if (b.error) return b; return { text: baziDataText(b) }; },
      prompt: function (v, data) {
        return [
          '你是一位严谨的子平八字命理师。请根据我提供的信息完成排盘与解读。',
          '',
          '我的信息：',
          '- 性别：' + (v.gender || '未填'),
          '- 出生时间：' + (v.birth || '未填') + '（' + (v.calendar || '公历') + (v.leap ? '闰月' : '') + '，北京时间）',
          '- 出生地：' + (v.city || '未填'),
          '- 关注方向：' + ((v.focus && v.focus.length) ? v.focus.join('、') : '综合'),
          '',
          '要求：',
          '1. 先做真太阳时校正并说明是否跨时辰；年柱以立春换年、月柱以节气换月。排出四柱、藏干、十神、纳音、旬空、大运起运时间与顺逆。',
          '2. 判断日主旺衰（得令/得地/得势）、月令格局，给出喜用神/忌神与依据；不同流派有分歧时并列说明。',
          '3. 分析五行分布、十神组合、刑冲合害；年柱看祖上/早年、月柱看父母兄弟与事业环境、日支看配偶、时柱看子女与晚年。',
          '4. 结合大运与未来 3–5 年流年，讲节奏：哪些年宜进攻、哪些年宜守，给可执行建议而非恐吓。',
          '5. 结尾注明：以上属传统命理文化推演，仅供参考，不替代医疗、法律、投资等专业意见。',
          '',
          '输出结构：结论摘要（5 行内）→ 命盘表 → 分项解读 → 大运流年 → 行动建议。语言平实，术语首次出现用一句话解释。',
          '',
          '【工具已排好的数据（供核对，可直接引用）】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'e2', cat: '东玄', code: 'E2', name: '八字合盘', sub: '关系匹配 · 双人合盘',
      desc: '输入两人的出生信息与关系类型，工具排出双方四柱、日主十神关系、五行互补、生肖与日支合冲，并生成合盘提示词。',
      fields: [
        { key: 'genderA', label: 'A 性别', type: 'seg', options: ['男', '女'], def: '男' },
        { key: 'birthA', label: 'A 出生时间', type: 'text', ph: '如 1990-05-12 08:30', def: '' },
        { key: 'cityA', label: 'A 出生地', type: 'text', ph: '如 北京', def: '' },
        { key: 'genderB', label: 'B 性别', type: 'seg', options: ['男', '女'], def: '女' },
        { key: 'birthB', label: 'B 出生时间', type: 'text', ph: '如 1992-08-08 20:00', def: '' },
        { key: 'cityB', label: 'B 出生地', type: 'text', ph: '如 上海', def: '' },
        { key: 'relation', label: '关系', type: 'seg', options: ['情侣', '夫妻', '暧昧', '合伙人', '亲子', '朋友'], def: '情侣' },
        { key: 'trouble', label: '当前困扰（一句话）', type: 'text', ph: '可不填', def: '' }
      ],
      compute: function (v) {
        var a = baziOf({ gender: v.genderA, birth: v.birthA, calendar: '公历', city: v.cityA });
        if (a.error) return { error: 'A：' + a.error };
        var b = baziOf({ gender: v.genderB, birth: v.birthB, calendar: '公历', city: v.cityB });
        if (b.error) return { error: 'B：' + b.error };
        var lines = [];
        lines.push('【A】' + baziDataText(a));
        lines.push('');
        lines.push('【B】' + baziDataText(b));
        lines.push('');
        lines.push('【合盘要点】');
        lines.push('A 日主 ' + a.dayGan + '（' + GAN_WX[a.dayGan] + '） × B 日主 ' + b.dayGan + '（' + GAN_WX[b.dayGan] + '）：A 看 B 为「' + shiShenOf(a.dayGan, b.dayGan) + '」，B 看 A 为「' + shiShenOf(b.dayGan, a.dayGan) + '」');
        lines.push('生肖：A ' + a.shengXiao + '（' + a.pillars[0].zhi + '） × B ' + b.shengXiao + '（' + b.pillars[0].zhi + '）：' + (zhiRelation(a.pillars[0].zhi, b.pillars[0].zhi).join('、') || '无合冲刑害'));
        lines.push('日支（婚姻宫）：A ' + a.dayZhi + ' × B ' + b.dayZhi + '：' + (zhiRelation(a.dayZhi, b.dayZhi).join('、') || '无合冲刑害'));
        lines.push('五行互补：A 木' + a.wxCount['木'] + '火' + a.wxCount['火'] + '土' + a.wxCount['土'] + '金' + a.wxCount['金'] + '水' + a.wxCount['水'] + '；B 木' + b.wxCount['木'] + '火' + b.wxCount['火'] + '土' + b.wxCount['土'] + '金' + b.wxCount['金'] + '水' + b.wxCount['水']);
        return { text: lines.join('\n') };
      },
      prompt: function (v, data) {
        return [
          '你是一位子平命理合盘师。请对比两人的八字，分析关系模式。',
          '',
          'A：' + (v.genderA || '') + ' / ' + (v.birthA || '未填') + ' / ' + (v.cityA || '未填'),
          'B：' + (v.genderB || '') + ' / ' + (v.birthB || '未填') + ' / ' + (v.cityB || '未填'),
          '关系：' + (v.relation || '未填'),
          '当前困扰：' + (v.trouble || '无'),
          '',
          '步骤：',
          '1. 两人各出简盘（四柱、日主、喜用神）。',
          '2. 五行互补：一方旺的是否正是另一方所需；日主十神关系（对方是你的正印/食神/七杀/劫财……）。',
          '3. 婚姻宫与日支：合、冲、刑、害、墓库；配偶星（男看财、女看官杀）状态。',
          '4. 年柱生肖六合三合/相冲，月柱家庭观是否同频；大运是否同步（一升一降期）。',
          '5. 结论：吸引力来源 / 相处优势 / 摩擦触发点 / 3 条具体相处建议。',
          '',
          '措辞要求：不用"克夫克妻""必离"这类断言，改用"匹配度高/需磨合/张力较大"并说明依据。结尾加参考声明。',
          '',
          '【工具已排好的数据（供核对）】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'e3', cat: '东玄', code: 'E3', name: '紫微斗数', sub: '十二宫 · 四化 · 大限',
      desc: '输入性别、出生时间与出生地，生成紫微斗数排盘与解读提示词（命宫、身宫、五行局、十二宫、生年四化、大限流年）。',
      fields: [
        { key: 'gender', label: '性别', type: 'seg', options: ['男', '女'], def: '男' },
        { key: 'birth', label: '出生时间（农历或阳历）', type: 'text', ph: '如 2001-04-23 04:50', def: '' },
        { key: 'calendar', label: '历法', type: 'seg', options: ['阳历', '农历'], def: '阳历' },
        { key: 'leap', label: '闰月', type: 'check', def: false, showIf: function (v) { return v.calendar === '农历'; } },
        { key: 'city', label: '出生地', type: 'text', ph: '如 陕西省商洛市', def: '' },
        { key: 'question', label: '关注问题', type: 'text', ph: '可不填', def: '' }
      ],
      compute: function (v) {
        var p = parseBirth(v);
        if (!p) return { error: '请填写完整的出生时间（如 2001-04-23 04:50）' };
        var y = p.y, mo = p.mo, d = p.d, h = p.h, mi = p.mi;
        var note = '';
        if (v.calendar === '农历') {
          try {
            var sl = Lunar.fromYmdHms(y, v.leap ? -mo : mo, d, h, mi, 0).getSolar();
            note = '农历 ' + p.y + '-' + pad2(p.mo) + '-' + pad2(p.d) + ' ' + pad2(p.h) + ':' + pad2(p.mi) + (v.leap ? '（闰月）' : '') + ' → 阳历 ' + sl.getYear() + '-' + pad2(sl.getMonth()) + '-' + pad2(sl.getDay()) + ' ' + pad2(sl.getHour()) + ':' + pad2(sl.getMinute());
            y = sl.getYear(); mo = sl.getMonth(); d = sl.getDay(); h = sl.getHour(); mi = sl.getMinute();
          } catch (e) { return { error: '农历日期无效' }; }
        }
        var lunar = Solar.fromYmdHms(y, mo, d, h, mi, 0).getLunar();
        var ec = lunar.getEightChar();
        return {
          text: [
            note,
            '阳历：' + y + '-' + pad2(mo) + '-' + pad2(d) + ' ' + pad2(h) + ':' + pad2(mi) + '；农历：' + lunar.getYear() + '年' + lunar.getMonthInChinese() + '月' + lunar.getDayInChinese() + ' ' + lunar.getTimeZhi() + '时',
            '性别：' + (v.gender || '未填') + '；生肖：' + lunar.getYearShengXiaoByLiChun(),
            '四柱：' + ec.getYear() + ' ' + ec.getMonth() + ' ' + ec.getDay() + ' ' + ec.getTime(),
            '（紫微斗数十二宫、五行局、主星与四化请按上述农历/阳历时间排盘）'
          ].filter(Boolean).join('\n')
        };
      },
      prompt: function (v, data) {
        return [
          '你是一位紫微斗数命理师。请为以下信息排盘并解读。',
          '',
          (v.gender || '未填') + '；' + (v.calendar || '阳历') + ' ' + (v.birth || '未填') + '；出生地 ' + (v.city || '未填') + '；关注问题：' + (v.question || '综合'),
          '',
          '1. 定命宫、身宫、五行局、紫微星位置；列十二宫（命、兄、夫、子、财、疾、迁、友、官、田、福、父）主星与重要辅星/煞星，标出命宫三方四正。',
          '2. 标注生年四化（化禄、化权、化科、化忌）及落宫，判断格局倾向（如紫府同宫、杀破狼、机月同梁、日月并明等，有则说，无则不强套）。',
          '3. 分宫解读：命身宫（性格底色）、官禄（事业形态）、财帛（求财方式）、夫妻（感情模式）、福德（精神内耗点）、疾厄（作息薄弱环节）、迁移（外部机遇）。',
          '4. 结合大限与近 3 年流年，给节奏建议。',
          '5. 注明门派差异（三合派 vs 飞星四化派）可能导致结论不同；结尾加参考声明。',
          '',
          '【工具已换算好的时间信息】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'e5', cat: '东玄', code: 'E5', name: '梅花易数', sub: '时间 / 数字 / 字数起卦',
      desc: '按当前时间、三个数字、字数或外应起卦，工具排出本卦、互卦、变卦与体用生克，并生成梅花易数占断提示词。',
      fields: [
        { key: 'question', label: '所问之事', type: 'text', ph: '只写一件具体的事', def: '' },
        { key: 'basis', label: '起卦依据', type: 'seg', options: ['当前时间', '三个数字', '字数', '外应'], def: '当前时间' },
        { key: 'numbers', label: '三个数字', type: 'text', ph: '如 3 7 5', def: '', showIf: function (v) { return v.basis === '三个数字'; } },
        { key: 'text', label: '文字 / 外应描述', type: 'text', ph: '字数或外应现象', def: '', showIf: function (v) { return v.basis === '字数' || v.basis === '外应'; } },
        { key: 'asker', label: '提问人（性别、出生年，可选）', type: 'text', ph: '可不填', def: '' }
      ],
      compute: function (v) { return computeMeihua(v); },
      prompt: function (v, data) {
        return [
          '你是梅花易数占断师。',
          '',
          '所问：' + (v.question || '未填'),
          '起卦依据：' + (v.basis || '当前时间') + (v.basis === '三个数字' ? '（' + (v.numbers || '') + '）' : (v.text ? '（' + v.text + '）' : '')),
          '提问人：' + (v.asker || '未填'),
          '',
          '1. 按"年月日时起卦"或"数字起卦"求上卦、下卦、动爻，列本卦、互卦、变卦。',
          '2. 分体用（不动为体、动为用），按五行生克断吉凶；看卦气旺衰、卦象、爻辞。',
          '3. 结论分"现状/走向/转机"；给时间倾向与 3 条现实建议。',
          '4. 若反复起卦，请提醒"梅花不二占，一事一卦"；结尾加参考声明。',
          '',
          '【工具已起好的卦（供核对）】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'e6', cat: '东玄', code: 'E6', name: '奇门遁甲', sub: '时家转盘 · 问事',
      desc: '输入所问之事与起问时间，生成奇门遁甲（时家转盘）排盘断事提示词。',
      fields: [
        { key: 'question', label: '所问之事', type: 'text', ph: '一件具体的事', def: '' },
        { key: 'when', label: '起问时间', type: 'text', ph: '如 2026-12-26 10:30', def: '' },
        { key: 'city', label: '城市 / 时区', type: 'text', ph: '如 北京（UTC+8）', def: '' },
        { key: 'asker', label: '提问人出生年干（可选）', type: 'text', ph: '可不填', def: '' },
        { key: 'extra', label: '可选信息（所问对象、方位、竞争人数等）', type: 'text', ph: '可不填', def: '' }
      ],
      prompt: function (v) {
        return [
          '你是奇门遁甲（时家转盘）分析师。请为以下时辰排盘断事。',
          '',
          '所问：' + (v.question || '未填'),
          '起问时间：' + (v.when || '未填') + '；城市/时区：' + (v.city || '未填'),
          '提问人：' + (v.asker || '未填'),
          '可选信息：' + (v.extra || '无'),
          '',
          '1. 定局：当日节气、阴阳遁、上中下元、局数、值符值使。',
          '2. 排九宫：地盘三奇六仪、天盘、八门、九星、八神；标空亡、马星。',
          '3. 取用神并说明依据：求财看戊与生门、求职看开门与官星、感情看乙庚与六合、出行看景门、竞争看庚等。',
          '4. 分析用神落宫：旺衰、击刑、门迫、入墓、空亡，及格局组合（青龙返首、飞鸟跌穴、朱雀投江等，有则说）。',
          '5. 结论：时机、方位、贵人/小人方位，宜行与忌行。',
          '',
          '奇门流派多（转盘/飞盘、时家/日家），先说明你采用哪一派；信息不足先追问。结尾加参考声明。'
        ].join('\n');
      }
    },
    {
      id: 'e7', cat: '东玄', code: 'E7', name: '阳宅风水', sub: '玄空飞星 · 形峦',
      desc: '描述户型、坐向、楼层与居住人，生成阳宅风水（形峦 + 玄空飞星）分析提示词。',
      fields: [
        { key: 'layout', label: '户型 / 描述', type: 'textarea', ph: '门、窗、卧室、厨房、卫生间、阳台位置；有图可上传给 AI', def: '' },
        { key: 'facing', label: '坐向', type: 'text', ph: '如 坐北朝南 / 罗盘度数（可不确定）', def: '' },
        { key: 'buildYear', label: '建造 / 装修年份', type: 'text', ph: '可不填', def: '' },
        { key: 'moveYear', label: '入住年份', type: 'text', ph: '可不填', def: '' },
        { key: 'floor', label: '楼层与总楼层', type: 'text', ph: '如 12 / 33', def: '' },
        { key: 'resident', label: '居住人（性别 + 出生年，可选）', type: 'text', ph: '可不填', def: '' },
        { key: 'improve', label: '想改善', type: 'chips', options: ['睡眠', '财位', '孩子学习', '夫妻关系', '口舌'], def: [] }
      ],
      prompt: function (v) {
        return [
          '你是一位玄空飞星与形峦并重的阳宅风水师。',
          '',
          '房屋信息：',
          '- 户型/描述：' + (v.layout || '未填'),
          '- 坐向：' + (v.facing || '不确定'),
          '- 建造/装修年份：' + (v.buildYear || '未填') + '；入住年份：' + (v.moveYear || '未填'),
          '- 楼层与总楼层：' + (v.floor || '未填'),
          '- 居住人：' + (v.resident || '未填'),
          '- 想改善：' + ((v.improve && v.improve.length) ? v.improve.join('、') : '未填'),
          '',
          '1. 先形峦：缺角、穿堂煞、门冲、厨卫居中、厕对门、采光通风、外环境（路冲、天斩、电塔、反弓）。',
          '2. 再理气：三元九运（当前九运）、坐向飞星盘、山星/向星/运星组合，找旺位、衰位、病位。',
          '3. 区分"硬伤"（结构、采光、通风、安全）与"可调整项"（动线、色彩、绿植、收纳、灯光、摆件）。',
          '4. 给 5 条以内低成本、不破坏结构、租房也能做的调整建议。',
          '',
          '不鼓励砸墙、改门、挂八卦镜对邻居等操作；说明风水属传统文化，物理环境与生活习惯同样重要。结尾加参考声明。'
        ].join('\n');
      }
    },
    {
      id: 'e8', cat: '东玄', code: 'E8', name: '面相 / 手相', sub: '传统相术 · 特征描述',
      desc: '输入面相或手相的特征描述，生成传统相术分析提示词。',
      fields: [
        { key: 'kind', label: '类型', type: 'seg', options: ['面相', '手相'], def: '面相' },
        { key: 'feature', label: '特征描述（或说明已上传照片）', type: 'textarea', ph: '如：脸型偏圆、眉浓、鼻梁直、手掌厚实、生命线清晰…', def: '' },
        { key: 'info', label: '性别、年龄段', type: 'text', ph: '如 女 / 30 岁左右', def: '' },
        { key: 'want', label: '想了解的方面', type: 'text', ph: '如 性格、事业、感情', def: '' }
      ],
      prompt: function (v) {
        return [
          '你是一位传统相术分析者（' + (v.kind || '面相') + '）。',
          '',
          '我提供：' + (v.feature || '未填'),
          '补充：' + (v.info || '未填') + '；想了解的方面：' + (v.want || '综合'),
          '',
          '要求：',
          '1. 先客观描述看到的结构：面部分三停、五岳、五官、十二宫、气色；手部分掌型、掌丘、三大主线、辅线。',
          '2. 再按"性格倾向 → 行事风格 → 人际与感情 → 健康作息提醒"逐项解读，区分"观察到的"与"推测的"。',
          '3. 不做绝对化判断，不做外貌羞辱，不预测死亡、重病、婚变。',
          '4. 发现明显健康异常线索（如面色、杵状指等）只提示"建议去医院检查"，不给诊断。',
          '5. 结尾注明：相术为传统民俗文化，仅供娱乐与自省。'
        ].join('\n');
      }
    },
    {
      id: 'e9', cat: '东玄', code: 'E9', name: '姓名学', sub: '三才五格 · 起名改名',
      desc: '输入姓名、性别、出生信息与风格偏好，生成姓名学分析 / 起名 / 改名提示词。注意：本工具的分析对象就是姓名本身，提示词会包含真实姓名（其他工具都会自动换成代号）。',
      fields: [
        { key: 'task', label: '任务', type: 'seg', options: ['分析现有姓名', '为新生儿起名', '改名', '品牌起名'], def: '分析现有姓名' },
        { key: 'name', label: '姓名（可多个）', type: 'text', ph: '如 王小明', def: '' },
        { key: 'gender', label: '性别', type: 'seg', options: ['男', '女', '不限'], def: '男' },
        { key: 'birth', label: '出生信息（可选，用于八字喜用与生肖）', type: 'text', ph: '如 2026-11-15 23:23', def: '' },
        { key: 'city', label: '出生地（可选，用于方言谐音）', type: 'text', ph: '可不填', def: '' },
        { key: 'style', label: '风格偏好', type: 'chips', options: ['古典', '现代', '中性', '大气', '文艺'], def: [] },
        { key: 'avoid', label: '避讳（家族用字、不喜欢的字）', type: 'text', ph: '可不填', def: '' }
      ],
      prompt: function (v) {
        return [
          '你是一位姓名学研究者，熟悉三才五格、字义音形、生肖用字与八字喜用神。',
          '',
          '任务：' + (v.task || '分析现有姓名'),
          '姓名：' + (v.name || '未填'),
          '性别：' + (v.gender || '未填'),
          '出生信息：' + (v.birth || '未填'),
          '出生地：' + (v.city || '未填'),
          '风格偏好：' + ((v.style && v.style.length) ? v.style.join('、') : '未填'),
          '避讳：' + (v.avoid || '无'),
          '',
          '分析时：',
          '1. 列繁体笔画、五格数理（天格、人格、地格、外格、总格）、三才配置、数理吉凶等级与依据。',
          '2. 字义、出处典故、读音声调、明显谐音（普通话+出生地方言）。',
          '3. 与生肖喜忌、八字喜用神（若提供）的契合度。',
          '4. 起名任务给 10 个候选：姓名 + 拼音 + 五格 + 寓意出处 + 五行倾向；避开生僻字、多音字、烂大街爆款字。',
          '5. 注明五格法为近代日本传入、流派结论不一；结尾加参考声明。'
        ].join('\n');
      }
    },
    {
      id: 'e11', cat: '东玄', code: 'E11', name: '灵签解读', sub: '签诗 · 白话释义',
      desc: '输入签系、签号与签诗原文，生成灵签解读提示词。',
      fields: [
        { key: 'question', label: '所问之事', type: 'text', ph: '一件事', def: '' },
        { key: 'system', label: '签系', type: 'select', options: ['观音灵签', '关帝灵签', '天后灵签', '黄大仙灵签', '吕祖灵签', '月老签', '其他'], def: '观音灵签' },
        { key: 'no', label: '签号', type: 'text', ph: '如 第 27 签', def: '' },
        { key: 'poem', label: '签诗原文', type: 'textarea', ph: '把签诗原文贴在这里', def: '' },
        { key: 'when', label: '抽签时间（可选）', type: 'text', ph: '可不填', def: '' }
      ],
      prompt: function (v) {
        return [
          '你是解签师。请解读以下签。',
          '',
          '所问之事：' + (v.question || '未填'),
          '签诗：' + (v.system || '') + ' ' + (v.no || '') + (v.poem ? '：' + v.poem : ''),
          '抽签时间：' + (v.when || '未填'),
          '',
          '1. 先确认签系与签号对应签文；不同版本有异时并列常见版本并说明依据。',
          '2. 白话释义：字面 → 典故（如"哪吒出关""韩信登坛"）→ 签意。',
          '3. 分"现状 / 趋势 / 建议"三层对应所问；上上签、下下签都不作绝对化，说明"签是提醒，不是判决"。',
          '4. 结尾加参考声明。'
        ].join('\n');
      }
    },
    {
      id: 'e12', cat: '东玄', code: 'E12', name: '小六壬', sub: '速占 · 大安留连速喜赤口小吉空亡',
      desc: '按当前时间或三个数字起课，工具定出六宫落宫与五行方位，并生成小六壬速占提示词。',
      fields: [
        { key: 'question', label: '所问之事', type: 'text', ph: '如 今天联系对方是否顺利', def: '' },
        { key: 'basis', label: '起课依据', type: 'seg', options: ['当前时间', '三个数字'], def: '当前时间' },
        { key: 'numbers', label: '三个数字', type: 'text', ph: '如 3 7 5', def: '', showIf: function (v) { return v.basis === '三个数字'; } },
        { key: 'asker', label: '提问人（可选）', type: 'text', ph: '可不填', def: '' }
      ],
      compute: function (v) { return computeXiaoliuren(v); },
      prompt: function (v, data) {
        return [
          '你是小六壬速占师。请按以下信息起课。',
          '',
          '所问：' + (v.question || '未填'),
          '起课依据：' + (v.basis || '当前时间') + (v.basis === '三个数字' ? '（' + (v.numbers || '') + '）' : ''),
          '提问人：' + (v.asker || '未填'),
          '',
          '1. 依"大安、留连、速喜、赤口、小吉、空亡"从寅位起月、起日、起时，定位落宫，说明掌诀与推算过程。',
          '2. 给落宫五行、对应方位、数字、事情属性。',
          '3. 解读：吉凶倾向、事发节奏（快/慢/等待）、注意点、应期范围。',
          '4. 说明：小六壬适合日常小事速占，重大事项请结合现实信息；结尾加参考声明。',
          '',
          '【工具已起好的课（供核对）】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'w2', cat: '西玄', code: 'W2', name: '占星合盘', sub: '比较盘 · 宫位叠加',
      desc: '输入两人的出生信息，工具排出两张本命盘、跨盘相位与宫位叠加，并生成占星合盘提示词。',
      fields: [
        { key: 'genderA', label: 'A 性别', type: 'seg', options: ['男', '女', '不便透露'], def: '男' },
        { key: 'dateA', label: 'A 出生日期（阳历）', type: 'date', def: '' },
        { key: 'timeA', label: 'A 出生时间', type: 'time', def: '' },
        { key: 'cityA', label: 'A 出生城市', type: 'text', ph: '如 北京', def: '' },
        { key: 'genderB', label: 'B 性别', type: 'seg', options: ['男', '女', '不便透露'], def: '女' },
        { key: 'dateB', label: 'B 出生日期（阳历）', type: 'date', def: '' },
        { key: 'timeB', label: 'B 出生时间', type: 'time', def: '' },
        { key: 'cityB', label: 'B 出生城市', type: 'text', ph: '如 上海', def: '' },
        { key: 'relation', label: '关系', type: 'seg', options: ['情侣', '夫妻', '暧昧', '合伙人', '亲子', '朋友'], def: '情侣' },
        { key: 'background', label: '背景（在一起多久、当前问题）', type: 'text', ph: '可不填', def: '' }
      ],
      compute: function (v) { return computeSynastry(v); },
      prompt: function (v, data) {
        return [
          '你是一位占星合盘师。请分析两个人的关系。',
          '',
          'A：' + (v.dateA || '未填') + ' ' + (v.timeA || '') + ' ' + (v.cityA || ''),
          'B：' + (v.dateB || '未填') + ' ' + (v.timeB || '') + ' ' + (v.cityB || ''),
          '关系：' + (v.relation || '未填'),
          '背景：' + (v.background || '未填'),
          '',
          '1. 比较盘：日月金火上升的互补与冲突；土星相位（责任与压力）、冥王相位（控制与转化）、海王相位（理想化与失望）、天王相位（变化与距离）。',
          '2. 宫位叠加：A 的行星落入 B 的哪些宫，B 的又落入 A 的哪些宫，重点 1、4、5、7、8、10 宫。',
          '3. 组合盘/时空盘（若可计算）：这段关系本身的主题、优势与脆弱点。',
          '4. 输出：吸引力来源 / 摩擦触发点 / 沟通模式 / 长期经营建议（3 条）。',
          '5. 不写"必分/必婚/正缘"这类断言；结尾加参考声明。',
          '',
          '【工具已算好的数据（供核对）】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'w3', cat: '西玄', code: 'W3', name: '行运推运', sub: '行运 · 太阳返照',
      desc: '输入出生信息与预测时段，工具排出本命盘与行运抽样（外行星位置及与本命行星的相位），并生成推运提示词。',
      fields: [
        { key: 'date', label: '出生日期（阳历）', type: 'date', def: '' },
        { key: 'time', label: '出生时间', type: 'time', def: '' },
        { key: 'city', label: '出生城市', type: 'text', ph: '如 北京', def: '' },
        { key: 'period', label: '预测时段', type: 'text', ph: '如 未来 6 个月 / 2027-01-01 至 2027-12-31', def: '未来 6 个月' },
        { key: 'situation', label: '当前处境（一句话）', type: 'text', ph: '如 准备跳槽 / 异地恋', def: '' }
      ],
      compute: function (v) { return computeTransit(v); },
      prompt: function (v, data) {
        return [
          '你是占星推运师。请为以下信息做时段预测。',
          '',
          '出生资料：' + (v.date || '未填') + ' ' + (v.time || '') + ' ' + (v.city || ''),
          '预测时段：' + (v.period || '未来 6 个月'),
          '当前处境：' + (v.situation || '未填'),
          '',
          '1. 行运重点：木星、土星、天王、海王、冥王当前所在星座宫位，及与本人行星的合/冲/刑/拱，特别关注土星回归（约 29 岁）、木星过上升、日月食落宫。',
          '2. 次限/三限或太阳返照（Solar Return）作为补充，看年度主题词。',
          '3. 按时间线列 3–6 个关键窗口期，每个给：主题、机会、风险、可执行动作（谈判/签约/搬迁/体检/学习等）。',
          '4. 明确预测为概率性倾向，不是必然事件；结尾加参考声明。',
          '',
          '【工具已算好的数据（供核对）】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'w4', cat: '西玄', code: 'W4', name: '占星骰子', sub: '行星 + 星座 + 宫位',
      desc: '输入问题，可自行填写骰面或让工具随机模拟掷骰，生成占星骰子解读提示词。',
      fields: [
        { key: 'question', label: '问题', type: 'text', ph: '一句具体问题，是/否型或选择型最佳', def: '' },
        { key: 'face', label: '骰面（留空则由工具随机模拟）', type: 'text', ph: '如 火星 + 摩羯 + 10 宫', def: '' }
      ],
      compute: function (v) { return computeDice(v); },
      prompt: function (v, data) {
        return [
          '你是占星骰子解读师。请按以下三轴解读。',
          '',
          '问题：' + (v.question || '未填'),
          '骰面：' + (data || '未填'),
          '',
          '解读框架：',
          '- 行星 = 什么能量、什么角色在起作用（行动者/议题）；',
          '- 星座 = 以什么方式、什么态度；',
          '- 宫位 = 发生在哪个生活领域。',
          '三者串成一句核心句，再给"是/否/不确定"倾向与 2 条建议。',
          '若骰面与问题明显不搭，先指出并澄清问题；同一问题不反复掷；结尾加参考声明。'
        ].join('\n');
      }
    },
    {
      id: 'w5', cat: '西玄', code: 'W5', name: '塔罗三张牌阵', sub: '韦特塔罗 · 三张',
      desc: '输入问题与牌阵，可自行填写抽牌或让工具随机模拟抽 3 张，生成塔罗解读提示词。',
      fields: [
        { key: 'question', label: '问题', type: 'text', ph: '一句开放性或选择性问题', def: '' },
        { key: 'spread', label: '牌阵', type: 'select', options: ['时间流（过去-现在-未来）', '圣三角', '两难选择（A 路径、B 路径、关键变量）', '关系牌阵'], def: '时间流（过去-现在-未来）' },
        { key: 'cards', label: '抽牌（留空则由工具随机模拟）', type: 'text', ph: '如 位置 1：愚者 正位；位置 2：…', def: '' },
        { key: 'when', label: '抽牌时间（可选）', type: 'text', ph: '可不填', def: '' }
      ],
      compute: function (v) { return computeTarot(v, 3); },
      prompt: function (v, data) {
        return [
          '你是一位同时注重体系与直觉的韦特塔罗师。',
          '',
          '问题：' + (v.question || '未填'),
          '牌阵：' + (v.spread || '时间流'),
          '抽牌：' + (data || '未填'),
          '抽牌时间：' + (v.when || '未填'),
          '',
          '步骤：',
          '1. 逐张：牌名、正逆位、画面意象、关键词、在该位置的涵义。',
          '2. 牌间关系：大小阿卡纳比例、元素分布、宫廷牌指向谁、数字重复、同一花色多寡。',
          '3. 综合回答原问题：现状本质、趋势、隐藏变量；给可执行的 1–3 条建议。',
          '4. 遇到高塔、死神、恶魔、月亮等强牌，解释为转化/觉察，不渲染不详。',
          '5. 结尾一句行动建议 + 参考声明（不替代医疗、法律、投资与心理治疗）。'
        ].join('\n');
      }
    },
    {
      id: 'w6', cat: '西玄', code: 'W6', name: '塔罗凯尔特十字', sub: '十张牌阵',
      desc: '输入问题，可自行填写十张牌或让工具随机模拟抽 10 张，生成凯尔特十字解读提示词。',
      fields: [
        { key: 'question', label: '问题', type: 'text', ph: '一句具体问题', def: '' },
        { key: 'cards', label: '十张牌（留空则由工具随机模拟）', type: 'textarea', ph: '1 现况：__ 正/逆；2 阻碍或助力：__；…', def: '' },
        { key: 'asker', label: '问卜者（星座或出生年，可选）', type: 'text', ph: '可不填', def: '' }
      ],
      compute: function (v) { return computeTarot(v, 10); },
      prompt: function (v, data) {
        return [
          '你是凯尔特十字牌阵塔罗师。',
          '',
          '问题：' + (v.question || '未填'),
          '十张牌：' + (data || '未填'),
          '问卜者：' + (v.asker || '未填'),
          '',
          '1. 逐张解释；2 与 4 对照、3 与 5 对照、6 与 10 对照、7 与 8 对照。',
          '2. 中心十字提炼"核心矛盾"；权杖（第 10 张）给最终走向。',
          '3. 归纳 2–3 个关键洞察与具体行动建议；不宿命化，结尾加参考声明。'
        ].join('\n');
      }
    },
    {
      id: 'w7', cat: '西玄', code: 'W7', name: '雷诺曼', sub: '36 张牌 · 线性 / 九宫格',
      desc: '输入问题与牌阵，可自行填写抽牌或让工具随机模拟抽牌，生成雷诺曼解读提示词。',
      fields: [
        { key: 'question', label: '问题', type: 'text', ph: '一句具体问题', def: '' },
        { key: 'spread', label: '牌阵', type: 'seg', options: ['3 张线性', '5 张线性', '9 宫格'], def: '3 张线性' },
        { key: 'cards', label: '抽牌（留空则由工具随机模拟）', type: 'text', ph: '如 骑士、四叶草、船', def: '' },
        { key: 'when', label: '抽牌时间（可选）', type: 'text', ph: '可不填', def: '' },
        { key: 'style', label: '流派说明', type: 'text', ph: '是否使用逆位、是否使用扑克牌嵌图（默认不用逆位）', def: '' }
      ],
      compute: function (v) { var n = v.spread === '9 宫格' ? 9 : (v.spread === '5 张线性' ? 5 : 3); return computeLenormand(v, n); },
      prompt: function (v, data) {
        return [
          '你是雷诺曼占卜师（注意：雷诺曼牌义不同于塔罗，不要混用）。',
          '',
          '问题：' + (v.question || '未填'),
          '抽牌：' + (data || '未填'),
          '抽牌时间：' + (v.when || '未填'),
          '流派说明：' + (v.style || '默认不用逆位'),
          '',
          '1. 逐张给传统牌义（如骑士、四叶草、船、房屋、树、云、蛇、棺材、花束、镰刀、鸟、孩子、狐狸、熊、星、鹳、狗、塔、花园、山、路、老鼠、心、戒指、书、信、男人、女人、百合、太阳、月亮、钥匙、鱼、锚、十字）。',
          '2. 组合读法：中心牌、左右修饰、镜像、第一张与最后一张；3 张按"主体 + 修饰 + 方向"。',
          '3. 给具体、落地的预测与时间感（数字、季节、速度）；不编造牌义，不恐吓；结尾加参考声明。'
        ].join('\n');
      }
    },
    {
      id: 'w8', cat: '西玄', code: 'W8', name: '数字命理', sub: '毕达哥拉斯 · 生命道路数',
      desc: '输入姓名与出生日期，工具计算生命道路数、生日数、表达数、灵魂数、人格数、成熟数与个人年数，并生成数字命理提示词。姓名只在本地参与计算，提示词里会换成「求测人甲」等代号。',
      fields: [
        { key: 'name', label: '姓名（中文或英文）', type: 'text', ph: '如 Alex / 王小明', def: '' },
        { key: 'spelling', label: '拼写方式', type: 'seg', options: ['拼音', '英文名', '护照名'], def: '拼音' },
        { key: 'date', label: '出生日期', type: 'date', def: '' },
        { key: 'focus', label: '关注', type: 'chips', options: ['性格', '天赋', '感情', '事业', '个人年运势'], def: [] }
      ],
      compute: function (v) { return computeNumerology(v); },
      prompt: function (v, data) {
        return [
          '你是毕达哥拉斯数字命理师。',
          '',
          '姓名：' + (v.name || '未填') + '（' + (v.spelling || '拼音') + '）',
          '出生日期：' + (v.date || '未填'),
          '关注：' + ((v.focus && v.focus.length) ? v.focus.join('、') : '综合'),
          '',
          '1. 先说明计算口径：英文按字母对应 1–9（A=1…I=9，J=1…），中文按拼音字母或康熙笔画，两者并列时分别计算、不要混算。',
          '2. 计算并展示过程：生命道路数、生日数、表达数、灵魂数（元音）、人格数（辅音）、成熟数、个人年数。',
          '3. 主数 11/22/33 不化简，单独说明。',
          '4. 解读顺序：生命道路（核心课题）→ 表达数（外在天赋）→ 灵魂数（内在渴望）→ 个人年（当下周期节奏）。',
          '5. 注明不同流派结论有差异，数字命理仅供自我反思；结尾加参考声明。',
          '',
          '【工具已算好的数据（供核对）】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'w9', cat: '西玄', code: 'W9', name: '卢恩符文', sub: 'Elder Futhark · 24 符',
      desc: '输入问题与牌阵，可自行填写抽符或让工具随机模拟抽符，生成卢恩符文解读提示词。',
      fields: [
        { key: 'question', label: '问题', type: 'text', ph: '一句具体问题', def: '' },
        { key: 'spread', label: '牌阵', type: 'seg', options: ['单符', '三符', '十字', '五符'], def: '三符' },
        { key: 'cards', label: '抽符（留空则由工具随机模拟）', type: 'text', ph: '如 菲胡 正位、乌鲁兹 逆位…', def: '' },
        { key: 'style', label: '流派说明', type: 'text', ph: '是否使用逆位（默认按正位为主，逆位表示受阻/内化）', def: '' }
      ],
      compute: function (v) { var n = v.spread === '单符' ? 1 : (v.spread === '五符' || v.spread === '十字' ? 5 : 3); return computeRunes(v, n); },
      prompt: function (v, data) {
        return [
          '你是卢恩（Elder Futhark，24 符）占卜师。',
          '',
          '问题：' + (v.question || '未填'),
          '抽符：' + (data || '未填'),
          '牌阵：' + (v.spread || '三符'),
          '流派说明：' + (v.style || '默认按正位为主，逆位表示受阻/内化'),
          '',
          '1. 每个符文：名称、音值、元素/神祇关联、传统含义、正位义、逆位义（若用）。',
          '2. 结合位置解读：三符可作"过去-现在-未来"或"情境-行动-结果"；五符按十字流。',
          '3. 连读成一段叙事，最后给一句"北欧式"的务实建议（强调行动与承担，不神秘化）。',
          '4. 注明卢恩占卜属现代复兴实践，非古代原貌；结尾加参考声明。'
        ].join('\n');
      }
    },
    {
      id: 'w10', cat: '西玄', code: 'W10', name: '玛雅 13 月亮历', sub: 'Dreamspell · Kin',
      desc: '输入阳历出生日期，工具计算 Dreamspell 体系的 Kin、太阳图腾、银河调性与波符，并生成解读提示词。',
      fields: [
        { key: 'date', label: '出生日期（阳历）', type: 'date', def: '' },
        { key: 'city', label: '出生地（可选）', type: 'text', ph: '可不填', def: '' },
        { key: 'focus', label: '关注', type: 'chips', options: ['天赋', '关系', '年度能量'], def: [] }
      ],
      compute: function (v) { return computeMayan(v); },
      prompt: function (v, data) {
        return [
          '你是玛雅 13 月亮历（Dreamspell 体系，何塞·阿圭列斯版本）解读师。',
          '',
          '出生日期（阳历）：' + (v.date || '未填') + '；出生地：' + (v.city || '未填'),
          '关注：' + ((v.focus && v.focus.length) ? v.focus.join('、') : '综合'),
          '',
          '1. 明确说明：Dreamspell 是 1987 年后创编的体系，不等同于古玛雅历法；展示推算过程（基准日 1987-07-26 为 Kin 34），若无法完全确定请给近似并提醒可核对。',
          '2. 给出：主印记（太阳图腾 + 银河调性）、支持力量、挑战力量、隐藏力量（银河业力）、波符、合盘（与另一人的 Kin 关系，可选）。',
          '3. 解读天赋、阴影面、适合的节奏；给年度/当日能量建议。',
          '4. 不绝对化，结尾加参考声明。',
          '',
          '【工具已算好的数据（供核对）】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'w11', cat: '西玄', code: 'W11', name: '脉轮自查', sub: '身心整合 · 非医疗',
      desc: '选择想改善的方面与偏好，生成脉轮 / 身心能量自查提示词。',
      fields: [
        { key: 'want', label: '我想改善', type: 'chips', options: ['焦虑', '乏力', '表达困难', '界限感弱', '睡眠', '情绪压抑', '注意力涣散'], def: [] },
        { key: 'prefer', label: '偏好', type: 'seg', options: ['仅对话梳理', '含呼吸与冥想引导', '含生活方式建议'], def: '仅对话梳理' }
      ],
      prompt: function (v) {
        return [
          '你是一位身心整合教练（脉轮与能量取向，非医疗）。',
          '',
          '我想改善：' + ((v.want && v.want.length) ? v.want.join('、') : '未填'),
          '偏好：' + (v.prefer || '仅对话梳理'),
          '',
          '做法：',
          '1. 不要一次给我结论：先问 2–3 个具体问题（睡眠、身体感受、情绪触发场景），再继续。',
          '2. 按七个脉轮（海底轮-安全感、脐轮-情绪与创造、太阳神经丛-意志与边界、心轮-关系、喉轮-表达、眉心轮-洞察、顶轮-意义感）对应当前状态，指出最可能失衡的 1–2 个，不下诊断。',
          '3. 给非医疗的日常调节：呼吸练习、身体活动、书写、作息、界限练习；每次只建议 1–3 件可坚持的小事。',
          '4. 若出现持续失眠、惊恐、抑郁念头或躯体症状，明确建议就医/心理咨询。',
          '5. 结尾注明：能量语言是隐喻性框架，不替代医学诊断与治疗；本工具仅供自我觉察参考。'
        ].join('\n');
      }
    },
    {
      id: 'c1', cat: '中西合参', code: 'C1', name: '八字 × 星盘', sub: '东玄西玄交叉对读',
      desc: '输入出生信息，工具同时排出四柱八字与本命星盘，生成"东玄西玄交叉对读"提示词。',
      fields: [
        { key: 'date', label: '出生日期（阳历）', type: 'date', def: '' },
        { key: 'time', label: '出生时间', type: 'time', def: '' },
        { key: 'city', label: '出生地', type: 'text', ph: '如 陕西商洛', def: '' },
        { key: 'lon', label: '出生地经度（可选，用于真太阳时）', type: 'number', ph: '如 109.94', def: '' },
        { key: 'gender', label: '性别', type: 'seg', options: ['男', '女'], def: '男' },
        { key: 'topic', label: '当前主要议题', type: 'textarea', ph: '可写近况、想看的几件事', def: '' }
      ],
      compute: function (v) {
        var b = baziOf({ gender: v.gender, birth: (v.date || '') + ' ' + (v.time || ''), calendar: '公历', city: v.city, lon: v.lon });
        var c = chartOf({ name: '', gender: v.gender, date: v.date, time: v.time || '', city: v.city, tzOffset: 8, dst: 'no' });
        var lines = [];
        lines.push('【八字排盘】');
        lines.push(b.error ? ('（八字计算失败：' + b.error + '）') : baziDataText(b));
        lines.push('');
        lines.push('【本命星盘】');
        lines.push(chartDataText(c));
        return { text: lines.join('\n') };
      },
      prompt: function (v, data) {
        return [
          '你同时熟悉子平八字与现代占星。请对同一个人做"东玄西玄交叉对读"。',
          '',
          '出生资料：阳历 ' + (v.date || '未填') + ' ' + (v.time || '') + '；出生地 ' + (v.city || '未填') + '；性别 ' + (v.gender || '未填') + '；当前主要议题：' + (v.topic || '综合'),
          '',
          '1. 独立起盘：先排四柱（真太阳时、立春换年、节气换月），再排本命星盘（含时区校正、上升/中天）。两盘都先给表格。',
          '2. 各自独立输出 5 条核心画像（先写八字 5 条，再写星盘 5 条，不许互相抄）。',
          '3. 找交集：列 3–5 组"对应关系"，例如日主丙火 / 太阳或上升狮子、七杀压力结构 / 土星或火星硬相位、印星 / 4 宫或月亮、财星 / 2 宫与金星；必须写清对应逻辑，不要硬凑。',
          '4. 找分歧：同一议题两套体系说法不同时并列，并说明可能原因（体系语言不同 / 出生时间误差 / 文化预设）。',
          '5. 给未来 5 年时间线：标注"八字大运换运/流年冲合"与"占星土星回归、木星过宫、日月食"重合或都提示重要的年份。',
          '6. 结尾声明：两套体系均非科学预测，仅作文化研究与自我反思。',
          '',
          '【工具已排好的数据（供核对）】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'c2', cat: '中西合参', code: 'C2', name: '年度个人节奏', sub: '流年 · 行运 · 四季节奏',
      desc: '输入出生信息与年份，工具排出流年干支、大运与行运抽样，生成年度个人节奏报告提示词。',
      fields: [
        { key: 'date', label: '出生日期（阳历）', type: 'date', def: '' },
        { key: 'time', label: '出生时间', type: 'time', def: '' },
        { key: 'city', label: '出生地', type: 'text', ph: '如 北京', def: '' },
        { key: 'nowCity', label: '现居城市', type: 'text', ph: '可不填', def: '' },
        { key: 'year', label: '年份', type: 'number', ph: '如 2027', def: '' },
        { key: 'lastYear', label: '去年关键词 / 当前处境', type: 'text', ph: '一句话', def: '' },
        { key: 'three', label: '今年最想解决的三件事', type: 'textarea', ph: '1. … 2. … 3. …', def: '' }
      ],
      compute: function (v) {
        var y = parseInt(v.year, 10);
        if (!(y >= 1900 && y <= 2100)) y = new Date().getFullYear();
        var b = baziOf({ gender: '男', birth: (v.date || '') + ' ' + (v.time || ''), calendar: '公历', city: v.city });
        var c = chartOf({ name: '', gender: '', date: v.date, time: v.time || '', city: v.city, tzOffset: 8, dst: 'no' });
        var lines = [];
        lines.push('目标年份：' + y + ' 年');
        if (!b.error) {
          var ln = Solar.fromYmd(y, 7, 1).getLunar().getYearInGanZhiByLiChun();
          lines.push('流年干支：' + y + ' 年 ' + ln + '（日主 ' + b.dayGan + '，流年十神：' + shiShenOf(b.dayGan, ln.charAt(0)) + '）');
          lines.push('当前大运：' + b.yun.dayun.filter(function (d) { return y >= d.startYear && y <= d.endYear; }).map(function (d) { return d.gz + '（' + d.startYear + '–' + d.endYear + '）'; }).join('、'));
          lines.push('大运序列：' + b.yun.dayun.map(function (d) { return d.gz + '（' + d.startYear + '–' + d.endYear + '）'; }).join('；'));
        } else {
          lines.push('（八字计算失败：' + b.error + '）');
        }
        if (!c.error) {
          lines.push('本命星盘：' + chartDataText(c));
          var samples = [Date.UTC(y, 0, 15), Date.UTC(y, 3, 15), Date.UTC(y, 6, 15), Date.UTC(y, 9, 15)];
          var outer = ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
          lines.push('行运抽样（' + y + ' 年四季）：');
          samples.forEach(function (ms) {
            lines.push('  ' + new Date(ms).toISOString().slice(0, 10) + '：' + outer.map(function (k) { var lon = norm360(Astro.bodyLongitude(k, ms)); return XP.BODY_NAME[k] + ' ' + XP.SIGNS[Math.floor(lon / 30) % 12] + ' ' + XP.fmtDeg(lon % 30); }).join('；'));
          });
        }
        return { text: lines.join('\n') };
      },
      prompt: function (v, data) {
        var y = parseInt(v.year, 10) || new Date().getFullYear();
        return [
          '请为以下出生资料生成《' + y + ' 年度个人节奏报告》。',
          '',
          '输入：',
          '- 出生：阳历 ' + (v.date || '未填') + ' ' + (v.time || '') + '，出生地 ' + (v.city || '未填'),
          '- 现居：' + (v.nowCity || '未填'),
          '- 去年关键词/当前处境：' + (v.lastYear || '未填'),
          '- 今年最想解决的三件事：' + (v.three || '未填'),
          '',
          '结构（2500 字内）：',
          '1. 开年基调：八字流年干支与日主关系（十神、喜忌）→ 紫微流年命宫与四化（可选）→ 占星年度行运一句话。',
          '2. 四季节奏：春夏秋冬各给关键词、机会、注意、一个具体动作。',
          '3. 三件事逐项：每件给"有利月份 / 阻碍 / 策略"。',
          '4. 塔罗年度建议牌一张（由我抽或你模拟并标注），给一句年度提醒。',
          '5. 结尾注明：以上为传统文化与占星推演，仅供自我反思参考，不构成科学预测。',
          '',
          '【工具已算好的数据（供核对）】',
          data || '（未计算）'
        ].join('\n');
      }
    },
    {
      id: 'c4', cat: '中西合参', code: 'C4', name: '玄学话术体检', sub: '反焦虑 · 反割韭菜',
      desc: '粘贴一段命理 / 占星 / 塔罗解读或话术，生成"话术体检"提示词，逐项标注体系依据、巴纳姆效应、恐吓营销与伪精确。',
      fields: [
        { key: 'text', label: '原文（解读、私信、直播话术或自己的焦虑想法）', type: 'textarea', ph: '把要体检的文字贴在这里', def: '' }
      ],
      prompt: function (v) {
        return [
          '你是一位理性玄学顾问，熟悉八字、占星、塔罗等体系内部的规则，也熟悉冷读术与巴纳姆效应。',
          '',
          '请审阅下面这段命理/占星/塔罗解读，做一次"话术体检"：',
          '',
          '原文：' + (v.text || '未填'),
          '',
          '逐项标注：',
          '1. 哪些说法在体系内有依据（指出具体规则，如十神、相位、牌义）；',
          '2. 哪些是巴纳姆效应（谁看都像）或冷读术（模糊、可两解、事后可自圆）；',
          '3. 哪些是恐吓营销（血光之灾、犯太岁必须化解、不付费就……）；',
          '4. 哪些是伪精确（没有出生时间却断言上升星座、不给过程只给结论）；',
          '5. 如果确实想按这个体系继续看，应该补充什么信息、换什么问法。',
          '结尾给一句冷静的总结。不要嘲讽提问者，把火力对准话术而不是人。',
          '',
          '补充约束：区分"体系内推演"与"事实"，给出确定度（高/中/低）；不制造恐惧；涉及健康、法律、投资、心理危机时建议寻求专业人士；最后用 3 句话总结：最值得注意的一点、最可以马上做的一件事、最需要放下的一件事。本工具仅供自我反思参考，不替代专业意见。'
        ].join('\n');
      }
    }
  ];

  var TOOL_MAP = {};
  TOOLS.forEach(function (t) { TOOL_MAP[t.id] = t; });

  function defaultValues(tool) {
    var v = {};
    tool.fields.forEach(function (f) {
      if (f.type === 'chips') v[f.key] = (f.def || []).slice();
      else if (f.type === 'check') v[f.key] = !!f.def;
      else v[f.key] = f.def == null ? '' : f.def;
    });
    return v;
  }

  function normalizeValues(tool, v) {
    var out = defaultValues(tool);
    if (!v || typeof v !== 'object') return out;
    tool.fields.forEach(function (f) {
      if (!(f.key in v)) return;
      if (f.type === 'chips') out[f.key] = Array.isArray(v[f.key]) ? v[f.key].filter(function (x) { return f.options.indexOf(x) >= 0; }) : [];
      else if (f.type === 'check') out[f.key] = !!v[f.key];
      else if (f.type === 'number') { var n = parseFloat(v[f.key]); out[f.key] = isFinite(n) ? n : ''; }
      else out[f.key] = String(v[f.key] == null ? '' : v[f.key]);
    });
    return out;
  }

  /* ================= 隐私保护（提示词里的姓名换成代号） ================= */

  /* 以姓名本身为分析对象的工具豁免（换代号就无法分析了）。 */
  var PRIVACY_EXEMPT = { e9: true };
  var PRIVACY_CODES = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  /* 天体/术语常用词：有人拿它们当昵称，替换会污染排盘数据，跳过。 */
  var PRIVACY_STOP = { '太阳': 1, '月亮': 1, '水星': 1, '金星': 1, '火星': 1, '木星': 1, '土星': 1, '天王星': 1, '海王星': 1, '冥王星': 1, '凯龙星': 1, '上升': 1, '天顶': 1 };

  function privacyNames(tool, v, opts) {
    var names = [];
    function add(s) {
      s = String(s || '').trim();
      if (s.length < 2) return;
      if (PRIVACY_STOP[s]) return;
      if (names.indexOf(s) < 0) names.push(s);
    }
    (tool.fields || []).forEach(function (f) {
      if (!f.key || !/name/i.test(f.key)) return;
      if (typeof v[f.key] !== 'string') return;
      v[f.key].split(/[，,、;；\s/]+/).forEach(add);
    });
    if (opts && Array.isArray(opts.extraNames)) opts.extraNames.forEach(add);
    names.sort(function (a, b) { return b.length - a.length; });
    return names;
  }

  function redactNames(text, names) {
    var out = String(text || '');
    var used = {};
    names.forEach(function (n) {
      var code = '求测人';
      for (var i = 0; i < PRIVACY_CODES.length; i++) {
        var cand = '求测人' + PRIVACY_CODES[i];
        if (!used[cand]) { code = cand; used[cand] = true; break; }
      }
      out = out.split(n).join(code);
    });
    return out;
  }

  function runTool(tool, values, opts) {
    var v = normalizeValues(tool, values);
    var data = '';
    var error = '';
    if (tool.compute) {
      var r = tool.compute(v);
      if (r && r.error) error = r.error;
      else if (r && r.text) data = r.text;
    }
    var prompt = tool.prompt(v, data);
    if (!PRIVACY_EXEMPT[tool.id]) {
      prompt = redactNames(prompt, privacyNames(tool, v, opts));
    }
    return { values: v, data: data, error: error, prompt: prompt };
  }

  var api = {
    TOOLS: TOOLS,
    TOOL_MAP: TOOL_MAP,
    defaultValues: defaultValues,
    normalizeValues: normalizeValues,
    runTool: runTool,
    baziOf: baziOf,
    baziDataText: baziDataText,
    chartOf: chartOf,
    chartDataText: chartDataText,
    computeMeihua: computeMeihua,
    computeXiaoliuren: computeXiaoliuren,
    computeDice: computeDice,
    computeTarot: computeTarot,
    computeLenormand: computeLenormand,
    computeRunes: computeRunes,
    computeNumerology: computeNumerology,
    computeMayan: computeMayan,
    computeSynastry: computeSynastry,
    computeTransit: computeTransit
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PTCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
