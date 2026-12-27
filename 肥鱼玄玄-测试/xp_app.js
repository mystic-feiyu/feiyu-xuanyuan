/* 肥鱼星盘 · 界面与交互 */
(function () {
  'use strict';

  var XP = window.XPCore;
  var KEYS = { records: 'xp.records', settings: 'xp.settings', form: 'xp.form' };
  var REF_NOTE = '参考声明：本工具只做天文历算与相位/宫位计算，不构成科学预测，也不替代专业意见。占星是一套自我理解的符号语言，仅供反思参考；现实中的选择请结合自身处境、专业意见与实际行动。星历为低精度天文算法估算（行星黄经误差约 0.05° 以内），宫位采用普拉西度制（高纬度回退等宫制）。';
  var GENDERS = ['男', '女', '不便透露'];
  var ACCURACY = [{ v: 'exact', label: '准确' }, { v: 'approx', label: '大概 ±30 分' }, { v: 'unknown', label: '不知道' }];
  var DST_OPTS = [{ v: 'no', label: '否' }, { v: 'yes', label: '是' }, { v: 'unsure', label: '不确定' }];

  var state = {
    tab: 'chart',
    view: 'form',
    form: null,
    result: null,
    resultId: null,
    resultInputs: null,
    resultFromRecord: false,
    modal: null
  };
  var records = [];
  var settings = null;
  var toastTimer = null;
  var confirmResolver = null;
  var storageWarned = false;
  var collator = null;
  try { collator = new Intl.Collator('zh-CN'); } catch (e) { collator = null; }

  /* ================= 基础工具 ================= */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function formatDateTime(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function formatFileStamp(d) {
    return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes());
  }

  function newId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    } catch (e) {}
    return 'xp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function load(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      if (!storageWarned) {
        storageWarned = true;
        toast('本地存储不可用，记录可能无法保存');
      }
      return false;
    }
  }

  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function copyText(text) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      return ok;
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () {
        toast('已复制到剪贴板');
      }, function () {
        if (fallback()) toast('已复制到剪贴板');
        else toast('复制失败，请长按选择文本');
      });
    } else {
      if (fallback()) toast('已复制到剪贴板');
      else toast('复制失败，请长按选择文本');
    }
  }

  /* ================= 人物库（与六爻/择日互通） ================= */

  function peopleList() {
    var list = XP.loadPeople();
    var tomb = {};
    XP.loadTombstones().forEach(function (t) { if (t && t.id) tomb[t.id] = t.at || 0; });
    list = list.filter(function (p) {
      if (!p || !p.id) return false;
      if (tomb[p.id] && tomb[p.id] >= (p.updatedAt || 0)) return false;
      return true;
    });
    list.sort(function (a, b) {
      var an = String(a.name || ''), bn = String(b.name || '');
      if (collator) return collator.compare(an, bn);
      return an < bn ? -1 : (an > bn ? 1 : 0);
    });
    return list;
  }

  function findPerson(id) {
    var list = XP.loadPeople();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function savePersonFromChart(chart) {
    var f = state.form;
    var name = String(f.name || '').trim();
    if (!name) return null;
    var list = XP.loadPeople();
    var tomb = XP.loadTombstones();
    var birthRaw = chart.input.date + (chart.timeKnown ? ' ' + chart.input.time : '');
    var existing = null;
    if (f.personId) {
      for (var i = 0; i < list.length; i++) if (list[i].id === f.personId) { existing = list[i]; break; }
    }
    if (!existing) {
      for (var j = 0; j < list.length; j++) {
        if (list[j].name === name && list[j].birthRaw === birthRaw) { existing = list[j]; break; }
      }
    }
    var bt = null;
    if (chart.timeKnown) {
      var p = XP.parseYmd(chart.input.date), tm = XP.parseHM(chart.input.time);
      if (p && tm) bt = Date.UTC(p.y, p.mo - 1, p.d, tm.h, tm.mi) - 8 * 3600000;
    }
    var rec = XP.normalizePerson({
      id: existing ? existing.id : undefined,
      name: name,
      gender: f.gender,
      birthRaw: birthRaw,
      birthTime: bt,
      birthYearOnly: false,
      birthCalendar: '公历',
      birthLeap: false,
      relation: existing ? existing.relation : '',
      city: f.city === '__manual__' ? '' : f.city,
      residence: existing ? existing.residence : '',
      tzOffset: f.tzOffset,
      dst: f.dst,
      lat: chart.lat,
      lon: chart.lon,
      createdAt: existing ? existing.createdAt : Date.now(),
      updatedAt: Date.now()
    });
    var replaced = false;
    for (var k = 0; k < list.length; k++) {
      if (list[k].id === rec.id) { list[k] = rec; replaced = true; break; }
    }
    if (!replaced) list.push(rec);
    XP.savePeople(list);
    var tomb2 = tomb.filter(function (t) { return t && t.id !== rec.id; });
    if (tomb2.length !== tomb.length) XP.saveTombstones(tomb2);
    state.form.personId = rec.id;
    saveForm();
    return rec;
  }

  /* ================= 表单状态 ================= */

  function defaultForm() {
    return {
      personId: '', name: '', gender: '不便透露',
      date: '', time: '', timeAccuracy: 'exact', dst: 'no',
      city: '北京', lat: 39.9042, lon: 116.4074, tzOffset: 8,
      topics: []
    };
  }

  function normalizeForm(f) {
    var d = defaultForm();
    if (!f || typeof f !== 'object') return d;
    var out = {
      personId: typeof f.personId === 'string' ? f.personId : '',
      name: typeof f.name === 'string' ? f.name.slice(0, 30) : '',
      gender: GENDERS.indexOf(f.gender) >= 0 ? f.gender : '不便透露',
      date: XP.parseYmd(f.date) ? f.date : '',
      time: XP.parseHM(f.time) ? f.time : '',
      timeAccuracy: f.timeAccuracy === 'approx' ? 'approx' : (f.timeAccuracy === 'unknown' ? 'unknown' : 'exact'),
      dst: f.dst === 'yes' || f.dst === 'unsure' ? f.dst : 'no',
      city: typeof f.city === 'string' && f.city ? f.city : d.city,
      lat: typeof f.lat === 'number' && isFinite(f.lat) ? f.lat : null,
      lon: typeof f.lon === 'number' && isFinite(f.lon) ? f.lon : null,
      tzOffset: typeof f.tzOffset === 'number' && isFinite(f.tzOffset) ? f.tzOffset : 8,
      topics: Array.isArray(f.topics) ? f.topics.filter(function (t) { return XP.TOPICS.indexOf(t) >= 0; }) : []
    };
    return out;
  }

  function saveForm() { save(KEYS.form, state.form); }
  function saveRecords() { save(KEYS.records, records); }

  function formOpts() {
    var f = state.form;
    return {
      name: f.name, gender: f.gender, date: f.date, time: f.time, timeAccuracy: f.timeAccuracy,
      tzOffset: f.tzOffset, dst: f.dst, city: f.city === '__manual__' ? '' : f.city,
      lat: f.lat, lon: f.lon, topics: f.topics
    };
  }

  function previewHtml() {
    var f = state.form;
    if (!f.date) return '填好出生日期（阳历）后，这里会显示真太阳时与太阳/月亮/上升的落座。';
    var chart = XP.computeChart(formOpts());
    if (chart.error) return '<span class="xp-err">' + esc(chart.error) + '</span>';
    var parts = [];
    parts.push('太阳 <b>' + esc(chart.points[0].sign) + ' ' + esc(chart.points[0].degText) + '</b>');
    parts.push('月亮 <b>' + esc(chart.points[1].sign) + ' ' + esc(chart.points[1].degText) + '</b>');
    if (chart.asc) parts.push('上升 <b>' + esc(chart.asc.sign) + ' ' + esc(chart.asc.degText) + '</b>');
    var lines = [parts.join(' · ')];
    var meta = [];
    meta.push('钟表时间 ' + (chart.timeKnown ? chart.localText : chart.input.date + ' 12:00（时间未知按正午）'));
    meta.push(chart.tzLabel);
    if (chart.tst) meta.push('真太阳时 ' + chart.tst.text);
    lines.push(esc(meta.join(' · ')));
    if (!chart.hasGeo) lines.push('未填经纬度：只算行星落座与相位，不算上升/宫位。');
    if (chart.dst === 'unsure' && chart.alt) lines.push('该日期在夏令时区间内：会同时给出「采用 / 不采用夏令时」两套排盘。');
    if (chart.timeAccuracy === 'approx') lines.push('时间大概：会同时给出晚 30 分钟的备选盘。');
    return lines.join('<br>');
  }

  function updatePreview() {
    var el = document.getElementById('xp-preview');
    if (el) el.innerHTML = previewHtml();
  }

  function cityOptions(sel) {
    var groups = {};
    XP.CITIES.forEach(function (c) { (groups[c[3]] = groups[c[3]] || []).push(c[0]); });
    var html = '';
    Object.keys(groups).forEach(function (g) {
      html += '<optgroup label="' + esc(g) + '">' + groups[g].map(function (n) {
        return '<option value="' + esc(n) + '"' + (n === sel ? ' selected' : '') + '>' + esc(n) + '</option>';
      }).join('') + '</optgroup>';
    });
    html += '<option value="__manual__"' + (sel === '__manual__' ? ' selected' : '') + '>其他 / 手动输入经纬度</option>';
    return html;
  }

  function personOptions(sel) {
    var list = peopleList();
    var html = '<option value="">— 从人物库选择（可选）—</option>';
    list.forEach(function (p) {
      var label = p.name + (p.gender && p.gender !== '不便透露' ? '（' + p.gender + '）' : '') + (p.birthRaw ? ' · ' + p.birthRaw : '');
      html += '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(label) + '</option>';
    });
    html += '<option value="__new__">＋ 手动填写新人物</option>';
    return html;
  }

  function tzOptions(sel) {
    return XP.TZ_OPTIONS.map(function (o) {
      return '<option value="' + o.v + '"' + (o.v === sel ? ' selected' : '') + '>' + esc(o.label) + '</option>';
    }).join('');
  }

  /* ================= 渲染：表单 ================= */

  function renderForm() {
    var f = state.form;
    var html = '';

    html += '<div class="xp-card">' +
      '<div class="xp-card-head"><h3>人物库</h3><span>与六爻 / 择日互通</span></div>' +
      '<div class="xp-field"><label class="xp-label" for="xp-person">选择已保存的人物</label>' +
      '<select class="xp-select" id="xp-person" data-field="personId">' + personOptions(f.personId) + '</select></div>' +
      '<p class="xp-hint">在肥鱼六爻里添加的提问人、肥鱼择日里存过的当事人，这里都能直接选；排盘后也会自动存入人物库。</p>' +
      '</div>';

    html += '<div class="xp-card">' +
      '<div class="xp-card-head"><h3>出生信息</h3><span>阳历 · 钟表时间</span></div>' +
      '<div class="xp-row2">' +
        '<div class="xp-field"><label class="xp-label" for="xp-name">称呼（可选）</label>' +
          '<input class="xp-input" id="xp-name" type="text" data-field="name" value="' + esc(f.name) + '" placeholder="如：本人 / 小王" maxlength="30" autocomplete="off"></div>' +
        '<div class="xp-field"><span class="xp-label">性别（可选）</span><div class="xp-seg">' + GENDERS.map(function (g) {
          return '<button type="button" class="xp-seg-btn' + (f.gender === g ? ' active' : '') + '" data-action="pick-gender" data-gender="' + esc(g) + '">' + esc(g) + '</button>';
        }).join('') + '</div></div>' +
      '</div>' +
      '<div class="xp-row2">' +
        '<div class="xp-field"><label class="xp-label" for="xp-date">出生日期（阳历）</label>' +
          '<input class="xp-input" id="xp-date" type="date" data-field="date" value="' + esc(f.date) + '" min="1900-01-01" max="2100-12-31"></div>' +
        '<div class="xp-field"><label class="xp-label" for="xp-time">出生时间</label>' +
          '<input class="xp-input" id="xp-time" type="time" data-field="time" value="' + esc(f.time) + '"></div>' +
      '</div>' +
      '<div class="xp-field"><span class="xp-label">出生时间准确度</span><div class="xp-seg">' + ACCURACY.map(function (a) {
        return '<button type="button" class="xp-seg-btn' + (f.timeAccuracy === a.v ? ' active' : '') + '" data-action="pick-accuracy" data-v="' + a.v + '">' + esc(a.label) + '</button>';
      }).join('') + '</div>' +
        '<p class="xp-hint">上升星座对时间很敏感（约每 4 分钟移动 1°）。时间不准时，工具会给出两套读法。</p></div>' +
      '<div class="xp-field"><span class="xp-label">夏令时（出生时当地是否实行）</span><div class="xp-seg">' + DST_OPTS.map(function (o) {
        return '<button type="button" class="xp-seg-btn' + (f.dst === o.v ? ' active' : '') + '" data-action="pick-dst" data-v="' + o.v + '">' + esc(o.label) + '</button>';
      }).join('') + '</div>' +
        '<p class="xp-hint">中国只在 1986–1991 年实行过夏令时（4 月中旬至 9 月中旬）。不确定时选「不确定」，落在区间内会给出两套排盘。</p></div>' +
      '</div>';

    html += '<div class="xp-card">' +
      '<div class="xp-card-head"><h3>出生地与时间口径</h3><span>经纬度可留空</span></div>' +
      '<div class="xp-field"><label class="xp-label" for="xp-city">出生城市</label>' +
        '<select class="xp-select" id="xp-city" data-field="city">' + cityOptions(f.city) + '</select></div>' +
      '<div class="xp-row2">' +
        '<div class="xp-field"><label class="xp-label" for="xp-lat">纬度（可选）</label>' +
          '<input class="xp-input" id="xp-lat" type="number" inputmode="decimal" step="0.0001" min="-90" max="90" data-field="lat" value="' + (f.lat == null ? '' : esc(f.lat)) + '" placeholder="如 39.90"></div>' +
        '<div class="xp-field"><label class="xp-label" for="xp-lon">经度（可选）</label>' +
          '<input class="xp-input" id="xp-lon" type="number" inputmode="decimal" step="0.0001" min="-180" max="180" data-field="lon" value="' + (f.lon == null ? '' : esc(f.lon)) + '" placeholder="如 116.41"></div>' +
      '</div>' +
      '<div class="xp-field"><label class="xp-label" for="xp-tz">时区（出生地标准时间）</label>' +
        '<select class="xp-select" id="xp-tz" data-field="tzOffset">' + tzOptions(f.tzOffset) + '</select></div>' +
      '<p class="xp-hint">选城市会自动带出经纬度与时区，也可以手动改。经纬度都留空时只算行星落座与相位，不算上升、中天与宫位。</p>' +
      '</div>';

    html += '<div class="xp-card">' +
      '<div class="xp-card-head"><h3>关注议题</h3><span>可多选 · 可不选</span></div>' +
      '<div class="xp-chips">' + XP.TOPICS.map(function (t) {
        return '<button type="button" class="xp-chip' + (f.topics.indexOf(t) >= 0 ? ' active' : '') + '" data-action="pick-topic" data-topic="' + esc(t) + '">' + esc(t) + '</button>';
      }).join('') + '</div>' +
      '</div>';

    html += '<div class="xp-preview" id="xp-preview">' + previewHtml() + '</div>' +
      '<button type="button" class="btn primary xp-submit" data-action="compute" style="margin-top:12px">开始排盘</button>' +
      '<p class="xp-footnote">只做天文历算与相位/宫位计算，不预测吉凶；占星是一套自我理解的符号语言，仅供反思参考。</p>';

    return html;
  }

  /* ================= 渲染：结果 ================= */

  function planetRowHtml(p) {
    return '<div class="xp-row' + (p.key === 'node' || p.key === 'southNode' ? ' node' : '') + '">' +
      '<span class="xp-pname">' + esc(p.name) + '</span>' +
      '<span class="xp-psign">' + esc(p.sign) + ' ' + esc(p.degText) + '</span>' +
      '<span class="xp-phouse">' + (p.house ? '第 ' + p.house + ' 宫' : '—') + '</span>' +
      '<span class="xp-pretro">' + (p.retro && p.key !== 'node' && p.key !== 'southNode' ? '逆' : '') + '</span>' +
      '</div>';
  }

  function aspectRowHtml(a) {
    var na = XP.BODY_NAME[a.a] || a.a, nb = XP.BODY_NAME[a.b] || a.b;
    return '<div class="xp-aspect ' + a.nature + (a.orb <= 1 ? ' tight' : '') + '">' +
      '<span class="xp-a-left">' + esc(na) + '</span>' +
      '<span class="xp-a-name">' + esc(a.name) + '</span>' +
      '<span>' + esc(nb) + '</span>' +
      '<span class="xp-orb">' + esc(XP.fmtOrb(a.orb)) + '</span>' +
      '</div>';
  }

  function barsHtml(counts, keys, alt) {
    var max = 1;
    keys.forEach(function (k) { if (counts[k] > max) max = counts[k]; });
    return keys.map(function (k) {
      var w = Math.round((counts[k] / max) * 100);
      return '<div class="xp-bar-row"><span>' + esc(k) + '</span><span class="xp-bar-track"><span class="xp-bar-fill' + (alt ? ' alt' : '') + '" style="width:' + w + '%"></span></span><span class="xp-bar-num">' + counts[k] + '</span></div>';
    }).join('');
  }

  function altCardHtml(chart) {
    if (!chart.alt) return '';
    var ab = chart.alt.body;
    var lines = [];
    if (ab.asc) lines.push('上升 <b>' + esc(ab.asc.sign) + ' ' + esc(ab.asc.degText) + '</b> · 中天 <b>' + esc(ab.mc.sign) + ' ' + esc(ab.mc.degText) + '</b>');
    lines.push('月亮 <b>' + esc(ab.points[1].sign) + ' ' + esc(ab.points[1].degText) + '</b>' + (ab.points[1].house ? ' · 第 ' + ab.points[1].house + ' 宫' : ''));
    lines.push('太阳 <b>' + esc(ab.points[0].sign) + ' ' + esc(ab.points[0].degText) + '</b>' + (ab.points[0].house ? ' · 第 ' + ab.points[0].house + ' 宫' : ''));
    return '<div class="xp-card xp-alt">' +
      '<div class="xp-card-head"><h3>备选盘</h3><span>' + esc(chart.alt.label) + '</span></div>' +
      '<div class="xp-summary-line">' + lines.join('<br>') + '</div>' +
      '<p class="xp-hint" style="margin-top:8px">复制提示词时会把两套盘一起带上，让解读给出两套读法。</p>' +
      '</div>';
  }

  function renderResult() {
    var chart = state.result;
    if (!chart) return renderForm();
    var inp = chart.input;
    var html = '';
    html += '<div class="result-top"><h2>本命盘</h2><button type="button" class="link-btn" data-action="back-form">‹ 重新填写</button></div>';
    html += '<div class="xp-card xp-summary">' +
      '<div class="xp-summary-top"><span class="xp-name">' + esc(inp.name || '未填写称呼') + '</span>' +
        (inp.gender ? '<span class="tag">' + esc(inp.gender) + '</span>' : '') +
        '<span class="tag">' + esc(chart.localText) + (chart.timeKnown ? '' : '（时间未知）') + '</span>' +
        '<span class="tag">' + esc(chart.tzLabel) + '</span>' +
        '<span class="tag">' + esc(chart.city || '未填城市') + '</span>' +
        (chart.houses ? '<span class="tag">' + esc(chart.houses.system) + '</span>' : '<span class="tag">仅行星</span>') +
      '</div>' +
      '<div class="xp-summary-line"><b>' + esc(chart.summary) + '</b></div>' +
      '<div class="xp-summary-line">关注议题：' + esc(inp.topics.length ? inp.topics.join('、') : '未指定') + '</div>' +
      '</div>';
    html += '<div class="xp-actions">' +
      '<button type="button" class="btn primary wide" data-action="copy-prompt">复制解读提示词</button>' +
      '<button type="button" class="btn" data-action="copy-report">复制星盘报告</button>' +
      '<button type="button" class="btn" data-action="back-form">重新填写</button>' +
      '</div>';

    html += '<div class="xp-card">' +
      '<div class="xp-card-head"><h3>时间口径</h3><span>上升对时间敏感</span></div>' +
      '<ul class="xp-notes">' + XP.timeNoteLines(chart).map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' +
      '</div>';

    html += '<div class="xp-card">' +
      '<div class="xp-card-head"><h3>行星落座落宫</h3><span>10 行星 + 南北交点</span></div>' +
      '<div class="xp-table">' + chart.points.map(planetRowHtml).join('') + planetRowHtml(chart.node) + planetRowHtml(chart.southNode) + '</div>' +
      (chart.asc ? '<div class="xp-angles">上升 <b>' + esc(chart.asc.sign) + ' ' + esc(chart.asc.degText) + '</b> · 中天 <b>' + esc(chart.mc.sign) + ' ' + esc(chart.mc.degText) + '</b></div>' : '<div class="xp-angles">未提供经纬度：未计算上升与中天</div>') +
      '</div>';

    html += '<div class="xp-card">' +
      '<div class="xp-card-head"><h3>主要相位</h3><span>' + chart.aspects.length + ' 个 · 容许度见右</span></div>' +
      (chart.aspects.length ? '<div class="xp-aspect-list">' + chart.aspects.map(aspectRowHtml).join('') + '</div>' : '<p class="xp-hint">无主要相位</p>') +
      (chart.nodeAspects.length ? '<div class="xp-angles">交点相位：' + chart.nodeAspects.map(function (a) { return esc(XP.BODY_NAME[a.a]) + ' ' + esc(a.name) + ' 北交点（' + esc(XP.fmtOrb(a.orb)) + '）'; }).join('；') + '</div>' : '') +
      '</div>';

    var pl = XP.patternLines(chart);
    html += '<div class="xp-card">' +
      '<div class="xp-card-head"><h3>格局</h3><span>大三角 / T 三角 / 群星 / 空宫</span></div>' +
      (pl.length ? '<ul class="xp-notes">' + pl.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' : '<p class="xp-hint">无明显格局</p>') +
      '</div>';

    html += '<div class="xp-card">' +
      '<div class="xp-card-head"><h3>元素与模式</h3><span>按 10 行星计</span></div>' +
      '<div class="xp-bars">' + barsHtml(chart.elements, XP.ELEMENTS, false) + '</div>' +
      '<div class="xp-bars" style="margin-top:10px">' + barsHtml(chart.modalities, XP.MODALITIES, true) + '</div>' +
      (chart.hemispheres ? '<div class="xp-angles">半球：东 ' + chart.hemispheres.east + ' / 西 ' + chart.hemispheres.west + '；南 ' + chart.hemispheres.south + ' / 北 ' + chart.hemispheres.north + '</div>' : '') +
      '</div>';

    html += altCardHtml(chart);
    html += '<p class="xp-footnote">' + esc(REF_NOTE) + '</p>';
    return html;
  }

  /* ================= 渲染：历史 ================= */

  function sortedRecords() {
    return records.slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }

  function historyItemHtml(rec) {
    var sm = rec.summary || {};
    return '<div class="swipe-row" data-id="' + esc(rec.id) + '">' +
      '<button type="button" class="swipe-del" data-action="delete-record" data-id="' + esc(rec.id) + '" aria-label="删除这条记录">删除</button>' +
      '<div class="swipe-content"><button type="button" class="history-item" data-action="open-record" data-id="' + esc(rec.id) + '">' +
        '<span class="hi-body">' +
          '<span class="hi-top"><span>' + esc(formatDateTime(rec.createdAt)) + '</span><span>' + esc(rec.inputs.date || '') + '</span></span>' +
          '<span class="hi-main">' + esc(sm.name || '未填写称呼') + ' · ' + esc(sm.line || '') + '</span>' +
          '<span class="hi-tags"><span class="tag">' + esc(rec.inputs.city || '未填城市') + '</span>' + (rec.inputs.topics && rec.inputs.topics.length ? '<span class="tag">' + esc(rec.inputs.topics.join('、')) + '</span>' : '') + '</span>' +
          '<span class="hi-note">' + esc(rec.inputs.date + (rec.inputs.time ? ' ' + rec.inputs.time : '（时间未知）')) + ' · ' + esc(XP.tzLabel(rec.inputs.tzOffset)) + '</span>' +
        '</span><span class="hi-arrow">›</span>' +
      '</button></div></div>';
  }

  function renderHistory() {
    var html = '<div class="history-head"><h2>历史记录</h2><span class="count">' + records.length + ' 条</span></div>';
    html += '<div class="history-tools">' +
      '<button type="button" class="btn" data-action="export"' + (records.length ? '' : ' disabled') + '>导出备份</button>' +
      '<button type="button" class="btn" data-action="import">导入备份</button></div>';
    html += '<input type="file" id="import-file" accept="application/json,.json" hidden>';
    if (!records.length) {
      html += '<div class="empty"><div class="empty-logo" aria-hidden="true"></div>还没有星盘记录。<br>去「排盘」页填一次，结果会自动保存在这里。</div>';
      return html;
    }
    html += '<div class="history-list">' + sortedRecords().map(historyItemHtml).join('') + '</div>' +
      '<p class="swipe-hint">左滑单条记录可删除</p>';
    return html;
  }

  /* ================= 渲染：弹层 ================= */

  function infoHtml() {
    return '<h2 id="modal-title">计算口径与说明</h2>' +
      '<div class="xp-info-sec"><h3>时间口径</h3><p>出生日期按阳历填写；出生时间按出生地钟表时间填写，再按所选时区与夏令时换算为世界时。真太阳时 = 钟表时间 + 经度差（每 1° 约 4 分钟）+ 均时差，用于核对时间口径，不改变排盘结果。中国只在 1986–1991 年实行过夏令时（1986: 5/4–9/14；1987: 4/12–9/13；1988: 4/10–9/11；1989: 4/16–9/17；1990: 4/15–9/16；1991: 4/14–9/15）。</p></div>' +
      '<div class="xp-info-sec"><h3>行星与宫位</h3><p>太阳、月亮、水星、金星、火星、木星、土星、天王星、海王星、冥王星的地心黄经，以及北交点（平交点）与南交点。宫位采用普拉西度制（Placidus），高纬度（|纬度| ≥ 66°）回退等宫制；经纬度留空时只算行星落座与相位，不算上升、中天与宫位。</p></div>' +
      '<div class="xp-info-sec"><h3>相位与容许度</h3><p>合相 0°、六合 60°、刑相 90°、三合 120°、冲相 180°。基础容许度：合/三合/冲 8°，刑 7°，六合 6°；涉及上升/中天或天王/海王/冥王时各减 2°，涉及太阳/月亮时加 1°，最低 3°。交点相位只取合/冲、容许度 3°。</p></div>' +
      '<div class="xp-info-sec"><h3>格局</h3><p>大三角：三颗行星两两三合且同元素；T 三角：两颗行星对冲、第三颗同时刑两者；群星：同一星座或同一宫有 3 颗及以上行星；空宫：没有行星落入的宫位。凯龙星未计算，可在解读时自行补充。</p></div>' +
      '<div class="xp-info-sec"><h3>时间不准时</h3><p>上升星座约每 4 分钟移动 1°，时间不准会影响上升、中天与宫位。时间「大概 ±30 分」会给晚 30 分钟的备选盘；「不知道」按正午 12:00 排盘并提示只按行星落座读；夏令时「不确定」且日期落在 1986–1991 年区间内时，会给采用/不采用夏令时两套排盘。</p></div>' +
      '<div class="xp-info-sec"><h3>人物库</h3><p>人物库与肥鱼六爻、肥鱼择日互通：在六爻里添加的提问人、择日里存过的当事人，这里都能直接选；星盘排盘后也会自动存入人物库。</p></div>' +
      '<div class="xp-info-sec warn"><h3>参考声明</h3><p>' + esc(REF_NOTE) + '</p></div>' +
      '<div class="modal-actions"><button type="button" class="btn primary" data-action="modal-close">知道了</button></div>';
  }

  function renderModal() {
    var root = document.getElementById('modal-root');
    var m = state.modal;
    if (!m) {
      root.innerHTML = '';
      document.body.classList.remove('modal-open');
      return;
    }
    document.body.classList.add('modal-open');
    var html = '';
    if (m.type === 'onboarding') {
      html = '<div class="modal-backdrop"><div class="modal onboard" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
        '<div class="onboard-logo" aria-hidden="true"></div>' +
        '<p class="onboard-brand">肥鱼星盘</p>' +
        '<h2 id="modal-title">现代心理占星 · 本命盘解读</h2>' +
        '<p class="modal-desc">输入阳历出生日期、出生时间、夏令时与出生城市，自动排出十大行星落座落宫、上升中天、主要相位与格局，并生成可直接复制给 AI 的解读提示词与星盘数据报告。</p>' +
        '<p class="modal-note">本工具只做天文历算与相位/宫位计算，不预测吉凶。占星不是科学预测，而是一套自我理解的符号语言，仅供反思参考。</p>' +
        '<div class="modal-actions"><button type="button" class="btn primary" data-action="onboard-confirm">确认并开始</button></div>' +
        '</div></div>';
    } else if (m.type === 'info') {
      html = '<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' + infoHtml() + '</div></div>';
    } else if (m.type === 'confirm') {
      html = '<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
        '<h2 id="modal-title">' + esc(m.title) + '</h2>' +
        '<p class="modal-desc">' + esc(m.message) + '</p>' +
        '<div class="modal-actions"><button type="button" class="btn" data-action="confirm-cancel">取消</button>' +
        '<button type="button" class="btn ' + (m.danger ? 'danger' : 'primary') + '" data-action="confirm-ok">' + esc(m.confirmText || '确定') + '</button></div>' +
        '</div></div>';
    }
    root.innerHTML = html;
  }

  function showConfirm(opts) {
    return new Promise(function (resolve) {
      confirmResolver = resolve;
      state.modal = {
        type: 'confirm',
        title: opts.title || '请确认',
        message: opts.message || '',
        confirmText: opts.confirmText || '确定',
        danger: !!opts.danger
      };
      renderModal();
    });
  }

  function closeConfirm(result) {
    state.modal = null;
    renderModal();
    if (confirmResolver) {
      var r = confirmResolver;
      confirmResolver = null;
      r(result);
    }
  }

  /* ================= 渲染：主入口 ================= */

  function renderTabs() {
    var a = document.getElementById('tab-chart');
    var b = document.getElementById('tab-history');
    if (a) a.classList.toggle('active', state.tab === 'chart');
    if (b) b.classList.toggle('active', state.tab === 'history');
  }

  function render() {
    var main = document.getElementById('main');
    var html = '';
    if (state.tab === 'history') html = renderHistory();
    else if (state.view === 'result' && state.result) html = renderResult();
    else html = renderForm();
    main.innerHTML = html;
    renderTabs();
    renderModal();
  }

  /* ================= 业务动作 ================= */

  function setTab(tab) {
    state.tab = tab === 'history' ? 'history' : 'chart';
    closeSwipeRows(null);
    render();
    window.scrollTo(0, 0);
  }

  function applyPerson(id) {
    var p = findPerson(id);
    if (!p) return;
    var f = state.form;
    f.personId = p.id;
    f.name = p.name || '';
    f.gender = GENDERS.indexOf(p.gender) >= 0 ? p.gender : '不便透露';
    var b = XP.personToBirth(p);
    if (b) {
      f.date = b.date;
      f.time = b.time || '';
      if (b.yearOnly) f.timeAccuracy = 'unknown';
    }
    if (p.city && XP.getCity(p.city)) {
      f.city = p.city;
      f.lat = p.lat != null ? p.lat : XP.getCity(p.city).lat;
      f.lon = p.lon != null ? p.lon : XP.getCity(p.city).lon;
    } else if (p.lat != null && p.lon != null) {
      f.city = '__manual__';
      f.lat = p.lat; f.lon = p.lon;
    }
    if (typeof p.tzOffset === 'number') f.tzOffset = p.tzOffset;
    if (p.dst === 'yes' || p.dst === 'unsure') f.dst = p.dst;
    saveForm();
    render();
    if (b && b.yearOnly) toast('该人物只填了出生年份，日期按 1 月 1 日、时间按未知处理');
    else if (p.birthCalendar === '农历') toast('已按农历换算为阳历：' + (b ? b.date : ''));
    else toast('已带入人物：' + p.name);
  }

  function recordKey(inputs) {
    return [inputs.name || '', inputs.gender || '', inputs.date || '', inputs.time || '', inputs.timeAccuracy || '', inputs.tzOffset, inputs.dst || '', inputs.city || '', inputs.lat == null ? '' : inputs.lat, inputs.lon == null ? '' : inputs.lon, (inputs.topics || []).join(',')].join('|');
  }

  function saveRecordFromInputs(inputs, chart) {
    var key = recordKey(inputs);
    var existing = null;
    for (var i = 0; i < records.length; i++) if (recordKey(records[i].inputs) === key) { existing = records[i]; break; }
    var recObj = {
      id: existing ? existing.id : newId(),
      createdAt: Date.now(),
      inputs: inputs,
      summary: { name: inputs.name || '', line: chart.summary, sun: chart.points[0].sign, moon: chart.points[1].sign, asc: chart.asc ? chart.asc.sign : '' }
    };
    if (existing) records.splice(records.indexOf(existing), 1);
    records.unshift(recObj);
    saveRecords();
    return recObj.id;
  }

  function computeAndShow() {
    var f = state.form;
    if (!f.date) {
      toast('请先填写出生日期（阳历）');
      var di = document.getElementById('xp-date');
      if (di) di.focus();
      return;
    }
    if (f.timeAccuracy !== 'unknown' && !f.time) {
      toast('请填写出生时间，或把准确度选为「不知道」');
      var ti = document.getElementById('xp-time');
      if (ti) ti.focus();
      return;
    }
    var inputs = {
      name: f.name.trim(), gender: f.gender, date: f.date, time: f.timeAccuracy === 'unknown' ? '' : f.time,
      timeAccuracy: f.timeAccuracy, tzOffset: f.tzOffset, dst: f.dst,
      city: f.city === '__manual__' ? '' : f.city, lat: f.lat, lon: f.lon, topics: f.topics.slice()
    };
    var chart = XP.computeChart(inputs);
    if (chart.error) { toast(chart.error); return; }
    var id = saveRecordFromInputs(inputs, chart);
    var saved = savePersonFromChart(chart);
    if (saved) inputs.personId = saved.id;
    state.result = chart;
    state.resultId = id;
    state.resultInputs = inputs;
    state.resultFromRecord = false;
    state.view = 'result';
    render();
    window.scrollTo(0, 0);
    if (saved) toast('已排盘，并存入人物库：' + saved.name);
  }

  function backToForm() {
    if (state.resultFromRecord && state.resultInputs) {
      state.form = normalizeForm(state.resultInputs);
      saveForm();
    }
    state.view = 'form';
    state.result = null;
    state.resultId = null;
    state.resultFromRecord = false;
    render();
    window.scrollTo(0, 0);
  }

  function openRecord(id) {
    var rec = null;
    for (var i = 0; i < records.length; i++) if (records[i].id === id) { rec = records[i]; break; }
    if (!rec) return;
    var chart = XP.computeChart(rec.inputs);
    if (chart.error) { toast(chart.error); return; }
    state.result = chart;
    state.resultId = id;
    state.resultInputs = rec.inputs;
    state.resultFromRecord = true;
    state.view = 'result';
    state.tab = 'chart';
    render();
    window.scrollTo(0, 0);
  }

  function deleteRecord(id) {
    var rec = null;
    for (var i = 0; i < records.length; i++) if (records[i].id === id) { rec = records[i]; break; }
    if (!rec) return;
    showConfirm({
      title: '删除这条记录？',
      message: '将删除 ' + formatDateTime(rec.createdAt) + ' 的「' + (rec.summary && rec.summary.name ? rec.summary.name : '未填写称呼') + ' · ' + (rec.inputs.date || '') + '」星盘记录，删除后无法恢复。',
      confirmText: '删除',
      danger: true
    }).then(function (ok) {
      if (!ok) { closeSwipeRows(null); return; }
      records = records.filter(function (r) { return r.id !== id; });
      saveRecords();
      if (state.resultId === id) state.resultId = null;
      render();
      toast('已删除');
    });
  }

  function isValidRecord(r) {
    return !!(r && typeof r === 'object' && typeof r.id === 'string' && r.id && r.inputs && typeof r.inputs === 'object' && XP.parseYmd(r.inputs.date));
  }

  function normalizeRecord(r) {
    var inp = r.inputs || {};
    var sm = r.summary && typeof r.summary === 'object' ? r.summary : {};
    return {
      id: r.id,
      createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
      inputs: {
        name: String(inp.name || ''), gender: GENDERS.indexOf(inp.gender) >= 0 ? inp.gender : '不便透露',
        date: inp.date, time: typeof inp.time === 'string' ? inp.time : '',
        timeAccuracy: inp.timeAccuracy === 'approx' ? 'approx' : (inp.timeAccuracy === 'unknown' ? 'unknown' : 'exact'),
        tzOffset: typeof inp.tzOffset === 'number' && isFinite(inp.tzOffset) ? inp.tzOffset : 8,
        dst: inp.dst === 'yes' || inp.dst === 'unsure' ? inp.dst : 'no',
        city: typeof inp.city === 'string' ? inp.city : '',
        lat: typeof inp.lat === 'number' && isFinite(inp.lat) ? inp.lat : null,
        lon: typeof inp.lon === 'number' && isFinite(inp.lon) ? inp.lon : null,
        topics: Array.isArray(inp.topics) ? inp.topics.filter(function (t) { return XP.TOPICS.indexOf(t) >= 0; }) : []
      },
      summary: { name: String(sm.name || ''), line: String(sm.line || ''), sun: String(sm.sun || ''), moon: String(sm.moon || ''), asc: String(sm.asc || '') }
    };
  }

  function exportRecords() {
    var payload = { app: '肥鱼星盘', version: 1, exportedAt: new Date().toISOString(), records: records };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '肥鱼星盘记录-' + formatFileStamp(new Date()) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('已导出 ' + records.length + ' 条记录');
  }

  function importRecords(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        var list = Array.isArray(data) ? data : (data && Array.isArray(data.records) ? data.records : null);
        if (!list) throw new Error('bad format');
        var existing = {};
        records.forEach(function (r) { existing[r.id] = true; });
        var added = 0, skipped = 0, invalid = 0;
        list.forEach(function (raw) {
          if (!isValidRecord(raw)) { invalid++; return; }
          if (existing[raw.id]) { skipped++; return; }
          records.push(normalizeRecord(raw));
          existing[raw.id] = true;
          added++;
        });
        saveRecords();
        render();
        var msg = '导入完成：新增 ' + added + ' 条';
        if (skipped) msg += '，跳过重复 ' + skipped + ' 条';
        if (invalid) msg += '，忽略无效 ' + invalid + ' 条';
        toast(msg);
      } catch (e) {
        toast('导入失败：文件不是有效的 JSON 备份');
      }
    };
    reader.onerror = function () { toast('读取文件失败'); };
    reader.readAsText(file);
  }

  function confirmOnboarding() {
    settings = { onboarded: true, at: Date.now() };
    save(KEYS.settings, settings);
    state.modal = null;
    renderModal();
  }

  /* ================= 左滑删除 ================= */

  var SWIPE_DEL_W = 84;
  var swipeState = null;
  var swipeSuppressClick = false;

  function closeSwipeRows(except) {
    var rows = document.querySelectorAll('.swipe-row.open');
    for (var i = 0; i < rows.length; i++) {
      if (rows[i] === except) continue;
      rows[i].classList.remove('open');
      var c = rows[i].querySelector('.swipe-content');
      if (c) { c.style.transition = ''; c.style.transform = ''; }
    }
  }

  document.addEventListener('pointerdown', function (e) {
    swipeSuppressClick = false;
    var t = e.target;
    if (!t || !t.closest) return;
    var content = t.closest('.swipe-content');
    if (!content) {
      if (!t.closest('.swipe-del')) closeSwipeRows(null);
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var row = content.parentNode;
    var isOpen = row.classList.contains('open');
    swipeState = {
      row: row, content: content, startX: e.clientX, startY: e.clientY,
      base: isOpen ? -SWIPE_DEL_W : 0, offset: isOpen ? -SWIPE_DEL_W : 0,
      dragging: false, pointerId: e.pointerId
    };
  });

  document.addEventListener('pointermove', function (e) {
    var s = swipeState;
    if (!s || e.pointerId !== s.pointerId) return;
    var dx = e.clientX - s.startX;
    var dy = e.clientY - s.startY;
    if (!s.dragging) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) { swipeState = null; return; }
      s.dragging = true;
      closeSwipeRows(s.row);
      s.content.style.transition = 'none';
      try { s.content.setPointerCapture(e.pointerId); } catch (err) {}
    }
    var off = s.base + dx;
    if (off > 0) off = 0;
    if (off < -SWIPE_DEL_W) off = -SWIPE_DEL_W;
    s.offset = off;
    s.content.style.transform = 'translateX(' + off + 'px)';
  });

  function endSwipe(e, cancelled) {
    var s = swipeState;
    if (!s || e.pointerId !== s.pointerId) return;
    swipeState = null;
    if (!s.dragging) return;
    swipeSuppressClick = true;
    s.content.style.transition = '';
    s.content.style.transform = '';
    var open = cancelled ? s.base !== 0 : s.offset <= -SWIPE_DEL_W / 2;
    s.row.classList.toggle('open', open);
  }

  document.addEventListener('pointerup', function (e) { endSwipe(e, false); });
  document.addEventListener('pointercancel', function (e) { endSwipe(e, true); });

  /* ================= 事件 ================= */

  document.addEventListener('click', function (e) {
    if (swipeSuppressClick) { swipeSuppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) {
      closeSwipeRows(null);
      if (e.target && e.target.classList && e.target.classList.contains('modal-backdrop')) {
        if (state.modal && state.modal.type === 'confirm') closeConfirm(false);
        else if (state.modal && state.modal.type === 'info') { state.modal = null; renderModal(); }
      }
      return;
    }
    var action = el.getAttribute('data-action');
    switch (action) {
      case 'tab': setTab(el.getAttribute('data-tab')); break;
      case 'info': state.modal = { type: 'info' }; renderModal(); break;
      case 'modal-close': state.modal = null; renderModal(); break;
      case 'onboard-confirm': confirmOnboarding(); break;
      case 'confirm-ok': closeConfirm(true); break;
      case 'confirm-cancel': closeConfirm(false); break;
      case 'pick-gender': state.form.gender = el.getAttribute('data-gender'); saveForm(); render(); break;
      case 'pick-accuracy': state.form.timeAccuracy = el.getAttribute('data-v'); saveForm(); render(); break;
      case 'pick-dst': state.form.dst = el.getAttribute('data-v'); saveForm(); render(); break;
      case 'pick-topic': {
        var t = el.getAttribute('data-topic');
        var idx = state.form.topics.indexOf(t);
        if (idx >= 0) state.form.topics.splice(idx, 1); else state.form.topics.push(t);
        saveForm(); render();
        break;
      }
      case 'compute': computeAndShow(); break;
      case 'back-form': backToForm(); break;
      case 'copy-prompt': if (state.result) copyText(XP.buildPrompt(state.result)); break;
      case 'copy-report': if (state.result) copyText(XP.buildReport(state.result)); break;
      case 'open-record': openRecord(el.getAttribute('data-id')); break;
      case 'delete-record': deleteRecord(el.getAttribute('data-id')); break;
      case 'export': exportRecords(); break;
      case 'import': { var fi = document.getElementById('import-file'); if (fi) fi.click(); break; }
    }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var field = t.getAttribute('data-field');
    if (!field) return;
    if (field === 'name') { state.form.name = t.value; saveForm(); return; }
    if (field === 'date') { state.form.date = t.value; saveForm(); updatePreview(); return; }
    if (field === 'time') { state.form.time = t.value; saveForm(); updatePreview(); return; }
    if (field === 'lat') { state.form.lat = t.value === '' ? null : parseFloat(t.value); if (isNaN(state.form.lat)) state.form.lat = null; saveForm(); updatePreview(); return; }
    if (field === 'lon') { state.form.lon = t.value === '' ? null : parseFloat(t.value); if (isNaN(state.form.lon)) state.form.lon = null; saveForm(); updatePreview(); return; }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.id === 'import-file' && t.files && t.files[0]) { importRecords(t.files[0]); t.value = ''; return; }
    var field = t.getAttribute('data-field');
    if (!field) return;
    if (field === 'personId') {
      var v = t.value;
      if (v === '__new__') {
        state.form.personId = '';
        saveForm();
        render();
      } else if (v) {
        applyPerson(v);
      } else {
        var d = defaultForm();
        state.form.personId = '';
        state.form.name = '';
        state.form.gender = '不便透露';
        state.form.date = '';
        state.form.time = '';
        state.form.timeAccuracy = 'exact';
        state.form.dst = 'no';
        state.form.city = d.city;
        state.form.lat = d.lat;
        state.form.lon = d.lon;
        state.form.tzOffset = d.tzOffset;
        saveForm();
        render();
      }
      return;
    }
    if (field === 'city') {
      var c = t.value;
      state.form.city = c;
      if (c !== '__manual__') {
        var city = XP.getCity(c);
        if (city) {
          state.form.lat = city.lat;
          state.form.lon = city.lon;
          state.form.tzOffset = city.tz;
        }
      }
      saveForm();
      render();
      return;
    }
    if (field === 'tzOffset') {
      state.form.tzOffset = parseFloat(t.value);
      if (isNaN(state.form.tzOffset)) state.form.tzOffset = 8;
      saveForm();
      updatePreview();
      return;
    }
    if (field === 'date' || field === 'time') {
      state.form[field] = t.value;
      saveForm();
      updatePreview();
      return;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.modal) {
      if (state.modal.type === 'confirm') closeConfirm(false);
      else if (state.modal.type === 'info') { state.modal = null; renderModal(); }
    }
  });

  /* ================= 启动 ================= */

  function init() {
    records = load(KEYS.records, []);
    if (!Array.isArray(records)) records = [];
    records = records.filter(isValidRecord).map(normalizeRecord);
    settings = load(KEYS.settings, null);
    state.form = normalizeForm(load(KEYS.form, null));
    if (state.form.personId && !findPerson(state.form.personId)) state.form.personId = '';
    if (!settings) state.modal = { type: 'onboarding' };
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
