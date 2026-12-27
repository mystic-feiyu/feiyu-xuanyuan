/* 肥鱼玄玄 · 外壳逻辑：首页 + 三个内置模块（六爻 / 择日 / 星盘）+ 23 个提示词工具 + 记录（人物库） */
(function () {
  'use strict';

  var PT = window.PTCore;
  var P = window.FYPeople;
  var APP_VERSION = '2.01';
  var REF_NOTE = '只做历法/星象计算与提示词整理，不预测吉凶，也不替代专业意见。占星、八字、塔罗等均非科学预测，仅供文化研究与自我反思参考；现实中的选择请结合自身处境、专业意见与实际行动。';

  var frame = document.getElementById('xy-frame');
  var home = document.getElementById('xy-home');
  var toolView = document.getElementById('xy-tool');
  var peopleView = document.getElementById('xy-people');
  var back = document.getElementById('xy-back');
  var title = document.getElementById('xy-title');
  var sub = document.getElementById('xy-sub');
  var pill = document.getElementById('xy-pill');
  var fab = document.getElementById('xy-fab');
  var modalRoot = document.getElementById('xy-modal-root');
  var toastEl = document.getElementById('xy-toast');

  var view = 'home';
  var current = null;
  var curTool = null;
  var toolValues = {};
  var toolPicks = {};
  var toolResult = null;
  var modal = null;
  var confirmResolver = null;
  var toastTimer = null;
  var suppressClick = false;

  var MODULES = {
    liuyao: { title: '肥鱼六爻', sub: '如实记录 · 自动排卦', tileSub: '如实记录 · 自动排卦', pill: '口径', pillAction: 'settings', srcId: 'xy-src-liuyao' },
    zr: { title: '肥鱼择日', sub: '中西择时顾问 · 只算不卜', tileSub: '中西择时 · 只算不卜', pill: '说明', pillAction: 'info', srcId: 'xy-src-zr' },
    xp: { title: '肥鱼星盘', sub: '现代心理占星 · 本命盘解读', tileSub: '心理占星 · 本命盘', pill: '说明', pillAction: 'info', srcId: 'xy-src-xp' }
  };

  var MOD_KEY = 'xy_modules_v1';
  var DEFAULT_MODULES = [
    { id: 'm-liuyao', target: 'liuyao', name: '肥鱼六爻', sub: '如实记录 · 自动排卦', icon: 'logo' },
    { id: 'm-zr', target: 'zr', name: '肥鱼择日', sub: '中西择时 · 只算不卜', icon: 'logo' },
    { id: 'm-xp', target: 'xp', name: '肥鱼星盘', sub: '心理占星 · 本命盘', icon: 'logo' }
  ];

  var BUILTIN = [
    { id: 'e4', cat: '东玄', code: 'E4', name: '六爻问卦', sub: '如实记录 · 自动排卦', module: 'liuyao' },
    { id: 'e10', cat: '东玄', code: 'E10', name: '黄历择日', sub: '中西择时 · 只算不卜', module: 'zr' },
    { id: 'w1', cat: '西玄', code: 'W1', name: '本命星盘', sub: '现代心理占星 · 本命盘', module: 'xp' },
    { id: 'c3', cat: '中西合参', code: 'C3', name: '中西合参择吉', sub: '黄历 + 星象交集', module: 'zr' }
  ];

  var TOOL_PERSON = {
    e1: { slots: [{ pick: 'birth', gender: 'gender', city: 'city', calendar: 'calendar', leap: 'leap', lon: 'lon' }] },
    e2: { slots: [
      { label: 'A', pick: 'birthA', gender: 'genderA', city: 'cityA' },
      { label: 'B', pick: 'birthB', gender: 'genderB', city: 'cityB' }
    ] },
    e3: { slots: [{ pick: 'birth', gender: 'gender', city: 'city', calendar: 'calendar', leap: 'leap', calMap: { '公历': '阳历' } }] },
    e9: { slots: [{ pick: 'birth', gender: 'gender', city: 'city', name: 'name' }] },
    w2: { slots: [
      { label: 'A', date: 'dateA', time: 'timeA', city: 'cityA', gender: 'genderA' },
      { label: 'B', date: 'dateB', time: 'timeB', city: 'cityB', gender: 'genderB' }
    ] },
    w3: { slots: [{ date: 'date', time: 'time', city: 'city' }] },
    w8: { slots: [{ date: 'date', name: 'name' }] },
    w10: { slots: [{ date: 'date', city: 'city' }] },
    c1: { slots: [{ date: 'date', time: 'time', city: 'city', gender: 'gender', lon: 'lon' }] },
    c2: { slots: [{ date: 'date', time: 'time', city: 'city', residence: 'nowCity' }] }
  };

  var CATS = [
    { key: '东玄', label: '东玄', glyph: '☰', note: '八字 · 紫微 · 梅花 · 奇门 · 风水 · 相术 · 姓名 · 灵签 · 小六壬' },
    { key: '西玄', label: '西玄', glyph: '✦', note: '占星 · 塔罗 · 雷诺曼 · 数字命理 · 卢恩 · 玛雅 · 脉轮' },
    { key: '中西合参', label: '中西合参', glyph: '☯', note: '交叉对读 · 年度节奏 · 话术体检' }
  ];

  /* ================= 基础工具 ================= */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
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
      navigator.clipboard.writeText(text).then(function () { toast('已复制到剪贴板'); }, function () {
        if (fallback()) toast('已复制到剪贴板'); else toast('复制失败，请长按选择文本');
      });
    } else {
      if (fallback()) toast('已复制到剪贴板'); else toast('复制失败，请长按选择文本');
    }
  }

  function loadToolValues() {
    try {
      var raw = localStorage.getItem('xy_tool_values_v1');
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  function saveToolValues() {
    try { localStorage.setItem('xy_tool_values_v1', JSON.stringify(toolValues)); } catch (e) {}
  }
  function loadToolPicks() {
    try {
      var raw = localStorage.getItem('xy_tool_picks_v1');
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  function saveToolPicks() {
    try { localStorage.setItem('xy_tool_picks_v1', JSON.stringify(toolPicks)); } catch (e) {}
  }

  /* ================= 首页 ================= */

  function allTools() {
    var list = [];
    BUILTIN.forEach(function (b) { list.push(b); });
    PT.TOOLS.forEach(function (t) { list.push({ id: t.id, cat: t.cat, code: t.code, name: t.name, sub: t.sub }); });
    return list;
  }

  function targetDefaults(target) {
    if (MODULES[target]) return { name: MODULES[target].title, sub: MODULES[target].tileSub };
    var t = PT.TOOL_MAP[target];
    if (t) return { name: t.name, sub: t.sub };
    return { name: '', sub: '' };
  }

  function targetLabel(target) {
    if (MODULES[target]) return '内置模块 · ' + MODULES[target].title;
    var t = PT.TOOL_MAP[target];
    if (t) return '提示词工具 · ' + t.code + ' ' + t.name;
    return target;
  }

  function firstChar(name) {
    var s = String(name == null ? '' : name).trim();
    if (!s) return '模';
    return typeof Array.from === 'function' ? (Array.from(s)[0] || '模') : s.charAt(0);
  }

  function normalizeModule(m) {
    if (!m || typeof m !== 'object') return null;
    var target = typeof m.target === 'string' ? m.target : '';
    if (!MODULES[target] && !PT.TOOL_MAP[target]) return null;
    var d = targetDefaults(target);
    var name = typeof m.name === 'string' && m.name.trim() ? m.name.trim().slice(0, 10) : d.name;
    var sub = typeof m.sub === 'string' ? m.sub.trim().slice(0, 20) : d.sub;
    return {
      id: typeof m.id === 'string' && m.id ? m.id : ('m-' + Math.random().toString(36).slice(2, 8)),
      target: target,
      name: name,
      sub: sub,
      icon: m.icon === 'text' ? 'text' : 'logo'
    };
  }

  function defaultModules() {
    return DEFAULT_MODULES.map(function (m) { return { id: m.id, target: m.target, name: m.name, sub: m.sub, icon: m.icon }; });
  }

  function loadModules() {
    try {
      var raw = localStorage.getItem(MOD_KEY);
      if (raw == null) return defaultModules();
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return defaultModules();
      var out = [];
      arr.forEach(function (x) { var n = normalizeModule(x); if (n) out.push(n); });
      return out;
    } catch (e) { return defaultModules(); }
  }

  function saveModules(list) {
    try { localStorage.setItem(MOD_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function findModule(id) {
    var list = loadModules();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function targetOptionsHtml(sel) {
    var h = '<optgroup label="内置模块">' + ['liuyao', 'zr', 'xp'].map(function (k) {
      return '<option value="' + k + '"' + (sel === k ? ' selected' : '') + '>' + esc(MODULES[k].title) + '</option>';
    }).join('') + '</optgroup>';
    CATS.forEach(function (cat) {
      var items = PT.TOOLS.filter(function (t) { return t.cat === cat.key; });
      if (!items.length) return;
      h += '<optgroup label="' + esc(cat.label) + ' · 提示词工具">' + items.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (sel === t.id ? ' selected' : '') + '>' + esc(t.code + ' ' + t.name) + '</option>';
      }).join('') + '</optgroup>';
    });
    return h;
  }

  function countArr(key) {
    try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return Array.isArray(v) ? v.length : 0; } catch (e) { return 0; }
  }

  function renderHome() {
    var html = '<div class="xy-home-inner">';
    html += '<div class="xy-hero">' +
      '<div class="xy-hero-main"><h2>肥鱼玄玄</h2>' +
      '<p>一个离线小工具，装下 27 件事：六爻、择日、星盘，以及 23 个东玄西玄提示词工具。</p>' +
      '<span class="xy-hero-ver">v' + esc(APP_VERSION) + ' · 离线可用</span></div>' +
      '<div class="xy-hero-figure" aria-hidden="true"></div>' +
      '<i class="xy-hero-bub b1" aria-hidden="true"></i><i class="xy-hero-bub b2" aria-hidden="true"></i><i class="xy-hero-bub b3" aria-hidden="true"></i>' +
      '</div>';
    html += '<div class="xy-stats">' +
      '<div class="xy-stat"><b>' + countArr('fy_people_v1') + '</b><span>人物库</span></div>' +
      '<div class="xy-stat"><b>' + countArr('ly_records_v1') + '</b><span>六爻记录</span></div>' +
      '<div class="xy-stat"><b>' + countArr('zr.records') + '</b><span>择日记录</span></div>' +
      '<div class="xy-stat"><b>' + countArr('xp.records') + '</b><span>星盘记录</span></div>' +
      '</div>';
    var mods = loadModules();
    html += '<div class="xy-cards">' + mods.map(function (m) {
      var openAttr = MODULES[m.target] ? ' data-open="' + esc(m.target) + '"' : ' data-tool="' + esc(m.target) + '"';
      var logo = m.icon === 'text'
        ? '<span class="xy-card-logo xy-card-logo-text" aria-hidden="true">' + esc(firstChar(m.name)) + '</span>'
        : '<span class="xy-card-logo" aria-hidden="true"></span>';
      return '<button type="button" class="xy-card" data-mod="' + esc(m.id) + '"' + openAttr + '>' + logo +
        '<span class="xy-card-title">' + esc(m.name) + '</span><span class="xy-card-sub">' + esc(m.sub) + '</span></button>';
    }).join('') +
      '<button type="button" class="xy-card xy-card-add" data-action="mod-add"><span class="xy-card-plus" aria-hidden="true">＋</span><span class="xy-card-title">添加模块</span><span class="xy-card-sub">长按可编辑删除</span></button>' +
      '</div>';
    var tools = allTools();
    CATS.forEach(function (cat) {
      var items = tools.filter(function (t) { return t.cat === cat.key; });
      html += '<div class="xy-sec-head"><h3><span class="xy-sec-glyph" aria-hidden="true">' + esc(cat.glyph || '✦') + '</span>' + esc(cat.label) + ' · ' + items.length + ' 个</h3><span>' + esc(cat.note) + '</span></div>';
      html += '<div class="xy-tool-grid">' + items.map(function (t) {
        var builtin = !!t.module;
        return '<button type="button" class="xy-tool-card' + (builtin ? ' builtin' : '') + '" data-tool="' + esc(t.id) + '">' +
          '<span class="xy-tc-top"><span class="xy-tool-code">' + esc(t.code) + '</span>' + (builtin ? '<span class="xy-tool-code">内置排盘</span>' : '') + '</span>' +
          '<span class="xy-tool-name">' + esc(t.name) + '</span>' +
          '<span class="xy-tool-sub">' + esc(t.sub) + '</span>' +
          '</button>';
      }).join('') + '</div>';
    });
    html += '<p class="xy-foot">' + esc(REF_NOTE) + '</p>';
    html += '<p class="xy-foot xy-credit"><span class="xy-credit-wave">≈≈≈</span> 肥鱼玄玄 v' + esc(APP_VERSION) + ' · 鲸鱼娘形象素材来自开源资产库 TreapGoGo/deepseek-whale-girl <span class="xy-credit-wave">≈≈≈</span></p>';
    html += '</div>';
    home.innerHTML = html;
  }

  /* ================= 视图切换 ================= */

  function setView(v) {
    view = v;
    home.hidden = v !== 'home';
    toolView.hidden = v !== 'tool';
    peopleView.hidden = v !== 'people';
    frame.hidden = v !== 'module';
    fab.hidden = v !== 'home';
    back.hidden = v === 'home';
    if (v !== 'module') {
      frame.removeAttribute('srcdoc');
      current = null;
    }
  }

  function goHome() {
    setView('home');
    pill.hidden = true;
    title.textContent = '肥鱼玄玄';
    sub.textContent = '东玄 · 西玄 · 中西合参';
    renderHome();
    window.scrollTo(0, 0);
  }

  function decode(id) {
    var el = document.getElementById(id);
    return el.textContent.replace(/<\\\//g, '</').replace(/<\\!--/g, '<!--');
  }

  function openModule(key) {
    var m = MODULES[key];
    if (!m) return;
    setView('module');
    current = key;
    title.textContent = m.title;
    sub.textContent = m.sub;
    pill.hidden = false;
    pill.textContent = m.pill;
    frame.srcdoc = decode(m.srcId);
    window.scrollTo(0, 0);
  }

  function openTool(id) {
    var b = BUILTIN.filter(function (x) { return x.id === id; })[0];
    if (b) { openModule(b.module); return; }
    var tool = PT.TOOL_MAP[id];
    if (!tool) return;
    curTool = id;
    toolResult = null;
    if (!toolValues[id]) toolValues[id] = PT.defaultValues(tool);
    toolValues[id] = PT.normalizeValues(tool, toolValues[id]);
    setView('tool');
    title.textContent = tool.name;
    sub.textContent = tool.cat + ' · ' + tool.code + ' · 提示词工具';
    pill.hidden = false;
    pill.textContent = '说明';
    renderTool();
    toolView.scrollTop = 0;
  }

  function openPeople() {
    setView('people');
    title.textContent = '记录';
    sub.textContent = '人物库 · 三模块互通 · 按首字母排列';
    pill.hidden = true;
    renderPeople();
    peopleView.scrollTop = 0;
  }

  /* ================= 首页模块（增删改查） ================= */

  function openTarget(target) {
    if (MODULES[target]) openModule(target);
    else openTool(target);
  }

  function openModSheet(id) {
    var m = findModule(id);
    if (!m) return;
    modal = { type: 'modsheet', id: id };
    renderModal();
  }

  function openModEdit(mode, id, preset) {
    var form = { name: '', sub: '', target: 'liuyao', icon: 'logo' };
    if (mode === 'edit' && id) {
      var m = findModule(id);
      if (!m) return;
      form = { name: m.name, sub: m.sub, target: m.target, icon: m.icon };
    } else if (preset && preset.target) {
      var pd = targetDefaults(preset.target);
      form.target = preset.target;
      form.name = preset.name || pd.name;
      form.sub = preset.sub != null ? preset.sub : pd.sub;
    } else {
      var existing = loadModules().map(function (x) { return x.target; });
      var pick = ['liuyao', 'zr', 'xp'].filter(function (k) { return existing.indexOf(k) < 0; })[0] || 'liuyao';
      var d = targetDefaults(pick);
      form.target = pick;
      form.name = d.name;
      form.sub = d.sub;
    }
    modal = { type: 'modedit', mode: mode === 'edit' ? 'edit' : 'new', id: id || null, form: form };
    renderModal();
  }

  function toolCardInfo(toolId) {
    var ts = PT.TOOL_MAP[toolId];
    if (ts) return { code: ts.code, name: ts.name, sub: ts.sub, target: ts.id, isTool: true };
    var tb = BUILTIN.filter(function (x) { return x.id === toolId; })[0];
    if (tb) return { code: tb.code, name: tb.name, sub: tb.sub, target: tb.module, isTool: false };
    return null;
  }

  function openToolSheet(toolId) {
    if (!toolCardInfo(toolId)) return;
    modal = { type: 'toolsheet', toolId: toolId };
    renderModal();
  }

  function addToolToModules(toolId) {
    var info = toolCardInfo(toolId);
    if (!info) return;
    var exists = loadModules().filter(function (m) { return m.target === info.target; })[0];
    if (exists) { toast('「' + exists.name + '」已经在模块里了'); return; }
    openModEdit('new', null, { target: info.target, name: info.name, sub: info.sub });
  }

  function saveModEdit() {
    if (!modal || modal.type !== 'modedit') return;
    var f = modal.form;
    var name = String(f.name || '').trim();
    if (!name) {
      toast('请填写模块名称');
      var ni = document.getElementById('xym-name');
      if (ni) ni.focus();
      return;
    }
    var target = f.target;
    if (!MODULES[target] && !PT.TOOL_MAP[target]) { toast('请选择要打开的内容'); return; }
    var list = loadModules();
    var sub = String(f.sub || '').trim().slice(0, 20);
    var icon = f.icon === 'text' ? 'text' : 'logo';
    var editing = modal.mode === 'edit' && modal.id;
    if (editing) {
      for (var i = 0; i < list.length; i++) if (list[i].id === modal.id) {
        list[i].name = name.slice(0, 10);
        list[i].sub = sub;
        list[i].target = target;
        list[i].icon = icon;
      }
    } else {
      list.push({ id: 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), target: target, name: name.slice(0, 10), sub: sub, icon: icon });
    }
    saveModules(list);
    modal = null;
    renderModal();
    renderHome();
    toast((editing ? '已保存模块：' : '已添加模块：') + name.slice(0, 10));
  }

  function deleteModule(id) {
    var m = findModule(id);
    if (!m) return;
    showConfirm({
      title: '删除这个模块入口？',
      message: '将从首页移除「' + m.name + '」入口；下面 27 个工具列表不受影响，之后可以用「＋ 添加模块」再加回来。',
      confirmText: '删除',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      var rest = loadModules().filter(function (x) { return x.id !== id; });
      saveModules(rest);
      renderHome();
      toast('已删除模块：' + m.name);
    });
  }

  /* ================= 提示词工具 ================= */

  function fieldHtml(f, val) {
    var id = 'xyf-' + f.key;
    var h = '<div class="xy-field">';
    if (f.type === 'seg') {
      h += '<span class="xy-label">' + esc(f.label) + '</span><div class="xy-seg">' + f.options.map(function (o) {
        return '<button type="button" class="xy-seg-btn' + (val === o ? ' active' : '') + '" data-action="tool-seg" data-key="' + esc(f.key) + '" data-val="' + esc(o) + '">' + esc(o) + '</button>';
      }).join('') + '</div>';
    } else if (f.type === 'chips') {
      h += '<span class="xy-label">' + esc(f.label) + '</span><div class="xy-chips">' + f.options.map(function (o) {
        var on = Array.isArray(val) && val.indexOf(o) >= 0;
        return '<button type="button" class="xy-chip' + (on ? ' active' : '') + '" data-action="tool-chip" data-key="' + esc(f.key) + '" data-val="' + esc(o) + '">' + esc(o) + '</button>';
      }).join('') + '</div>';
    } else if (f.type === 'check') {
      h += '<label class="xy-check"><input type="checkbox" data-tool-field="' + esc(f.key) + '"' + (val ? ' checked' : '') + '>' + esc(f.label) + '</label>';
    } else if (f.type === 'select') {
      h += '<label class="xy-label" for="' + id + '">' + esc(f.label) + '</label><select class="xy-select" id="' + id + '" data-tool-field="' + esc(f.key) + '">' + f.options.map(function (o) {
        return '<option value="' + esc(o) + '"' + (val === o ? ' selected' : '') + '>' + esc(o) + '</option>';
      }).join('') + '</select>';
    } else if (f.type === 'textarea') {
      h += '<label class="xy-label" for="' + id + '">' + esc(f.label) + '</label><textarea class="xy-textarea" id="' + id + '" data-tool-field="' + esc(f.key) + '" placeholder="' + esc(f.ph || '') + '">' + esc(val == null ? '' : val) + '</textarea>';
    } else {
      var type = f.type === 'number' ? 'number' : (f.type === 'date' ? 'date' : (f.type === 'time' ? 'time' : 'text'));
      h += '<label class="xy-label" for="' + id + '">' + esc(f.label) + '</label><input class="xy-input" id="' + id + '" type="' + type + '" data-tool-field="' + esc(f.key) + '" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(f.ph || '') + '"' + (f.type === 'number' ? ' step="any" inputmode="decimal"' : '') + '>';
    }
    h += '</div>';
    return h;
  }

  function fieldOptions(tool, key) {
    for (var i = 0; i < tool.fields.length; i++) if (tool.fields[i].key === key) return tool.fields[i].options || [];
    return [];
  }

  function personPickHtml(tool) {
    var cfg = TOOL_PERSON[tool.id];
    if (!cfg) return '';
    var people = P.sortByName(P.load());
    var html = '<div class="xy-card-box xy-pick-box">';
    cfg.slots.forEach(function (slot, idx) {
      var key = tool.id + ':' + idx;
      var sel = toolPicks[key] || '';
      var exists = false;
      for (var i = 0; i < people.length; i++) if (people[i].id === sel) { exists = true; break; }
      if (!exists) sel = '';
      var label = (cfg.slots.length > 1 ? (slot.label + ' ') : '') + '从人物库选择';
      var id = 'xypick-' + tool.id + '-' + idx;
      html += '<div class="xy-field xy-pick-field"><label class="xy-label" for="' + id + '">' + esc(label) + '</label>';
      if (!people.length) {
        html += '<p class="xy-pick-empty">人物库还是空的：点首页右下角「记录」添加，或直接在下面手动填写。</p>';
      } else {
        html += '<select class="xy-select" id="' + id + '" data-person-pick="' + esc(key) + '"><option value="">— 手动填写 —</option>' + people.map(function (p) {
          return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.name + ' · ' + (p.birthRaw || '未填出生') + (p.birthCalendar === '农历' ? ' 农历' : '')) + '</option>';
        }).join('') + '</select>';
      }
      html += '</div>';
    });
    html += '</div>';
    return html;
  }

  function applyPersonToTool(tool, slotIdx, personId) {
    if (!tool) return;
    var cfg = TOOL_PERSON[tool.id];
    if (!cfg || !cfg.slots[slotIdx]) return;
    var slot = cfg.slots[slotIdx];
    var key = tool.id + ':' + slotIdx;
    if (!toolValues[tool.id]) toolValues[tool.id] = PT.defaultValues(tool);
    var v = toolValues[tool.id];
    var defs = PT.defaultValues(tool);
    var mapped = ['pick', 'date', 'time', 'gender', 'city', 'residence', 'calendar', 'leap', 'name', 'lon'];
    if (!personId) {
      toolPicks[key] = '';
      saveToolPicks();
      mapped.forEach(function (k) { if (slot[k]) v[slot[k]] = defs[slot[k]]; });
      saveToolValues();
      renderTool();
      return;
    }
    var p = null;
    var list = P.load();
    for (var i = 0; i < list.length; i++) if (list[i].id === personId) { p = list[i]; break; }
    if (!p) return;
    toolPicks[key] = personId;
    saveToolPicks();
    var filled = false;
    var yearOnly = false;
    if (slot.pick) {
      if (p.birthRaw) {
        v[slot.pick] = p.birthRaw;
        filled = true;
        yearOnly = !!p.birthYearOnly;
        if (slot.calendar) {
          var copts = fieldOptions(tool, slot.calendar);
          var want = p.birthCalendar === '农历' ? '农历' : (slot.calMap && slot.calMap['公历'] ? slot.calMap['公历'] : '公历');
          if (copts.indexOf(want) >= 0) v[slot.calendar] = want;
        }
        if (slot.leap) v[slot.leap] = !!p.birthLeap;
      }
    }
    if (slot.date) {
      var b = (window.XPCore && XPCore.personToBirth) ? XPCore.personToBirth(p) : null;
      if (b) {
        v[slot.date] = b.date;
        if (slot.time) v[slot.time] = b.time || '';
        filled = true;
        yearOnly = !!b.yearOnly;
      }
    }
    if (slot.gender && p.gender) {
      var gopts = fieldOptions(tool, slot.gender);
      if (gopts.indexOf(p.gender) >= 0) v[slot.gender] = p.gender;
    }
    if (slot.city && p.city) v[slot.city] = p.city;
    if (slot.residence && p.residence) v[slot.residence] = p.residence;
    if (slot.name && p.name) v[slot.name] = p.name;
    if (slot.lon && typeof p.lon === 'number' && isFinite(p.lon)) v[slot.lon] = p.lon;
    saveToolValues();
    renderTool();
    if (!filled) toast('「' + p.name + '」还没填出生时间，请先在「记录」里补全');
    else if (yearOnly) toast('「' + p.name + '」只填了出生年份，请补全月日');
    else toast('已带入「' + p.name + '」的出生信息');
  }

  function renderTool() {
    var tool = PT.TOOL_MAP[curTool];
    if (!tool) return;
    var v = toolValues[curTool] || PT.defaultValues(tool);
    var html = '<div class="xy-tool-inner">';
    html += '<div class="xy-tool-head"><span class="xy-tool-code">' + esc(tool.code) + '</span><h2>' + esc(tool.name) + '</h2><p>' + esc(tool.sub) + '</p></div>';
    html += '<p class="xy-tool-desc">' + esc(tool.desc) + '</p>';
    html += personPickHtml(tool);
    html += '<div class="xy-card-box">';
    tool.fields.forEach(function (f) {
      if (f.showIf && !f.showIf(v)) return;
      html += fieldHtml(f, v[f.key]);
    });
    html += '</div>';
    html += '<button type="button" class="btn primary xy-tool-run" data-action="tool-run">生成提示词</button>';
    if (toolResult) {
      html += '<div class="xy-card-box xy-tool-result">';
      if (toolResult.error) html += '<p class="xy-err">' + esc(toolResult.error) + '</p>';
      if (toolResult.data) html += '<h4>工具已算好的数据（供核对）</h4><pre id="xy-tool-data">' + esc(toolResult.data) + '</pre>';
      html += '<h4>提示词（可直接复制给 AI）</h4><textarea id="xy-prompt-text" readonly>' + esc(toolResult.prompt) + '</textarea>';
      html += '<div class="xy-tool-actions"><button type="button" class="btn primary" data-action="tool-copy">复制提示词</button>' +
        (toolResult.data ? '<button type="button" class="btn" data-action="tool-copy-data">复制数据</button>' : '') +
        '<button type="button" class="btn" data-action="tool-reset">清空重填</button></div>';
      html += '</div>';
    }
    html += '<p class="xy-foot">' + esc(REF_NOTE) + '</p>';
    html += '</div>';
    toolView.innerHTML = html;
  }

  function runTool() {
    var tool = PT.TOOL_MAP[curTool];
    if (!tool) return;
    var v = PT.normalizeValues(tool, toolValues[curTool]);
    toolValues[curTool] = v;
    saveToolValues();
    var people = [];
    try { P.load().forEach(function (p) { if (p && p.name) people.push(p.name); }); } catch (e) {}
    toolResult = PT.runTool(tool, v, { extraNames: people });
    renderTool();
    var el = toolView.querySelector('.xy-tool-result');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  /* ================= 记录（人物库） ================= */

  function renderPeople() {
    var list = P.load();
    var groups = P.groupByInitial(list);
    var html = '<div class="xy-people-inner">';
    html += '<div class="xy-people-head"><h2>记录</h2><span>' + list.length + ' 人 · 按首字母排列</span><button type="button" class="btn primary" data-action="person-new">＋ 新建</button></div>';
    if (!list.length) {
      html += '<div class="empty"><div class="empty-logo" aria-hidden="true"></div>还没有人物记录。<br>点右上角「＋ 新建」添加；在六爻、择日、星盘里添加的人也会出现在这里。</div>';
    } else {
      groups.forEach(function (g) {
        html += '<div class="xy-letter">' + esc(g.letter) + '</div>';
        g.items.forEach(function (p) {
          html += '<div class="xy-person" data-id="' + esc(p.id) + '">' +
            '<div class="xy-person-main"><div class="xy-person-name">' + esc(p.name) + '</div><div class="xy-person-sub">' + esc(P.summary(p) || '未填出生信息') + '</div></div>' +
            '<div class="xy-person-actions"><button type="button" class="xy-mini" data-action="person-edit" data-id="' + esc(p.id) + '">编辑</button>' +
            '<button type="button" class="xy-mini danger" data-action="person-delete" data-id="' + esc(p.id) + '">删除</button></div>' +
            '</div>';
        });
      });
    }
    html += '<div class="xy-backup-row"><button type="button" class="btn" data-action="backup-open">备份与恢复（换设备迁移数据）</button></div>';
    html += '<p class="xy-foot">数据只保存在这台设备上；换设备时用上面的「备份与恢复」导出，在新设备粘贴恢复。人物库与肥鱼六爻、肥鱼择日、肥鱼星盘互通：这里新建、修改、删除，三个模块都会同步。</p>';
    html += '</div>';
    peopleView.innerHTML = html;
  }

  function openPersonModal(mode, id) {
    var form = { name: '', gender: '不便透露', birthRaw: '', birthCalendar: '公历', birthLeap: false, relation: '', city: '', residence: '' };
    if (mode === 'edit' && id) {
      var list = P.load();
      var p = null;
      for (var i = 0; i < list.length; i++) if (list[i].id === id) { p = list[i]; break; }
      if (!p) return;
      form = { name: p.name || '', gender: p.gender || '不便透露', birthRaw: p.birthRaw || '', birthCalendar: p.birthCalendar || '公历', birthLeap: !!p.birthLeap, relation: p.relation || '', city: p.city || '', residence: p.residence || '' };
    }
    modal = { type: 'person', mode: mode === 'edit' ? 'edit' : 'new', id: id || null, form: form };
    renderModal();
  }

  function savePersonModal() {
    if (!modal || modal.type !== 'person') return;
    var f = modal.form;
    var name = String(f.name || '').trim();
    if (!name) {
      toast('请填写称呼');
      var ni = document.getElementById('xyp-name');
      if (ni) ni.focus();
      return;
    }
    var existing = null;
    if (modal.id) {
      var list = P.load();
      for (var i = 0; i < list.length; i++) if (list[i].id === modal.id) { existing = list[i]; break; }
    }
    var rec = P.upsert({
      id: modal.id || undefined,
      name: name,
      gender: f.gender,
      birthRaw: String(f.birthRaw || '').trim(),
      birthCalendar: f.birthCalendar,
      birthLeap: !!f.birthLeap,
      relation: String(f.relation || '').trim(),
      city: String(f.city || '').trim(),
      residence: String(f.residence || '').trim(),
      tzOffset: existing ? existing.tzOffset : null,
      dst: existing ? existing.dst : 'no',
      lat: existing ? existing.lat : null,
      lon: existing ? existing.lon : null,
      createdAt: existing ? existing.createdAt : Date.now(),
      updatedAt: Date.now()
    });
    modal = null;
    renderModal();
    renderPeople();
    toast((existing ? '已保存：' : '已新建：') + rec.name);
  }

  function deletePerson(id) {
    var list = P.load();
    var p = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { p = list[i]; break; }
    if (!p) return;
    showConfirm({
      title: '删除这条人物记录？',
      message: '将删除「' + p.name + '」的人物记录，六爻、择日、星盘里也会同步移除，删除后无法恢复。',
      confirmText: '删除',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      P.remove(id);
      renderPeople();
      toast('已删除：' + p.name);
    });
  }

  /* ================= 备份与恢复 ================= */

  var BACKUP_PREFIXES = ['fy_', 'xy_', 'ly_', 'zr.', 'xp.'];

  function isBackupKey(k) {
    if (!k) return false;
    for (var i = 0; i < BACKUP_PREFIXES.length; i++) if (k.indexOf(BACKUP_PREFIXES[i]) === 0) return true;
    return false;
  }

  function collectBackup() {
    var data = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (isBackupKey(k)) data[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return { app: '肥鱼玄玄', version: 1, exportedAt: new Date().toISOString(), data: data };
  }

  function backupCounts(data) {
    function len(key) {
      try { var v = JSON.parse(data[key] || 'null'); return Array.isArray(v) ? v.length : 0; } catch (e) { return 0; }
    }
    var parts = [];
    parts.push('人物 ' + len('fy_people_v1') + ' 人');
    parts.push('六爻记录 ' + len('ly_records_v1') + ' 条');
    parts.push('择日记录 ' + len('zr.records') + ' 条');
    parts.push('星盘记录 ' + len('xp.records') + ' 条');
    parts.push('模块 ' + (data.xy_modules_v1 ? len('xy_modules_v1') : 3) + ' 个');
    return parts.join(' · ');
  }

  function backupStamp() {
    var d = new Date();
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes());
  }

  function downloadBackup(payload) {
    try {
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '肥鱼玄玄-备份-' + backupStamp() + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast('已导出备份文件');
    } catch (e) { toast('下载失败，请用「复制备份」'); }
  }

  function restoreBackup(text) {
    var parsed;
    try { parsed = JSON.parse(String(text || '').trim()); } catch (e) { toast('备份文本不是有效的 JSON'); return; }
    var data = parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (!data || typeof data !== 'object' || Array.isArray(data)) { toast('备份格式不对'); return; }
    var keys = Object.keys(data).filter(isBackupKey);
    if (!keys.length) { toast('备份里没有可恢复的数据'); return; }
    showConfirm({
      title: '恢复备份？',
      message: '将用备份覆盖这台设备上的全部数据（人物库、模块、工具表单、六爻/择日/星盘记录），当前数据会被替换且无法撤销。',
      confirmText: '恢复',
      danger: true
    }).then(function (ok) {
      if (!ok) return;
      try {
        var remove = [];
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (isBackupKey(k)) remove.push(k);
        }
        remove.forEach(function (k) { localStorage.removeItem(k); });
        keys.forEach(function (k) { localStorage.setItem(k, String(data[k])); });
      } catch (e) { toast('恢复失败：存储空间不足'); return; }
      modal = null;
      renderModal();
      toast('已恢复备份，正在重新载入…');
      setTimeout(function () { location.reload(); }, 600);
    });
  }

  /* ================= 弹层 ================= */

  function renderModal() {
    if (!modal) {
      modalRoot.innerHTML = '';
      document.body.classList.remove('modal-open');
      return;
    }
    document.body.classList.add('modal-open');
    var html = '';
    if (modal.type === 'toolinfo') {
      var tool = PT.TOOL_MAP[modal.toolId];
      html = '<div class="xy-modal-backdrop"><div class="xy-modal" role="dialog" aria-modal="true" aria-labelledby="xy-modal-title">' +
        '<h2 id="xy-modal-title">' + esc(tool.code) + ' · ' + esc(tool.name) + '</h2>' +
        '<p class="xy-modal-desc">' + esc(tool.desc) + '</p>' +
        '<div class="xy-info-sec"><h3>怎么用</h3><p>填好左侧信息 → 点「生成提示词」→ 点「复制提示词」→ 粘贴给任意对话模型（ChatGPT / DeepSeek / Claude 等）。工具能算的数据（八字四柱、梅花卦象、小六壬落宫、星盘、塔罗抽牌等）会先算好附在提示词里，模型可直接引用。</p></div>' +
        '<div class="xy-info-sec"><h3>隐私</h3><p>生成提示词时，人物库与表单里的姓名会自动替换成「求测人甲 / 乙」等代号（含你手打文字里提到的姓名）；排盘所需的出生时间、地点会保留，否则算不准。唯一例外：E9 姓名学的分析对象就是姓名本身，提示词会包含姓名。</p></div>' +
        '<div class="xy-info-sec warn"><h3>参考声明</h3><p>' + esc(REF_NOTE) + '</p></div>' +
        '<div class="xy-modal-actions"><button type="button" class="btn primary" data-action="modal-close">知道了</button></div>' +
        '</div></div>';
    } else if (modal.type === 'person') {
      var f = modal.form;
      var genders = ['男', '女', '不便透露'];
      html = '<div class="xy-modal-backdrop"><div class="xy-modal" role="dialog" aria-modal="true" aria-labelledby="xy-modal-title">' +
        '<h2 id="xy-modal-title">' + (modal.mode === 'edit' ? '编辑人物' : '新建人物') + '</h2>' +
        '<div class="xy-field"><label class="xy-label" for="xyp-name">称呼</label><input class="xy-input" id="xyp-name" type="text" data-person-field="name" value="' + esc(f.name) + '" placeholder="如：小王" maxlength="30" autocomplete="off"></div>' +
        '<div class="xy-field"><span class="xy-label">性别</span><div class="xy-seg">' + genders.map(function (g) {
          return '<button type="button" class="xy-seg-btn' + (f.gender === g ? ' active' : '') + '" data-action="person-seg" data-key="gender" data-val="' + esc(g) + '">' + esc(g) + '</button>';
        }).join('') + '</div></div>' +
        '<div class="xy-field"><label class="xy-label" for="xyp-birth">出生时间</label><input class="xy-input" id="xyp-birth" type="text" data-person-field="birthRaw" value="' + esc(f.birthRaw) + '" placeholder="如 1990-05-12 08:30 或 2611152323" maxlength="40" autocomplete="off"></div>' +
        '<div class="xy-field"><span class="xy-label">历法</span><div class="xy-seg">' + ['公历', '农历'].map(function (c) {
          return '<button type="button" class="xy-seg-btn' + (f.birthCalendar === c ? ' active' : '') + '" data-action="person-seg" data-key="birthCalendar" data-val="' + esc(c) + '">' + esc(c) + '</button>';
        }).join('') + '</div>' + (f.birthCalendar === '农历' ? '<label class="xy-check"><input type="checkbox" data-person-field="birthLeap"' + (f.birthLeap ? ' checked' : '') + '>闰月</label>' : '') + '</div>' +
        '<div class="xy-field"><label class="xy-label" for="xyp-relation">关系（可选）</label><input class="xy-input" id="xyp-relation" type="text" data-person-field="relation" value="' + esc(f.relation) + '" placeholder="如：朋友、母亲、客户" maxlength="100"></div>' +
        '<div class="xy-field"><label class="xy-label" for="xyp-city">出生地（可选，星盘与工具用）</label><input class="xy-input" id="xyp-city" type="text" data-person-field="city" value="' + esc(f.city) + '" placeholder="如：北京" maxlength="30"></div>' +
        '<div class="xy-field"><label class="xy-label" for="xyp-residence">现在居住地（可选）</label><input class="xy-input" id="xyp-residence" type="text" data-person-field="residence" value="' + esc(f.residence) + '" placeholder="如：上海" maxlength="30"></div>' +
        '<div class="xy-modal-actions"><button type="button" class="btn" data-action="modal-close">取消</button><button type="button" class="btn primary" data-action="person-save">保存</button></div>' +
        '</div></div>';
    } else if (modal.type === 'modsheet') {
      var mm = findModule(modal.id);
      if (!mm) { modal = null; renderModal(); return; }
      html = '<div class="xy-modal-backdrop"><div class="xy-modal" role="dialog" aria-modal="true" aria-labelledby="xy-modal-title">' +
        '<h2 id="xy-modal-title">' + esc(mm.name) + '</h2>' +
        '<p class="xy-modal-desc">' + esc(mm.sub || '') + '<br>打开：' + esc(targetLabel(mm.target)) + '</p>' +
        '<div class="xy-sheet-actions">' +
        '<button type="button" class="btn primary" data-action="mod-open">打开</button>' +
        '<button type="button" class="btn" data-action="mod-edit">编辑</button>' +
        '<button type="button" class="btn danger" data-action="mod-delete">删除</button>' +
        '<button type="button" class="btn" data-action="modal-close">取消</button>' +
        '</div></div></div>';
    } else if (modal.type === 'modedit') {
      var mf = modal.form;
      html = '<div class="xy-modal-backdrop"><div class="xy-modal" role="dialog" aria-modal="true" aria-labelledby="xy-modal-title">' +
        '<h2 id="xy-modal-title">' + (modal.mode === 'edit' ? '编辑模块' : '添加模块') + '</h2>' +
        '<div class="xy-field"><label class="xy-label" for="xym-name">名称</label><input class="xy-input" id="xym-name" type="text" data-mod-field="name" value="' + esc(mf.name) + '" placeholder="如：肥鱼六爻" maxlength="10" autocomplete="off"></div>' +
        '<div class="xy-field"><label class="xy-label" for="xym-sub">副标题</label><input class="xy-input" id="xym-sub" type="text" data-mod-field="sub" value="' + esc(mf.sub) + '" placeholder="如：如实记录 · 自动排卦" maxlength="20" autocomplete="off"></div>' +
        '<div class="xy-field"><label class="xy-label" for="xym-target">打开</label><select class="xy-select" id="xym-target" data-mod-field="target">' + targetOptionsHtml(mf.target) + '</select></div>' +
        '<div class="xy-field"><span class="xy-label">图标</span><div class="xy-seg">' + [['logo', '鲸鱼娘'], ['text', '首字']].map(function (o) {
          return '<button type="button" class="xy-seg-btn' + (mf.icon === o[0] ? ' active' : '') + '" data-action="mod-seg" data-key="icon" data-val="' + o[0] + '">' + o[1] + '</button>';
        }).join('') + '</div></div>' +
        '<div class="xy-modal-actions"><button type="button" class="btn" data-action="modal-close">取消</button><button type="button" class="btn primary" data-action="mod-save">保存</button></div>' +
        '</div></div>';
    } else if (modal.type === 'toolsheet') {
      var ti = toolCardInfo(modal.toolId);
      if (!ti) { modal = null; renderModal(); return; }
      var inMods = loadModules().some(function (m) { return m.target === ti.target; });
      html = '<div class="xy-modal-backdrop"><div class="xy-modal" role="dialog" aria-modal="true" aria-labelledby="xy-modal-title">' +
        '<h2 id="xy-modal-title">' + esc(ti.code) + ' · ' + esc(ti.name) + '</h2>' +
        '<p class="xy-modal-desc">' + esc(ti.sub) + '</p>' +
        '<div class="xy-sheet-actions">' +
        '<button type="button" class="btn primary" data-action="tool-open">打开</button>' +
        (inMods ? '<button type="button" class="btn" disabled>已在模块中</button>' : '<button type="button" class="btn" data-action="tool-add-mod">添加到模块</button>') +
        (ti.isTool ? '<button type="button" class="btn" data-action="tool-info">说明</button>' : '') +
        '<button type="button" class="btn" data-action="modal-close">取消</button>' +
        '</div></div></div>';
    } else if (modal.type === 'backup') {
      var bk = modal.payload;
      html = '<div class="xy-modal-backdrop"><div class="xy-modal" role="dialog" aria-modal="true" aria-labelledby="xy-modal-title">' +
        '<h2 id="xy-modal-title">备份与恢复</h2>' +
        '<p class="xy-modal-desc">数据只保存在这台设备上，换设备不会自动同步。换设备时：在旧设备点「复制备份」（或「下载文件」）→ 把文本/文件带到新设备 → 粘贴到下面「恢复」框 → 点「恢复数据」。</p>' +
        '<div class="xy-info-sec"><h3>这台设备当前的数据</h3><p>' + esc(backupCounts(bk.data)) + '</p></div>' +
        '<div class="xy-field"><label class="xy-label" for="xy-backup-out">备份文本（只读）</label><textarea class="xy-textarea" id="xy-backup-out" readonly>' + esc(JSON.stringify(bk, null, 2)) + '</textarea>' +
        '<div class="xy-btn-row"><button type="button" class="btn primary" data-action="backup-copy">复制备份</button><button type="button" class="btn" data-action="backup-download">下载文件</button></div></div>' +
        '<div class="xy-field"><label class="xy-label" for="xy-backup-in">恢复：粘贴备份文本</label><textarea class="xy-textarea" id="xy-backup-in" placeholder="把之前复制的备份文本粘贴到这里"></textarea>' +
        '<div class="xy-btn-row"><button type="button" class="btn danger" data-action="backup-restore">恢复数据</button></div></div>' +
        '<div class="xy-modal-actions"><button type="button" class="btn" data-action="modal-close">关闭</button></div>' +
        '</div></div>';
    } else if (modal.type === 'confirm') {
      html = '<div class="xy-modal-backdrop"><div class="xy-modal" role="dialog" aria-modal="true" aria-labelledby="xy-modal-title">' +
        '<h2 id="xy-modal-title">' + esc(modal.title) + '</h2>' +
        '<p class="xy-modal-desc">' + esc(modal.message) + '</p>' +
        '<div class="xy-modal-actions"><button type="button" class="btn" data-action="confirm-cancel">取消</button>' +
        '<button type="button" class="btn ' + (modal.danger ? 'danger' : 'primary') + '" data-action="confirm-ok">' + esc(modal.confirmText || '确定') + '</button></div>' +
        '</div></div>';
    }
    modalRoot.innerHTML = html;
  }

  function showConfirm(opts) {
    return new Promise(function (resolve) {
      confirmResolver = resolve;
      modal = { type: 'confirm', title: opts.title || '请确认', message: opts.message || '', confirmText: opts.confirmText || '确定', danger: !!opts.danger };
      renderModal();
    });
  }

  function closeConfirm(result) {
    modal = null;
    renderModal();
    if (confirmResolver) {
      var r = confirmResolver;
      confirmResolver = null;
      r(result);
    }
  }

  /* ================= 事件 ================= */

  document.addEventListener('click', function (e) {
    if (suppressClick) { suppressClick = false; return; }
    var el = e.target.closest ? e.target.closest('[data-action],[data-open],[data-tool]') : null;
    if (!el) {
      if (e.target && e.target.classList && e.target.classList.contains('xy-modal-backdrop')) {
        if (modal && modal.type === 'confirm') closeConfirm(false);
        else if (modal && (modal.type === 'toolinfo' || modal.type === 'modsheet' || modal.type === 'modedit')) { modal = null; renderModal(); }
      }
      return;
    }
    if (el.hasAttribute('data-open')) { openModule(el.getAttribute('data-open')); return; }
    if (el.hasAttribute('data-tool')) { openTool(el.getAttribute('data-tool')); return; }
    var action = el.getAttribute('data-action');
    switch (action) {
      case 'modal-close': modal = null; renderModal(); break;
      case 'confirm-ok': closeConfirm(true); break;
      case 'confirm-cancel': closeConfirm(false); break;
      case 'mod-add': openModEdit('new', null); break;
      case 'backup-open': modal = { type: 'backup', payload: collectBackup() }; renderModal(); break;
      case 'backup-copy': if (modal && modal.type === 'backup') copyText(JSON.stringify(modal.payload)); break;
      case 'backup-download': if (modal && modal.type === 'backup') downloadBackup(modal.payload); break;
      case 'backup-restore': {
        var bi = document.getElementById('xy-backup-in');
        restoreBackup(bi ? bi.value : '');
        break;
      }
      case 'tool-open': {
        var to = modal && modal.type === 'toolsheet' ? modal.toolId : null;
        modal = null;
        renderModal();
        if (to) openTool(to);
        break;
      }
      case 'tool-add-mod': {
        var ta = modal && modal.type === 'toolsheet' ? modal.toolId : null;
        if (ta) addToolToModules(ta);
        break;
      }
      case 'tool-info': {
        var tinfo = modal && modal.type === 'toolsheet' ? modal.toolId : null;
        if (tinfo && PT.TOOL_MAP[tinfo]) { modal = { type: 'toolinfo', toolId: tinfo }; renderModal(); }
        break;
      }
      case 'mod-open': {
        var mo = modal && modal.type === 'modsheet' ? findModule(modal.id) : null;
        modal = null;
        renderModal();
        if (mo) openTarget(mo.target);
        break;
      }
      case 'mod-edit': {
        var me = modal && modal.type === 'modsheet' ? modal.id : null;
        if (me) openModEdit('edit', me);
        break;
      }
      case 'mod-delete': {
        var md = modal && modal.type === 'modsheet' ? modal.id : null;
        if (md) deleteModule(md);
        break;
      }
      case 'mod-save': saveModEdit(); break;
      case 'mod-seg': {
        if (!modal || modal.type !== 'modedit') break;
        modal.form[el.getAttribute('data-key')] = el.getAttribute('data-val');
        renderModal();
        break;
      }
      case 'tool-seg': {
        var k = el.getAttribute('data-key'), val = el.getAttribute('data-val');
        toolValues[curTool][k] = val;
        saveToolValues();
        renderTool();
        break;
      }
      case 'tool-chip': {
        var ck = el.getAttribute('data-key'), cv = el.getAttribute('data-val');
        var arr = toolValues[curTool][ck] || [];
        var idx = arr.indexOf(cv);
        if (idx >= 0) arr.splice(idx, 1); else arr.push(cv);
        toolValues[curTool][ck] = arr;
        saveToolValues();
        renderTool();
        break;
      }
      case 'tool-run': runTool(); break;
      case 'tool-copy': if (toolResult) copyText(toolResult.prompt); break;
      case 'tool-copy-data': if (toolResult && toolResult.data) copyText(toolResult.data); break;
      case 'tool-reset': {
        var tool = PT.TOOL_MAP[curTool];
        if (tool) { toolValues[curTool] = PT.defaultValues(tool); saveToolValues(); toolResult = null; renderTool(); }
        break;
      }
      case 'person-new': openPersonModal('new', null); break;
      case 'person-edit': openPersonModal('edit', el.getAttribute('data-id')); break;
      case 'person-delete': deletePerson(el.getAttribute('data-id')); break;
      case 'person-save': savePersonModal(); break;
      case 'person-seg': {
        if (!modal || modal.type !== 'person') break;
        var pk = el.getAttribute('data-key'), pv = el.getAttribute('data-val');
        modal.form[pk] = pv;
        renderModal();
        break;
      }
    }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var tf = t.getAttribute('data-tool-field');
    if (tf && curTool) {
      var tool = PT.TOOL_MAP[curTool];
      var f = null;
      for (var i = 0; i < tool.fields.length; i++) if (tool.fields[i].key === tf) { f = tool.fields[i]; break; }
      if (!f) return;
      if (f.type === 'number') { var n = parseFloat(t.value); toolValues[curTool][tf] = isFinite(n) ? n : ''; }
      else toolValues[curTool][tf] = t.value;
      saveToolValues();
      return;
    }
    var pf = t.getAttribute('data-person-field');
    if (pf && modal && modal.type === 'person') {
      if (pf === 'birthLeap') modal.form.birthLeap = !!t.checked;
      else modal.form[pf] = t.value;
      return;
    }
    var mf = t.getAttribute('data-mod-field');
    if (mf && modal && modal.type === 'modedit' && mf !== 'target') {
      modal.form[mf] = t.value;
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var tf = t.getAttribute('data-tool-field');
    if (tf && curTool) {
      var tool = PT.TOOL_MAP[curTool];
      var f = null;
      for (var i = 0; i < tool.fields.length; i++) if (tool.fields[i].key === tf) { f = tool.fields[i]; break; }
      if (!f) return;
      if (f.type === 'check') toolValues[curTool][tf] = !!t.checked;
      else if (f.type === 'number') { var n = parseFloat(t.value); toolValues[curTool][tf] = isFinite(n) ? n : ''; }
      else toolValues[curTool][tf] = t.value;
      saveToolValues();
      if (f.type === 'check' || f.type === 'select') renderTool();
      return;
    }
    var pp = t.getAttribute('data-person-pick');
    if (pp && curTool) {
      var pparts = pp.split(':');
      if (pparts[0] === curTool) applyPersonToTool(PT.TOOL_MAP[curTool], parseInt(pparts[1], 10) || 0, t.value);
      return;
    }
    var pf = t.getAttribute('data-person-field');
    if (pf && modal && modal.type === 'person') {
      if (pf === 'birthLeap') modal.form.birthLeap = !!t.checked;
      else modal.form[pf] = t.value;
      return;
    }
    var mf = t.getAttribute('data-mod-field');
    if (mf && modal && modal.type === 'modedit') {
      if (mf === 'target') {
        var oldDef = targetDefaults(modal.form.target);
        var newDef = targetDefaults(t.value);
        modal.form.target = t.value;
        if (modal.mode === 'new' || modal.form.name === oldDef.name) modal.form.name = newDef.name;
        if (modal.mode === 'new' || modal.form.sub === oldDef.sub) modal.form.sub = newDef.sub;
        renderModal();
      } else {
        modal.form[mf] = t.value;
      }
    }
  });

  var pressTimer = null;
  var pressStart = null;
  var pressId = null;
  var pressKind = null;

  function clearPress() {
    if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
    pressStart = null;
    pressId = null;
    pressKind = null;
  }

  function pressable(el) {
    if (!el || !el.closest) return null;
    var mod = el.closest('.xy-card[data-mod]');
    if (mod) return { kind: 'mod', id: mod.getAttribute('data-mod') };
    var tool = el.closest('.xy-tool-card[data-tool]');
    if (tool) return { kind: 'tool', id: tool.getAttribute('data-tool') };
    return null;
  }

  document.addEventListener('pointerdown', function (e) {
    suppressClick = false;
    var p = pressable(e.target);
    if (!p) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearPress();
    pressKind = p.kind;
    pressId = p.id;
    pressStart = { x: e.clientX, y: e.clientY };
    pressTimer = setTimeout(function () {
      pressTimer = null;
      var id = pressId;
      var kind = pressKind;
      pressId = null;
      pressKind = null;
      pressStart = null;
      if (!id) return;
      suppressClick = true;
      if (kind === 'tool') openToolSheet(id); else openModSheet(id);
    }, 500);
  });

  document.addEventListener('pointermove', function (e) {
    if (!pressStart) return;
    if (Math.abs(e.clientX - pressStart.x) > 10 || Math.abs(e.clientY - pressStart.y) > 10) clearPress();
  });
  document.addEventListener('pointerup', clearPress);
  document.addEventListener('pointercancel', clearPress);

  document.addEventListener('contextmenu', function (e) {
    var p = pressable(e.target);
    if (!p) return;
    e.preventDefault();
    clearPress();
    if (p.kind === 'tool') openToolSheet(p.id); else openModSheet(p.id);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal) {
      if (modal.type === 'confirm') closeConfirm(false);
      else { modal = null; renderModal(); }
    }
  });

  back.addEventListener('click', goHome);
  fab.addEventListener('click', openPeople);

  pill.addEventListener('click', function () {
    if (view === 'module' && current) {
      try {
        var doc = frame.contentDocument;
        var btn = doc && doc.querySelector('[data-action="' + MODULES[current].pillAction + '"]');
        if (btn) btn.click();
        if (current === 'liuyao') setTimeout(syncPill, 120);
      } catch (e) {}
    } else if (view === 'tool' && curTool) {
      modal = { type: 'toolinfo', toolId: curTool };
      renderModal();
    }
  });

  function syncPill() {
    if (view !== 'module' || current !== 'liuyao') return;
    try {
      var doc = frame.contentDocument;
      var t = doc && doc.getElementById('mode-pill-text');
      if (t) pill.textContent = '口径 ' + t.textContent.trim();
    } catch (e) {}
  }

  function activeField() {
    var ae = document.activeElement;
    if (!ae) return null;
    if (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT') return ae;
    if (ae.tagName === 'IFRAME') {
      try {
        var inner = ae.contentDocument && ae.contentDocument.activeElement;
        if (inner && (inner.tagName === 'INPUT' || inner.tagName === 'TEXTAREA' || inner.tagName === 'SELECT')) return inner;
      } catch (e) {}
    }
    return null;
  }

  function ensureFocusedVisible() {
    var el = activeField();
    if (!el || !el.scrollIntoView) return;
    try { el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
  }

  var visTimer = null;
  function scheduleEnsureVisible(delay) {
    clearTimeout(visTimer);
    visTimer = setTimeout(ensureFocusedVisible, delay == null ? 250 : delay);
  }

  function isFieldEl(t) {
    return !!(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'));
  }

  window.addEventListener('resize', function () { scheduleEnsureVisible(250); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { scheduleEnsureVisible(250); });
  document.addEventListener('focusin', function (e) { if (isFieldEl(e.target)) scheduleEnsureVisible(300); });

  function bindFrameVisibility() {
    try {
      var w = frame.contentWindow;
      if (!w || w.__xyVisBound) return;
      w.__xyVisBound = true;
      w.addEventListener('resize', function () { scheduleEnsureVisible(250); });
      if (w.visualViewport) w.visualViewport.addEventListener('resize', function () { scheduleEnsureVisible(250); });
      w.document.addEventListener('focusin', function (e) { if (isFieldEl(e.target)) scheduleEnsureVisible(300); });
    } catch (e) {}
  }

  frame.addEventListener('load', function () {
    if (current === 'liuyao') syncPill();
    bindFrameVisibility();
  });

  setInterval(syncPill, 700);

  window.xyEnsureVisible = ensureFocusedVisible;
  window.xyBack = function () {
    if (view !== 'home') { goHome(); return true; }
    return false;
  };
  window.xyOpenTool = openTool;
  window.xyOpenModule = openModule;
  window.xyOpenPeople = openPeople;
  window.xyState = function () { return { view: view, module: current, tool: curTool, modal: modal ? modal.type : null }; };

  /* ================= 启动 ================= */

  toolValues = loadToolValues();
  toolPicks = loadToolPicks();
  renderHome();
  var h = (location.hash || '').replace('#', '');
  if (MODULES[h]) openModule(h);
  else if (h === 'people') openPeople();
  else if (h && PT.TOOL_MAP[h]) openTool(h);
})();
