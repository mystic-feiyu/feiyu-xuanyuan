// 肥鱼玄玄 · 共享人物库（六爻 / 择日 / 星盘 互通）
(function (root) {
  'use strict';

  var KEY = 'fy_people_v1';
  var DEL = 'fy_people_del_v1';
  var collator = null;
  try { collator = new Intl.Collator('zh-CN'); } catch (e) { collator = null; }

  var BOUND = [['A', '阿'], ['B', '八'], ['C', '擦'], ['D', '搭'], ['E', '蛾'], ['F', '发'], ['G', '噶'], ['H', '哈'], ['J', '击'], ['K', '喀'], ['L', '拉'], ['M', '妈'], ['N', '拿'], ['O', '哦'], ['P', '啪'], ['Q', '期'], ['R', '然'], ['S', '撒'], ['T', '塌'], ['W', '挖'], ['X', '昔'], ['Y', '压'], ['Z', '匝']];
  var SURNAME_FIX = { '曾': 'Z', '单': 'S', '解': 'X', '仇': 'Q', '区': 'O', '查': 'Z', '乐': 'Y', '折': 'S', '秘': 'B', '种': 'C', '长': 'C', '尉': 'Y', '覃': 'Q', '翟': 'Z', '召': 'S', '繁': 'P', '员': 'Y', '冼': 'X', '洗': 'X', '那': 'N', '乜': 'N', '厍': 'S', '重': 'C', '过': 'G', '应': 'Y', '华': 'H', '任': 'R', '燕': 'Y', '纪': 'J', '曲': 'Q', '沈': 'S', '都': 'D', '能': 'N', '柏': 'B', '薄': 'B', '卜': 'B', '车': 'C', '侯': 'H', '盖': 'G', '贾': 'J' };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      var v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }

  function newId() {
    try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function normalize(p) {
    p = p && typeof p === 'object' ? p : {};
    var out = {
      id: typeof p.id === 'string' && p.id ? p.id : newId(),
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
    return out;
  }

  function tombstones() {
    var arr = read(DEL, []);
    return Array.isArray(arr) ? arr.filter(function (t) { return t && typeof t.id === 'string'; }) : [];
  }

  function tombMap() {
    var m = {};
    tombstones().forEach(function (t) { m[t.id] = t.at || 0; });
    return m;
  }

  function load() {
    var arr = read(KEY, []);
    if (!Array.isArray(arr)) arr = [];
    var tomb = tombMap();
    return arr.filter(function (p) {
      if (!p || typeof p !== 'object' || !p.id) return false;
      if (tomb[p.id] && tomb[p.id] >= (p.updatedAt || 0)) return false;
      return true;
    });
  }

  function save(list) {
    return write(KEY, list);
  }

  function upsert(p) {
    var rec = normalize(p);
    var list = load();
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === rec.id) { list[i] = rec; found = true; break; }
    }
    if (!found) list.push(rec);
    save(list);
    var tomb = tombstones().filter(function (t) { return t.id !== rec.id; });
    write(DEL, tomb);
    return rec;
  }

  function remove(id) {
    var list = load().filter(function (p) { return p.id !== id; });
    save(list);
    var tomb = tombstones().filter(function (t) { return t.id !== id; });
    tomb.push({ id: id, at: Date.now() });
    write(DEL, tomb);
  }

  function initialOf(name) {
    var s = String(name || '').trim();
    if (!s) return '#';
    var ch = s.charAt(0);
    if (/[A-Za-z]/.test(ch)) return ch.toUpperCase();
    if (!/[\u4e00-\u9fff]/.test(ch)) return '#';
    if (SURNAME_FIX[ch]) return SURNAME_FIX[ch];
    if (!collator) return '#';
    var r = '#';
    for (var i = 0; i < BOUND.length; i++) {
      if (collator.compare(ch, BOUND[i][1]) >= 0) r = BOUND[i][0];
      else break;
    }
    return r;
  }

  function compareName(a, b) {
    var la = initialOf(a), lb = initialOf(b);
    if (la !== lb) {
      if (la === '#') return 1;
      if (lb === '#') return -1;
      return la < lb ? -1 : 1;
    }
    if (collator) return collator.compare(String(a || ''), String(b || ''));
    return String(a || '') < String(b || '') ? -1 : (String(a || '') > String(b || '') ? 1 : 0);
  }

  function sortByName(list) {
    return list.slice().sort(function (a, b) { return compareName(a.name, b.name); });
  }

  function groupByInitial(list) {
    var sorted = sortByName(list);
    var groups = [];
    var cur = null;
    sorted.forEach(function (p) {
      var L = initialOf(p.name);
      if (!cur || cur.letter !== L) { cur = { letter: L, items: [] }; groups.push(cur); }
      cur.items.push(p);
    });
    return groups;
  }

  function summary(p) {
    if (!p) return '';
    var parts = [];
    if (p.gender && p.gender !== '不便透露' && p.gender !== '保密') parts.push(p.gender);
    if (p.birthRaw) parts.push(p.birthRaw + (p.birthYearOnly ? '（仅年份）' : '') + ' · ' + (p.birthCalendar || '公历') + (p.birthLeap ? '闰月' : ''));
    if (p.city) parts.push('出生地 ' + p.city);
    if (p.residence) parts.push('现居 ' + p.residence);
    if (p.relation) parts.push(p.relation);
    return parts.join(' · ');
  }

  root.FYPeople = {
    KEY: KEY,
    DEL: DEL,
    load: load,
    save: save,
    upsert: upsert,
    remove: remove,
    normalize: normalize,
    tombstones: tombstones,
    tombMap: tombMap,
    initialOf: initialOf,
    compareName: compareName,
    sortByName: sortByName,
    groupByInitial: groupByInitial,
    summary: summary,
    newId: newId
  };
})(typeof window !== 'undefined' ? window : globalThis);
