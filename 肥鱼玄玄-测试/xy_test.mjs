import { chromium } from 'playwright-core';
import { pathToFileURL, fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';

const here = path.dirname(fileURLToPath(import.meta.url));
function pick(cands) {
  for (const c of cands) { try { fs.accessSync(c); return c; } catch (e) {} }
  throw new Error('missing input: ' + cands.join(' | '));
}

const HTML = pick([path.join(here, '..', '肥鱼玄玄.html'), 'C:/Users/Pondsi/.capy/work/ly-test/肥鱼玄玄.html']);
const url = pathToFileURL(HTML).href;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const shots = 'C:/Users/Pondsi/.capy/work/ly-test/shots-xy';
fs.mkdirSync(shots, { recursive: true });

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? 'PASS' : 'FAIL') + ' | ' + name + (detail ? ' | ' + detail : ''));
}

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, locale: 'zh-CN', acceptDownloads: true });
await context.addInitScript(() => {
  try {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__copied = String(t); return Promise.resolve(); } }, configurable: true });
  } catch (e) {}
});
const page = await context.newPage();
const errors = [];
const requests = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('request', r => requests.push(r.url()));
const shot = async (name, full = false) => { await page.screenshot({ path: path.join(shots, name), fullPage: full }); };
const txt = async (sel) => (await page.locator(sel).first().textContent() || '').trim();
const count = async (sel) => await page.locator(sel).count();
const click = async (sel) => { await page.locator(sel).first().click(); await page.waitForTimeout(100); };
const toastText = async () => await txt('#xy-toast');
const lf = page.frameLocator('#xy-frame');

await page.goto(url);
await page.waitForTimeout(400);

// ================= 1. 首页 =================
check('title 肥鱼玄玄', (await page.title()) === '肥鱼玄玄');
check('shell h1', (await txt('#xy-title')) === '肥鱼玄玄');
check('home visible', await page.locator('#xy-home').isVisible());
check('three module cards', await count('.xy-card[data-mod]') === 3);
check('add module tile exists', await count('.xy-card-add') === 1);
check('module card titles', (await page.locator('.xy-card[data-mod] .xy-card-title').allTextContents()).join(',') === '肥鱼六爻,肥鱼择日,肥鱼星盘');
const modBoxes = await page.locator('.xy-card[data-mod]').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }));
check('module grid 3 columns one row', modBoxes.length === 3 && Math.abs(modBoxes[0].y - modBoxes[1].y) < 2 && Math.abs(modBoxes[1].y - modBoxes[2].y) < 2 && modBoxes[0].x < modBoxes[1].x && modBoxes[1].x < modBoxes[2].x && modBoxes.every(b => b.w < 130), JSON.stringify(modBoxes));
const gridTracks = await page.locator('.xy-cards').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
check('module grid css 3 tracks', gridTracks === 3, String(gridTracks));
const firstSec = await page.locator('.xy-sec-head').first().boundingBox();
check('tools listed below module grid', firstSec && firstSec.y > modBoxes[0].y + modBoxes[0].h, JSON.stringify(firstSec));
check('27 tool cards', await count('.xy-tool-card') === 27, String(await count('.xy-tool-card')));
const codes = await page.locator('.xy-tool-card .xy-tool-code:first-child').allTextContents();
check('tool codes include E1..C4', ['E1', 'E4', 'E10', 'W1', 'W11', 'C1', 'C3', 'C4'].every(c => codes.includes(c)), codes.join(','));
check('builtin cards 4', await count('.xy-tool-card.builtin') === 4);
check('section heads 3', await count('.xy-sec-head') === 3);
check('fab visible on home', await page.locator('#xy-fab').isVisible());
const fabBox = await page.locator('#xy-fab').boundingBox();
check('fab bottom-right small', fabBox && fabBox.x + fabBox.width > 375 - 40 && fabBox.y + fabBox.height > 812 - 90 && fabBox.height <= 44 && fabBox.width <= 90, JSON.stringify(fabBox));
check('frame hidden on home', await page.locator('#xy-frame').isHidden());
check('back hidden on home', await page.locator('#xy-back').isHidden());
check('pill hidden on home', await page.locator('#xy-pill').isHidden());
await shot('01-home.png', true);

// ================= 1b. 模块增删改查（长按） =================
const longPress = async (loc) => {
  const b = await loc.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  await page.waitForTimeout(150);
};
await longPress(page.locator('.xy-card[data-mod]').first());
check('long press opens module sheet', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')) === '肥鱼六爻', await txt('#xy-modal-title'));
check('sheet has open/edit/delete', await count('[data-action="mod-open"]') === 1 && await count('[data-action="mod-edit"]') === 1 && await count('[data-action="mod-delete"]') === 1);
check('sheet shows target', (await txt('.xy-modal-desc')).includes('内置模块 · 肥鱼六爻'), await txt('.xy-modal-desc'));
await shot('01b-module-sheet.png', true);
await click('[data-action="mod-edit"]');
check('edit module modal', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')) === '编辑模块' && (await page.locator('#xym-name').inputValue()) === '肥鱼六爻');
await page.locator('#xym-name').fill('六爻测试');
await page.locator('#xym-sub').fill('测试副标题');
await click('[data-action="mod-save"]');
await page.waitForTimeout(150);
check('module renamed on home', (await page.locator('.xy-card[data-mod] .xy-card-title').first().textContent()) === '六爻测试' && (await page.locator('.xy-card[data-mod] .xy-card-sub').first().textContent()) === '测试副标题');
let modStore = await page.evaluate(() => JSON.parse(localStorage.getItem('xy_modules_v1') || '[]'));
check('module edit saved to storage', modStore.length === 3 && modStore[0].name === '六爻测试' && modStore[0].target === 'liuyao', JSON.stringify(modStore[0]));
await page.reload();
await page.waitForTimeout(400);
check('module edit persisted after reload', (await page.locator('.xy-card[data-mod] .xy-card-title').first().textContent()) === '六爻测试');
await longPress(page.locator('.xy-card[data-mod]').first());
await click('[data-action="mod-delete"]');
check('delete module confirm', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')).includes('删除'), await txt('#xy-modal-title'));
await click('[data-action="confirm-ok"]');
await page.waitForTimeout(150);
check('module deleted', await count('.xy-card[data-mod]') === 2 && (await page.locator('.xy-card[data-mod] .xy-card-title').allTextContents()).join(',') === '肥鱼择日,肥鱼星盘');
await click('.xy-card-add');
check('add module modal', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')) === '添加模块');
check('add defaults to missing module', (await page.locator('#xym-target').inputValue()) === 'liuyao' && (await page.locator('#xym-name').inputValue()) === '肥鱼六爻', await page.locator('#xym-target').inputValue());
await page.locator('#xym-target').selectOption('e1');
await page.waitForTimeout(120);
check('target change autofills name', (await page.locator('#xym-name').inputValue()) === '八字排盘' && (await page.locator('#xym-sub').inputValue()) === '子平八字 · 命局解读', await page.locator('#xym-name').inputValue());
await click('[data-action="mod-seg"][data-val="text"]');
await page.waitForTimeout(80);
await click('[data-action="mod-save"]');
await page.waitForTimeout(150);
check('module added with tool target', await count('.xy-card[data-mod]') === 3 && (await page.locator('.xy-card[data-mod]').last().getAttribute('data-tool')) === 'e1');
check('text icon shows first char', (await page.locator('.xy-card[data-mod] .xy-card-logo-text').last().textContent()) === '八', await page.locator('.xy-card[data-mod] .xy-card-logo-text').last().textContent());
await shot('01c-module-added.png', true);
await page.locator('.xy-card[data-mod]').last().click();
await page.waitForTimeout(200);
check('added module opens tool', (await txt('#xy-title')) === '八字排盘' && await page.locator('#xy-tool').isVisible(), await txt('#xy-title'));
await click('#xy-back');
await page.waitForTimeout(150);
await longPress(page.locator('.xy-card[data-mod]').last());
await click('[data-action="mod-open"]');
await page.waitForTimeout(200);
check('sheet open action works', (await txt('#xy-title')) === '八字排盘', await txt('#xy-title'));
await click('#xy-back');
await page.waitForTimeout(150);
await page.evaluate(() => localStorage.removeItem('xy_modules_v1'));
await page.reload();
await page.waitForTimeout(400);
check('modules reset to default', await count('.xy-card[data-mod]') === 3 && (await page.locator('.xy-card[data-mod] .xy-card-title').allTextContents()).join(',') === '肥鱼六爻,肥鱼择日,肥鱼星盘');

// 1c. 下面工具卡片长按 → 添加到模块
await longPress(page.locator('.xy-tool-card[data-tool="e1"]'));
check('long press tool opens tool sheet', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')) === 'E1 · 八字排盘', await txt('#xy-modal-title'));
check('tool sheet has open/add/info', await count('[data-action="tool-add-mod"]') === 1 && await count('[data-action="tool-open"]') === 1 && await count('[data-action="tool-info"]') === 1);
await shot('01d-tool-sheet.png', true);
await click('[data-action="tool-add-mod"]');
check('add-from-tool modal prefilled', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')) === '添加模块' && (await page.locator('#xym-target').inputValue()) === 'e1' && (await page.locator('#xym-name').inputValue()) === '八字排盘', await page.locator('#xym-name').inputValue());
await click('[data-action="mod-save"]');
await page.waitForTimeout(150);
check('tool added to modules grid', await count('.xy-card[data-mod]') === 4 && (await page.locator('.xy-card[data-mod]').last().getAttribute('data-tool')) === 'e1');
await longPress(page.locator('.xy-tool-card[data-tool="e1"]'));
check('already-in-module disabled', await count('[data-action="tool-add-mod"]') === 0 && (await txt('.xy-sheet-actions')).includes('已在模块中'), await txt('.xy-sheet-actions'));
await click('[data-action="modal-close"]');
await page.waitForTimeout(120);
await longPress(page.locator('.xy-tool-card[data-tool="e4"]'));
check('builtin tool sheet shows in-module', (await txt('#xy-modal-title')) === 'E4 · 六爻问卦' && (await txt('.xy-sheet-actions')).includes('已在模块中'), await txt('#xy-modal-title'));
await click('[data-action="modal-close"]');
await page.waitForTimeout(120);
await longPress(page.locator('.xy-tool-card[data-tool="e2"]'));
await click('[data-action="tool-open"]');
await page.waitForTimeout(200);
check('tool sheet open works', (await txt('#xy-title')) === '八字合盘', await txt('#xy-title'));
await click('#xy-back');
await page.waitForTimeout(150);
await page.evaluate(() => localStorage.removeItem('xy_modules_v1'));
await page.reload();
await page.waitForTimeout(400);
check('modules reset after tool add test', await count('.xy-card[data-mod]') === 3 && await count('.xy-card-add') === 1);

// ================= 2. 六爻模块 =================
await click('.xy-card[data-open="liuyao"]');
await page.waitForTimeout(800);
check('liuyao title', (await txt('#xy-title')) === '肥鱼六爻');
check('frame visible', await page.locator('#xy-frame').isVisible());
check('home hidden', await page.locator('#xy-home').isHidden());
check('fab hidden in module', await page.locator('#xy-fab').isHidden());
check('liuyao iframe loaded', await lf.locator('.brand h1').count() === 1);
check('liuyao topbar hidden', await lf.locator('.topbar').evaluate(el => getComputedStyle(el).display === 'none'));
check('liuyao onboarding', await lf.locator('.modal.onboard').count() === 1);
await lf.locator('[data-action="onboard-confirm"]').click();
await page.waitForTimeout(200);
check('liuyao form after onboard', await lf.locator('.choice').count() === 4);
check('shell pill 口径', (await txt('#xy-pill')).startsWith('口径'), await txt('#xy-pill'));
check('liuyao fab 记录 exists', await lf.locator('.asker-fab').count() === 1);
for (let i = 0; i < 6; i++) { await lf.locator('.choice[data-n="2"]').click(); await page.waitForTimeout(60); }
await lf.locator('[data-action="reveal"]').click();
await page.waitForTimeout(300);
check('liuyao result shown', await lf.locator('.hex-card').count() === 2);
await shot('02-liuyao-result.png');
await click('#xy-back');
await page.waitForTimeout(200);
check('back to home from liuyao', await page.locator('#xy-home').isVisible() && (await txt('#xy-title')) === '肥鱼玄玄');

// ================= 3. 择日模块 =================
await click('.xy-card[data-open="zr"]');
await page.waitForTimeout(800);
check('zr title', (await txt('#xy-title')) === '肥鱼择日');
check('zr iframe loaded', await lf.locator('.brand h1').count() === 1);
check('zr topbar hidden', await lf.locator('.topbar').evaluate(el => getComputedStyle(el).display === 'none'));
if (await lf.locator('[data-action="onboard-confirm"]').count()) await lf.locator('[data-action="onboard-confirm"]').click();
await page.waitForTimeout(200);
check('zr form shown', await lf.locator('.zr-event-btn').count() === 19);
check('zr person pick exists', await lf.locator('#zr-person-pick').count() === 1);
await click('#xy-back');
await page.waitForTimeout(200);

// ================= 4. 星盘模块 =================
await click('.xy-card[data-open="xp"]');
await page.waitForTimeout(800);
check('xp title', (await txt('#xy-title')) === '肥鱼星盘');
check('xp iframe loaded', await lf.locator('.brand h1').count() === 1);
check('xp topbar hidden', await lf.locator('.topbar').evaluate(el => getComputedStyle(el).display === 'none'));
if (await lf.locator('[data-action="onboard-confirm"]').count()) await lf.locator('[data-action="onboard-confirm"]').click();
await page.waitForTimeout(200);
check('xp form shown', await lf.locator('#xp-date').count() === 1);
check('xp person select exists', await lf.locator('#xp-person').count() === 1);
await lf.locator('#xp-date').fill('1990-05-12');
await lf.locator('#xp-time').fill('08:30');
await page.waitForTimeout(100);
await lf.locator('[data-action="compute"]').click();
await page.waitForTimeout(300);
check('xp result shown', await lf.locator('.result-top').count() === 1);
check('xp result summary', (await lf.locator('.xp-summary-line b').first().textContent()).includes('太阳金牛 · 月亮射手 · 上升巨蟹'));
await shot('03-xp-result.png');
await click('#xy-back');
await page.waitForTimeout(200);

// ================= 5. 提示词工具 =================
await click('.xy-tool-card[data-tool="e1"]');
await page.waitForTimeout(200);
check('tool view e1', await page.locator('#xy-tool').isVisible() && (await txt('#xy-title')) === '八字排盘');
check('tool sub', (await txt('#xy-sub')).includes('东玄 · E1'));
check('tool desc', (await txt('.xy-tool-desc')).includes('四柱'));
check('e1 fields', (await count('[data-tool-field]')) + (await count('.xy-seg-btn')) + (await count('.xy-chip')) >= 10);
await page.locator('[data-tool-field="birth"]').fill('2001-04-23 04:50');
await page.locator('[data-tool-field="city"]').fill('陕西省商洛市山阳县');
await page.locator('[data-tool-field="lon"]').fill('109.94');
await click('[data-action="tool-chip"][data-val="事业"]');
await page.waitForTimeout(100);
check('chip active', await count('.xy-chip.active') === 1);
await click('[data-action="tool-run"]');
await page.waitForTimeout(300);
check('e1 result data', (await txt('#xy-tool-data')).includes('辛巳 壬辰 丙辰 庚寅'), (await txt('#xy-tool-data')).slice(0, 60));
check('e1 data has 大运', (await txt('#xy-tool-data')).includes('大运序列'));
check('e1 data has 真太阳时', (await txt('#xy-tool-data')).includes('真太阳时'));
const prompt1 = await page.locator('#xy-prompt-text').inputValue();
check('e1 prompt', prompt1.includes('子平八字命理师') && prompt1.includes('2001-04-23 04:50') && prompt1.includes('事业') && prompt1.includes('仅供参考'));
check('e1 prompt has data', prompt1.includes('四柱：辛巳 壬辰 丙辰 庚寅'));
await click('[data-action="tool-copy"]');
check('copy prompt', (await page.evaluate(() => window.__copied || '')).includes('子平八字命理师'));
check('copy toast', (await toastText()).includes('已复制'));
await shot('04-tool-e1.png', true);
// 说明弹层
await click('#xy-pill');
await page.waitForTimeout(150);
check('tool info modal', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')).includes('E1'));
await click('[data-action="modal-close"]');
check('tool info closed', await count('.xy-modal') === 0);

// 农历 + 闰月显示
await click('[data-action="tool-seg"][data-key="calendar"][data-val="农历"]');
await page.waitForTimeout(100);
check('leap checkbox shown', await count('[data-tool-field="leap"]') === 1);
await click('[data-action="tool-seg"][data-key="calendar"][data-val="公历"]');
// 清空重填
await click('[data-action="tool-reset"]');
await page.waitForTimeout(100);
check('reset clears result', await count('#xy-prompt-text') === 0 && (await page.locator('[data-tool-field="birth"]').inputValue()) === '');
await click('#xy-back');
await page.waitForTimeout(150);
check('back to home from tool', await page.locator('#xy-home').isVisible());

// 5b. 提示词工具从人物库选择
check('e1 person pick box exists', await count('.xy-pick-box') === 1);
check('e1 person pick empty hint', (await txt('.xy-pick-box')).includes('人物库还是空的'), await txt('.xy-pick-box'));
await page.evaluate(() => {
  const list = JSON.parse(localStorage.getItem('fy_people_v1') || '[]');
  list.push({ id: 'tp-1', name: '小王', gender: '男', birthRaw: '1990-05-12 08:30', birthTime: null, birthYearOnly: false, birthCalendar: '公历', birthLeap: false, relation: '', city: '上海', tzOffset: 8, dst: 'no', lat: null, lon: null, createdAt: 1, updatedAt: 1 });
  list.push({ id: 'tp-2', name: '阿宝', gender: '女', birthRaw: '1995-01-01 10:00', birthTime: null, birthYearOnly: false, birthCalendar: '农历', birthLeap: false, relation: '', city: '', tzOffset: null, dst: 'no', lat: null, lon: null, createdAt: 2, updatedAt: 2 });
  localStorage.setItem('fy_people_v1', JSON.stringify(list));
});
await page.reload();
await page.waitForTimeout(400);
await click('.xy-tool-card[data-tool="e1"]');
await page.waitForTimeout(200);
check('e1 person pick select exists', await count('[data-person-pick="e1:0"]') === 1);
const pickOpts = await page.locator('#xypick-e1-0 option').allTextContents();
check('e1 person pick lists people', pickOpts.length === 3 && pickOpts[1].includes('阿宝') && pickOpts[2].includes('小王'), pickOpts.join(' | '));
await page.locator('#xypick-e1-0').selectOption('tp-1');
await page.waitForTimeout(200);
check('e1 pick fills birth', (await page.locator('#xyf-birth').inputValue()) === '1990-05-12 08:30', await page.locator('#xyf-birth').inputValue());
check('e1 pick fills gender', (await page.locator('.xy-seg-btn.active').first().textContent()) === '男', await page.locator('.xy-seg-btn.active').first().textContent());
check('e1 pick fills city', (await page.locator('#xyf-city').inputValue()) === '上海', await page.locator('#xyf-city').inputValue());
check('e1 pick toast', (await toastText()).includes('已带入「小王」'), await toastText());
await shot('04a-tool-e1-pick.png', true);
await click('[data-action="tool-run"]');
await page.waitForTimeout(300);
const promptPick = await page.locator('#xy-prompt-text').inputValue();
check('e1 picked prompt has bazi', promptPick.includes('1990-05-12 08:30') && promptPick.includes('庚午 辛巳 丁丑 甲辰'), promptPick.slice(0, 80));
await page.locator('#xypick-e1-0').selectOption('');
await page.waitForTimeout(200);
check('e1 pick cleared fields', (await page.locator('#xyf-birth').inputValue()) === '' && (await page.locator('#xyf-city').inputValue()) === '', JSON.stringify([await page.locator('#xyf-birth').inputValue(), await page.locator('#xyf-city').inputValue()]));
await page.locator('#xypick-e1-0').selectOption('tp-2');
await page.waitForTimeout(200);
const segsLunar = await page.locator('.xy-seg-btn.active').allTextContents();
check('e1 pick lunar sets calendar', segsLunar.join('|') === '女|农历', segsLunar.join('|'));
await click('#xy-back');
await page.waitForTimeout(200);
await click('.xy-tool-card[data-tool="e2"]');
await page.waitForTimeout(200);
check('e2 has two person picks', await count('[data-person-pick="e2:0"]') === 1 && await count('[data-person-pick="e2:1"]') === 1);
await page.locator('#xypick-e2-0').selectOption('tp-1');
await page.waitForTimeout(150);
await page.locator('#xypick-e2-1').selectOption('tp-2');
await page.waitForTimeout(150);
check('e2 picks fill A and B', (await page.locator('#xyf-birthA').inputValue()) === '1990-05-12 08:30' && (await page.locator('#xyf-birthB').inputValue()) === '1995-01-01 10:00', JSON.stringify([await page.locator('#xyf-birthA').inputValue(), await page.locator('#xyf-birthB').inputValue()]));
await click('[data-action="tool-run"]');
await page.waitForTimeout(300);
const promptE2 = await page.locator('#xy-prompt-text').inputValue();
check('e2 picked prompt has both', promptE2.includes('1990-05-12 08:30') && promptE2.includes('1995-01-01 10:00') && promptE2.includes('庚午 辛巳 丁丑 甲辰'));
await click('#xy-back');
await page.waitForTimeout(200);
await click('.xy-tool-card[data-tool="w2"]');
await page.waitForTimeout(200);
await page.locator('#xypick-w2-0').selectOption('tp-1');
await page.waitForTimeout(150);
await page.locator('#xypick-w2-1').selectOption('tp-2');
await page.waitForTimeout(150);
check('w2 pick fills date time city', (await page.locator('#xyf-dateA').inputValue()) === '1990-05-12' && (await page.locator('#xyf-timeA').inputValue()) === '08:30' && (await page.locator('#xyf-cityA').inputValue()) === '上海', JSON.stringify([await page.locator('#xyf-dateA').inputValue(), await page.locator('#xyf-timeA').inputValue(), await page.locator('#xyf-cityA').inputValue()]));
check('w2 lunar person converted to solar', (await page.locator('#xyf-dateB').inputValue()) === '1995-01-31' && (await page.locator('#xyf-timeB').inputValue()) === '10:00', JSON.stringify([await page.locator('#xyf-dateB').inputValue(), await page.locator('#xyf-timeB').inputValue()]));
await shot('04b-tool-w2-pick.png', true);
await click('#xy-back');
await page.waitForTimeout(200);
await page.evaluate(() => { localStorage.removeItem('fy_people_v1'); localStorage.removeItem('xy_tool_picks_v1'); });
await page.reload();
await page.waitForTimeout(400);


// 其他工具抽查
const toolChecks = [
  ['e5', { 'question': '这次面试能否通过' }, '[data-action="tool-seg"][data-key="basis"][data-val="三个数字"]', { numbers: '3 7 5' }, '本卦', '梅花易数占断师'],
  ['e12', { 'question': '今天联系对方' }, '[data-action="tool-seg"][data-key="basis"][data-val="三个数字"]', { numbers: '3 7 5' }, '落宫：大安', '小六壬速占师'],
  ['w5', { 'question': '这段关系走向' }, null, {}, '位置 3', '韦特塔罗师'],
  ['w6', { 'question': '要不要换工作' }, null, {}, '位置 10', '凯尔特十字牌阵塔罗师'],
  ['w7', { 'question': '合作结果' }, null, {}, '随机模拟', '雷诺曼占卜师'],
  ['w9', { 'question': '今年方向' }, null, {}, '第 3 符', 'Elder Futhark'],
  ['w10', {}, null, { date: '1990-05-12' }, 'Kin ', 'Dreamspell'],
  ['w8', {}, null, { name: 'Alex', date: '1990-05-12' }, '生命道路数', '毕达哥拉斯数字命理师'],
  ['w4', { 'question': '面试能否通过' }, null, {}, '随机模拟', '占星骰子解读师'],
  ['c4', {}, null, { text: '你今年有血光之灾，必须付费化解' }, null, '理性玄学顾问'],
  ['c1', {}, null, { date: '2001-04-23', time: '04:50', city: '陕西商洛' }, '【八字排盘】', '东玄西玄交叉对读'],
  ['w2', {}, null, { dateA: '1990-05-12', timeA: '08:30', cityA: '北京', dateB: '1992-08-08', timeB: '20:00', cityB: '上海' }, '比较盘', '占星合盘师']
];
for (const [id, fills, segSel, more, dataNeedle, promptNeedle] of toolChecks) {
  await click('.xy-tool-card[data-tool="' + id + '"]');
  await page.waitForTimeout(150);
  if (segSel) { await click(segSel); await page.waitForTimeout(80); }
  for (const [k, v] of Object.entries(fills)) { await page.locator('[data-tool-field="' + k + '"]').fill(v); }
  for (const [k, v] of Object.entries(more)) { await page.locator('[data-tool-field="' + k + '"]').fill(v); }
  await page.waitForTimeout(80);
  await click('[data-action="tool-run"]');
  await page.waitForTimeout(250);
  const data = await count('#xy-tool-data') ? await txt('#xy-tool-data') : '';
  const pr = await page.locator('#xy-prompt-text').inputValue();
  check(id + ' data', dataNeedle ? data.includes(dataNeedle) : true, data.slice(0, 50));
  check(id + ' prompt', pr.includes(promptNeedle), pr.slice(0, 40));
  await click('#xy-back');
  await page.waitForTimeout(120);
}

// ================= 6. 记录（人物库） =================
await click('#xy-fab');
await page.waitForTimeout(200);
check('people view', await page.locator('#xy-people').isVisible() && (await txt('#xy-title')) === '记录');
check('people empty', await count('.empty') === 1);
await click('[data-action="person-new"]');
await page.waitForTimeout(150);
check('person modal', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')) === '新建人物');
await page.locator('#xyp-name').fill('阿宝');
await page.locator('#xyp-birth').fill('1995-01-01 10:00');
await click('[data-action="person-seg"][data-key="gender"][data-val="女"]');
await page.locator('#xyp-city').fill('上海');
await page.locator('#xyp-residence').fill('北京');
await click('[data-action="person-save"]');
await page.waitForTimeout(200);
check('person saved toast', (await toastText()).includes('已新建：阿宝'));
check('person listed', await count('.xy-person') === 1 && (await txt('.xy-person-name')) === '阿宝');
check('letter A', (await txt('.xy-letter')) === 'A');
check('person summary', (await txt('.xy-person-sub')).includes('女') && (await txt('.xy-person-sub')).includes('1995-01-01 10:00') && (await txt('.xy-person-sub')).includes('出生地 上海') && (await txt('.xy-person-sub')).includes('现居 北京'), await txt('.xy-person-sub'));
const savedPerson = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_v1') || '[]').find(p => p.name === '阿宝'));
check('person city and residence saved', !!savedPerson && savedPerson.city === '上海' && savedPerson.residence === '北京', JSON.stringify(savedPerson && { c: savedPerson.city, r: savedPerson.residence }));
// 再加两个
for (const [n, b] of [['张三', '1988-03-15 14:20'], ['Zoe', '1999-09-09 09:09']]) {
  await click('[data-action="person-new"]');
  await page.locator('#xyp-name').fill(n);
  await page.locator('#xyp-birth').fill(b);
  await click('[data-action="person-save"]');
  await page.waitForTimeout(150);
}
const letters = await page.locator('.xy-letter').allTextContents();
check('letters sorted A Z', letters.join(',') === 'A,Z', letters.join(','));
const pnames = await page.locator('.xy-person-name').allTextContents();
check('people sorted by initial', pnames.join(',') === '阿宝,张三,Zoe', pnames.join(','));
await shot('05-people.png', true);
// 编辑
await page.locator('.xy-person', { hasText: '张三' }).locator('[data-action="person-edit"]').click();
await page.waitForTimeout(150);
check('edit modal prefilled', (await page.locator('#xyp-name').inputValue()) === '张三');
check('edit modal has place fields', await count('#xyp-city') === 1 && await count('#xyp-residence') === 1);
await page.locator('#xyp-name').fill('张三改');
await click('[data-action="person-save"]');
await page.waitForTimeout(200);
check('edit saved', (await page.locator('.xy-person-name').allTextContents()).includes('张三改'));
// 删除
await page.locator('.xy-person', { hasText: 'Zoe' }).locator('[data-action="person-delete"]').click();
await page.waitForTimeout(150);
check('delete confirm', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')).includes('删除'));
await click('[data-action="confirm-ok"]');
await page.waitForTimeout(200);
check('deleted', !(await page.locator('.xy-person-name').allTextContents()).includes('Zoe'));
check('delete toast', (await toastText()).includes('已删除：Zoe'));

// 6b. 备份与恢复
await click('[data-action="backup-open"]');
await page.waitForTimeout(150);
check('backup modal opens', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')) === '备份与恢复');
const backupText = await page.locator('#xy-backup-out').inputValue();
const backupJson = JSON.parse(backupText);
check('backup has people', backupJson.app === '肥鱼玄玄' && !!backupJson.data.fy_people_v1 && JSON.parse(backupJson.data.fy_people_v1).length === 2, Object.keys(backupJson.data).join(','));
check('backup counts shown', (await txt('.xy-info-sec p')).includes('人物 2 人'), await txt('.xy-info-sec p'));
await shot('05b-backup.png', true);
await click('[data-action="backup-copy"]');
check('backup copy toast', (await toastText()).includes('已复制'), await toastText());
check('backup copied text', (await page.evaluate(() => window.__copied || '')).includes('fy_people_v1'));
await click('[data-action="modal-close"]');
await page.waitForTimeout(100);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForTimeout(400);
await click('#xy-fab');
await page.waitForTimeout(150);
check('cleared people empty', await count('.xy-person') === 0);
await click('[data-action="backup-open"]');
await page.locator('#xy-backup-in').fill(backupText);
await click('[data-action="backup-restore"]');
await page.waitForTimeout(150);
check('restore confirm', await count('.xy-modal') === 1 && (await txt('#xy-modal-title')).includes('恢复备份'), await txt('#xy-modal-title'));
await click('[data-action="confirm-ok"]');
await page.waitForTimeout(1300);
check('restore reloads to home', await page.locator('#xy-home').isVisible());
await click('#xy-fab');
await page.waitForTimeout(200);
const restoredNames = await page.locator('.xy-person-name').allTextContents();
check('restore brings people back', restoredNames.join(',') === '阿宝,张三改', restoredNames.join(','));
check('restore keeps places', (await txt('.xy-person-sub')).includes('出生地 上海') && (await txt('.xy-person-sub')).includes('现居 北京'), await txt('.xy-person-sub'));
await click('#xy-back');
await page.waitForTimeout(150);

// ================= 7. 人物互通：记录 → 六爻 / 星盘 / 择日 =================
await click('.xy-card[data-open="liuyao"]');
await page.waitForTimeout(800);
if (await lf.locator('[data-action="onboard-confirm"]').count()) await lf.locator('[data-action="onboard-confirm"]').click();
await page.waitForTimeout(150);
await lf.locator('.asker-fab').click();
await page.waitForTimeout(250);
const lyNames = await lf.locator('.asker-item-name').allTextContents();
check('记录 people visible in liuyao', lyNames.includes('阿宝') && lyNames.includes('张三改'), lyNames.join(','));
// 六爻里新建提问人 → 记录可见
await lf.locator('[data-action="asker-new"]').click();
await page.waitForTimeout(150);
await lf.locator('#asker-name').fill('李四');
await lf.locator('#asker-birth').fill('1992-07-01 09:00');
await page.waitForTimeout(100);
await lf.locator('[data-action="asker-save"]').click();
await page.waitForTimeout(900);
await lf.locator('.asker-fab').click();
await page.waitForTimeout(200);
const lyNames2 = await lf.locator('.asker-item-name').allTextContents();
check('liuyao new asker listed', lyNames2.includes('李四'), lyNames2.join(','));
await click('#xy-back');
await page.waitForTimeout(200);
await click('#xy-fab');
await page.waitForTimeout(200);
const pnames2 = await page.locator('.xy-person-name').allTextContents();
check('liuyao asker visible in 记录', pnames2.includes('李四'), pnames2.join(','));
const letters2 = await page.locator('.xy-letter').allTextContents();
check('letters A L Z', letters2.join(',') === 'A,L,Z', letters2.join(','));
await click('#xy-back');
await page.waitForTimeout(150);
// 星盘
await click('.xy-card[data-open="xp"]');
await page.waitForTimeout(800);
if (await lf.locator('[data-action="onboard-confirm"]').count()) await lf.locator('[data-action="onboard-confirm"]').click();
await page.waitForTimeout(150);
const xpOpts = await lf.locator('#xp-person option').allTextContents();
check('people visible in xp', xpOpts.some(t => t.includes('阿宝')) && xpOpts.some(t => t.includes('李四')) && xpOpts.some(t => t.includes('张三改')), xpOpts.join(' | '));
await lf.locator('#xp-person').selectOption({ label: xpOpts.find(t => t.includes('阿宝')) });
await page.waitForTimeout(200);
check('xp apply person', (await lf.locator('#xp-name').inputValue()) === '阿宝' && (await lf.locator('#xp-date').inputValue()) === '1995-01-01');
await click('#xy-back');
await page.waitForTimeout(150);
// 择日
await click('.xy-card[data-open="zr"]');
await page.waitForTimeout(800);
if (await lf.locator('[data-action="onboard-confirm"]').count()) await lf.locator('[data-action="onboard-confirm"]').click();
await page.waitForTimeout(150);
const zrOpts = await lf.locator('#zr-person-pick option').allTextContents();
check('people visible in zr', zrOpts.some(t => t.includes('阿宝')) && zrOpts.some(t => t.includes('李四')), zrOpts.join(' | '));
await click('#xy-back');
await page.waitForTimeout(150);

// ================= 8. 布局与稳定性 =================
for (const w of [320, 375, 414]) {
  await page.setViewportSize({ width: w, height: 800 });
  await page.waitForTimeout(120);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  check('no h-scroll home @' + w, sw <= w, 'scrollWidth=' + sw);
  await click('.xy-tool-card[data-tool="e1"]');
  await page.waitForTimeout(150);
  const sw2 = await page.evaluate(() => document.documentElement.scrollWidth);
  check('no h-scroll tool @' + w, sw2 <= w, 'scrollWidth=' + sw2);
  await click('#xy-back');
  await page.waitForTimeout(100);
  await click('#xy-fab');
  await page.waitForTimeout(150);
  const sw3 = await page.evaluate(() => document.documentElement.scrollWidth);
  check('no h-scroll people @' + w, sw3 <= w, 'scrollWidth=' + sw3);
  await click('#xy-back');
  await page.waitForTimeout(100);
}
await page.setViewportSize({ width: 375, height: 812 });
await page.waitForTimeout(100);
const smallTargets = await page.evaluate(() => {
  const out = [];
  document.querySelectorAll('button, select, input').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    if (r.height < 43.5) out.push((el.textContent || el.id || el.getAttribute('data-action') || el.tagName).trim().slice(0, 12) + ':' + Math.round(r.height));
  });
  return out;
});
check('touch targets >= 44', smallTargets.length === 0, smallTargets.join(', '));

// ================= 9. 键盘弹出时输入框上移可见 =================
await click('.xy-tool-card[data-tool="e1"]');
await page.waitForTimeout(200);
await page.locator('#xy-tool').evaluate(el => { el.scrollTop = 260; });
await page.waitForTimeout(150);
await page.locator('#xyf-lon').focus();
await page.waitForTimeout(100);
await page.setViewportSize({ width: 375, height: 420 });
await page.waitForTimeout(700);
const lonBox = await page.locator('#xyf-lon').boundingBox();
check('tool input visible after keyboard resize', !!lonBox && lonBox.y >= 0 && lonBox.y + lonBox.height <= 420, JSON.stringify(lonBox));
await page.setViewportSize({ width: 375, height: 812 });
await page.waitForTimeout(200);
await click('#xy-back');
await page.waitForTimeout(150);
await click('.xy-card[data-open="liuyao"]');
await page.waitForTimeout(800);
if (await lf.locator('[data-action="onboard-confirm"]').count()) { await lf.locator('[data-action="onboard-confirm"]').click(); await page.waitForTimeout(200); }
await lf.locator('.asker-fab').click();
await page.waitForTimeout(250);
await lf.locator('[data-action="asker-new"]').click();
await page.waitForTimeout(200);
await lf.locator('#asker-birth').focus();
await page.waitForTimeout(100);
await page.setViewportSize({ width: 375, height: 420 });
await page.waitForTimeout(700);
const abBox = await lf.locator('#asker-birth').boundingBox();
check('iframe input visible after keyboard resize', !!abBox && abBox.y >= 0 && abBox.y + abBox.height <= 420, JSON.stringify(abBox));
await page.setViewportSize({ width: 375, height: 812 });
await page.waitForTimeout(200);
if (await lf.locator('[data-action="asker-cancel"]').count()) await lf.locator('[data-action="asker-cancel"]').click();
await page.waitForTimeout(150);
await click('#xy-back');
await page.waitForTimeout(150);
const external = requests.filter(u => !u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:'));
check('no external requests', external.length === 0, external.join(', '));
check('no js errors', errors.length === 0, errors.join(' | '));

const failed = results.filter(r => !r.ok);
console.log('\nTOTAL ' + results.length + ' | PASS ' + (results.length - failed.length) + ' | FAIL ' + failed.length);
if (failed.length) console.log(failed.map(f => ' - ' + f.name + ' :: ' + f.detail).join('\n'));
await browser.close();
process.exit(failed.length ? 1 : 0);
