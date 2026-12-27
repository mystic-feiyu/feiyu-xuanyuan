import { chromium } from 'playwright-core';
import { pathToFileURL, fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';

const here = path.dirname(fileURLToPath(import.meta.url));
function pick(cands) {
  for (const c of cands) { try { fs.accessSync(c); return c; } catch (e) {} }
  throw new Error('missing input: ' + cands.join(' | '));
}

const HTML = pick([
  path.join(here, '..', '独立版（六爻·择日·星盘）', '肥鱼星盘.html'),
  path.join(here, '肥鱼星盘.html'),
  'C:/Users/Pondsi/.capy/work/ly-test/肥鱼星盘.html'
]);
const url = pathToFileURL(HTML).href;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const shots = 'C:/Users/Pondsi/.capy/work/ly-test/shots-xp';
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
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: (t) => { window.__copied = String(t); return Promise.resolve(); } },
      configurable: true
    });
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
const click = async (sel) => { await page.locator(sel).first().click(); await page.waitForTimeout(80); };
const toastText = async () => await txt('#toast');

await page.goto(url);
await page.waitForTimeout(300);

// 1. 首屏与引导
check('title 肥鱼星盘', (await page.title()) === '肥鱼星盘');
check('brand h1', (await txt('.brand h1')) === '肥鱼星盘');
check('onboarding shown', await count('.modal.onboard') === 1);
check('onboarding brand', (await txt('.onboard-brand')) === '肥鱼星盘');
check('onboarding logo', await page.locator('.onboard-logo').evaluate(el => getComputedStyle(el).backgroundImage.startsWith('url("data:image/png')));
check('onboarding note has 声明', (await txt('.modal.onboard .modal-note')).includes('仅供反思参考'));
await shot('01-onboard.png');
await click('[data-action="onboard-confirm"]');
check('onboarding closed', await count('.modal') === 0);
check('settings saved', await page.evaluate(() => JSON.parse(localStorage.getItem('xp.settings')).onboarded === true));

// 2. 表单
check('person select exists', await count('#xp-person') === 1);
check('person select default empty', (await page.locator('#xp-person').inputValue()) === '');
check('person select has new option', await page.locator('#xp-person option[value="__new__"]').count() === 1);
check('gender 3 options', await count('[data-action="pick-gender"]') === 3);
check('accuracy 3 options', await count('[data-action="pick-accuracy"]') === 3);
check('dst 3 options', await count('[data-action="pick-dst"]') === 3);
check('topics 6 chips', await count('[data-action="pick-topic"]') === 6);
check('city options > 100', await page.locator('#xp-city option').count() > 100);
check('city default 北京', (await page.locator('#xp-city').inputValue()) === '北京');
check('lat default 39.9042', (await page.locator('#xp-lat').inputValue()) === '39.9042');
check('lon default 116.4074', (await page.locator('#xp-lon').inputValue()) === '116.4074');
check('tz default 8', (await page.locator('#xp-tz').inputValue()) === '8');
check('preview hint empty', (await txt('#xp-preview')).includes('填好出生日期'));
await shot('02-form.png', true);

// 3. 填表 + 预览
await page.locator('#xp-name').fill('小王');
await click('[data-action="pick-gender"][data-gender="女"]');
await page.locator('#xp-date').fill('1990-05-12');
await page.locator('#xp-time').fill('08:30');
await page.waitForTimeout(100);
const pv = await txt('#xp-preview');
check('preview shows sun', pv.includes('太阳 金牛 21°03′'), pv);
check('preview shows moon', pv.includes('月亮 射手 15°08′'), pv);
check('preview shows asc', pv.includes('上升 巨蟹 12°55′'), pv);
check('preview shows tst', pv.includes('真太阳时 08:19'), pv);
await click('[data-action="pick-topic"][data-topic="性格"]');
await click('[data-action="pick-topic"][data-topic="事业"]');
check('topic active 2', await count('.xp-chip.active') === 2);
await shot('03-form-filled.png', true);

// 4. 排盘
await click('[data-action="compute"]');
await page.waitForTimeout(200);
check('result view shown', await count('.result-top') === 1);
check('toast saved person', (await toastText()).includes('存入人物库'), await toastText());
check('summary name', (await txt('.xp-name')) === '小王');
check('summary line', (await txt('.xp-summary-line b')).includes('太阳金牛 · 月亮射手 · 上升巨蟹'), await txt('.xp-summary-line b'));
check('planet rows 12', await count('.xp-table .xp-row') === 12);
check('planet row sun', (await txt('.xp-table .xp-row')).includes('太阳') && (await txt('.xp-table .xp-row')).includes('金牛 21°03′'));
check('angles line', (await txt('.xp-angles')).includes('上升 巨蟹 12°55′') && (await txt('.xp-angles')).includes('中天 双鱼 22°51′'));
check('aspects > 10', await count('.xp-aspect') > 10);
check('aspect hard class', await count('.xp-aspect.hard') > 0);
check('aspect soft class', await count('.xp-aspect.soft') > 0);
check('patterns has T三角', (await page.locator('.xp-card').filter({ hasText: '格局' }).first().textContent()).includes('T 三角'));
check('patterns has 群星', (await page.locator('.xp-card').filter({ hasText: '格局' }).first().textContent()).includes('群星'));
check('patterns has 空宫', (await page.locator('.xp-card').filter({ hasText: '格局' }).first().textContent()).includes('空宫'));
check('elements bars 4', await page.locator('.xp-bars').first().locator('.xp-bar-row').count() === 4);
check('time notes has 真太阳时', (await page.locator('.xp-card').filter({ hasText: '时间口径' }).first().textContent()).includes('真太阳时'));
check('time notes has 敏感', (await page.locator('.xp-card').filter({ hasText: '时间口径' }).first().textContent()).includes('敏感'));
check('footnote 声明', (await txt('.xp-footnote')).includes('仅供反思参考'));
await shot('04-result.png', true);

// 5. 复制提示词 / 报告
await click('[data-action="copy-prompt"]');
const copied = await page.evaluate(() => window.__copied || '');
check('prompt copied', copied.includes('你是现代心理占星师') && copied.includes('核心三要素') && copied.includes('事业看 10 宫') && copied.includes('占星不是科学预测'), copied.slice(0, 80));
check('prompt has planets', copied.includes('太阳 金牛座 21°03′ · 第 11 宫') && copied.includes('上升：巨蟹座 12°55′；中天：双鱼座 22°51′'));
check('prompt has aspects', copied.includes('水星 六合 木星'));
check('prompt has topics', copied.includes('关注议题：性格、事业'));
check('prompt has 凯龙', copied.includes('凯龙星未计算'));
await click('[data-action="copy-report"]');
const rep = await page.evaluate(() => window.__copied || '');
check('report copied', rep.includes('肥鱼星盘 · 本命盘数据报告') && rep.includes('【行星落座落宫】') && rep.includes('仅供反思参考'));
check('toast copied', (await toastText()).includes('已复制'));

// 6. 自动存入人物库
const people = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_v1') || '[]'));
check('person auto-saved', people.length === 1 && people[0].name === '小王' && people[0].birthRaw === '1990-05-12 08:30', JSON.stringify(people[0] || {}));
check('person saved city/tz', people[0].city === '北京' && people[0].tzOffset === 8 && people[0].gender === '女');
check('person saved lat/lon', people[0].lat === 39.9042 && people[0].lon === 116.4074);

// 7. 历史
await click('[data-action="tab"][data-tab="history"]');
check('history tab active', await count('#tab-history.active') === 1);
check('history 1 item', await count('.history-item') === 1);
check('history item text', (await txt('.history-item')).includes('小王') && (await txt('.history-item')).includes('太阳金牛'));
await shot('05-history.png', true);
await click('[data-action="open-record"]');
check('open record shows result', await count('.result-top') === 1 && (await txt('.xp-name')) === '小王');
await click('[data-action="back-form"]');
check('back to form', await count('#xp-date') === 1);
check('form kept values', (await page.locator('#xp-date').inputValue()) === '1990-05-12' && (await page.locator('#xp-name').inputValue()) === '小王');
check('person select now has 小王', await page.locator('#xp-person option').count() === 3);
check('person select selected', (await page.locator('#xp-person').inputValue()) === people[0].id);

// 8. 夏令时不确定 → 两套盘
await page.locator('#xp-date').fill('1990-06-01');
await page.locator('#xp-time').fill('08:30');
await click('[data-action="pick-dst"][data-v="unsure"]');
await page.waitForTimeout(80);
check('preview mentions two charts', (await txt('#xp-preview')).includes('两套排盘'), await txt('#xp-preview'));
await click('[data-action="compute"]');
await page.waitForTimeout(150);
check('alt card shown', await count('.xp-alt') === 1);
check('alt card label', (await txt('.xp-alt')).includes('若当时实行夏令时'));
check('alt card has asc', (await txt('.xp-alt')).includes('上升'));
await click('[data-action="copy-prompt"]');
const copied2 = await page.evaluate(() => window.__copied || '');
check('prompt has two charts', copied2.includes('备选盘（若当时实行夏令时') && copied2.includes('两套读法'), copied2.slice(0, 60));
await shot('06-dst-alt.png', true);

// 9. 时间未知
await click('[data-action="back-form"]');
await click('[data-action="pick-dst"][data-v="no"]');
await click('[data-action="pick-accuracy"][data-v="unknown"]');
await page.waitForTimeout(80);
await click('[data-action="compute"]');
await page.waitForTimeout(150);
check('unknown time result', (await txt('.xp-summary')).includes('时间未知'));
check('unknown time note', (await page.locator('.xp-card').filter({ hasText: '时间口径' }).first().textContent()).includes('按正午 12:00 排盘'));
await click('[data-action="copy-prompt"]');
const copied3 = await page.evaluate(() => window.__copied || '');
check('unknown prompt two readings', copied3.includes('请给两套读法'));

// 10. 时间大概 → 备选盘
await click('[data-action="back-form"]');
await click('[data-action="pick-accuracy"][data-v="approx"]');
await page.waitForTimeout(80);
await click('[data-action="compute"]');
await page.waitForTimeout(150);
check('approx alt card', await count('.xp-alt') === 1 && (await txt('.xp-alt')).includes('晚 30 分钟'));

// 11. 经纬度留空 → 只算行星
await click('[data-action="back-form"]');
await click('[data-action="pick-accuracy"][data-v="exact"]');
await page.locator('#xp-city').selectOption('__manual__');
await page.waitForTimeout(80);
await page.locator('#xp-lat').fill('');
await page.locator('#xp-lon').fill('');
await page.waitForTimeout(100);
check('preview no geo hint', (await txt('#xp-preview')).includes('只算行星落座与相位'), await txt('#xp-preview'));
await click('[data-action="compute"]');
await page.waitForTimeout(150);
check('no geo result tag 仅行星', (await txt('.xp-summary')).includes('仅行星'));
check('no geo angles note', (await txt('.xp-angles')).includes('未计算上升与中天'));
check('no geo rows still 12', await count('.xp-table .xp-row') === 12);
check('no geo house dash', (await txt('.xp-table .xp-row')).includes('—'));
await click('[data-action="copy-prompt"]');
const copied4 = await page.evaluate(() => window.__copied || '');
check('no geo prompt note', copied4.includes('未提供出生地经纬度'));

// 12. 手动经纬度 + 其他城市
await click('[data-action="back-form"]');
await page.locator('#xp-city').selectOption('__manual__');
await page.waitForTimeout(80);
await page.locator('#xp-lat').fill('31.23');
await page.locator('#xp-lon').fill('121.47');
await page.waitForTimeout(80);
await click('[data-action="compute"]');
await page.waitForTimeout(150);
check('manual geo result has asc', (await txt('.xp-angles')).includes('上升'));
check('manual geo city tag', (await txt('.xp-summary')).includes('未填城市'));

// 13. 城市切换带出时区
await click('[data-action="back-form"]');
await page.locator('#xp-city').selectOption('东京');
await page.waitForTimeout(100);
check('tokyo tz 9', (await page.locator('#xp-tz').inputValue()) === '9');
check('tokyo lat', Math.abs(parseFloat(await page.locator('#xp-lat').inputValue()) - 35.6762) < 0.001);
await page.locator('#xp-city').selectOption('纽约');
await page.waitForTimeout(100);
check('ny tz -5', (await page.locator('#xp-tz').inputValue()) === '-5');
await page.locator('#xp-city').selectOption('北京');
await page.waitForTimeout(100);

// 14. 人物库互通：预置六爻人物
await page.evaluate(() => {
  const list = JSON.parse(localStorage.getItem('fy_people_v1') || '[]');
  list.push({ id: 'ly-1', name: '张三', gender: '男', birthRaw: '1988-03-15 14:20', birthTime: null, birthYearOnly: false, birthCalendar: '公历', birthLeap: false, relation: '朋友', city: '上海', residence: '北京', tzOffset: 8, dst: 'no', lat: null, lon: null, createdAt: 1, updatedAt: 1 });
  list.push({ id: 'ly-2', name: '李四', gender: '不便透露', birthRaw: '1992', birthTime: null, birthYearOnly: true, birthCalendar: '公历', birthLeap: false, relation: '', city: '', tzOffset: null, dst: 'no', lat: null, lon: null, createdAt: 2, updatedAt: 2 });
  localStorage.setItem('fy_people_v1', JSON.stringify(list));
});
await page.reload();
await page.waitForTimeout(300);
check('reload no onboarding', await count('.modal') === 0);
const optTexts = await page.locator('#xp-person option').allTextContents();
check('people from liuyao visible', optTexts.some(t => t.includes('张三')) && optTexts.some(t => t.includes('李四')), optTexts.join(' | '));
await page.locator('#xp-person').selectOption('ly-1');
await page.waitForTimeout(150);
check('apply person name', (await page.locator('#xp-name').inputValue()) === '张三');
check('apply person date', (await page.locator('#xp-date').inputValue()) === '1988-03-15');
check('apply person time', (await page.locator('#xp-time').inputValue()) === '14:20');
check('apply person city', (await page.locator('#xp-city').inputValue()) === '上海');
check('apply person gender', (await txt('.xp-seg-btn.active')) === '男');
await shot('07-person-applied.png', true);
await click('[data-action="compute"]');
await page.waitForTimeout(300);
const afterCompute = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_v1') || '[]').find(p => p.id === 'ly-1'));
check('xp save keeps residence', !!afterCompute && afterCompute.residence === '北京' && afterCompute.city === '上海', JSON.stringify(afterCompute && { c: afterCompute.city, r: afterCompute.residence }));
await click('[data-action="back-form"]');
await page.waitForTimeout(150);
await page.locator('#xp-person').selectOption('ly-2');
await page.waitForTimeout(150);
check('year-only person date', (await page.locator('#xp-date').inputValue()) === '1992-01-01');
check('year-only person accuracy unknown', (await page.locator('[data-action="pick-accuracy"].active').textContent()).includes('不知道'));
check('year-only toast', (await toastText()).includes('只填了出生年份'));
await page.locator('#xp-person').selectOption('');
await page.waitForTimeout(150);
check('deselect person clears name', (await page.locator('#xp-name').inputValue()) === '', await page.locator('#xp-name').inputValue());
check('deselect person clears date', (await page.locator('#xp-date').inputValue()) === '', await page.locator('#xp-date').inputValue());
check('deselect person clears time', (await page.locator('#xp-time').inputValue()) === '', await page.locator('#xp-time').inputValue());
check('deselect person resets city', (await page.locator('#xp-city').inputValue()) === '北京', await page.locator('#xp-city').inputValue());
check('deselect person resets gender', (await txt('.xp-seg-btn.active')) === '不便透露', await txt('.xp-seg-btn.active'));
check('deselect person resets accuracy', (await page.locator('[data-action="pick-accuracy"].active').textContent()).includes('准确'), await page.locator('[data-action="pick-accuracy"].active').textContent());
check('deselect person keeps select empty', (await page.locator('#xp-person').inputValue()) === '');

// 15. 信息弹层
await click('[data-action="info"]');
check('info modal', await count('.modal') === 1 && (await txt('#modal-title')) === '计算口径与说明');
check('info has 夏令时', (await txt('.modal')).includes('1986–1991'));
check('info has 普拉西度', (await txt('.modal')).includes('普拉西度'));
await shot('08-info.png', true);
await click('[data-action="modal-close"]');
check('info closed', await count('.modal') === 0);

// 16. 历史删除（左滑）
await click('[data-action="tab"][data-tab="history"]');
const before = await count('.history-item');
check('history has records', before >= 4, String(before));
await page.locator('.swipe-row').first().locator('.swipe-content').evaluate(el => { el.style.transform = 'translateX(-84px)'; el.parentNode.classList.add('open'); });
await page.waitForTimeout(80);
await page.locator('.swipe-row.open .swipe-del').first().click();
await page.waitForTimeout(120);
check('delete confirm modal', await count('.modal') === 1 && (await txt('#modal-title')).includes('删除这条记录'));
await click('[data-action="confirm-ok"]');
await page.waitForTimeout(150);
check('record deleted', await count('.history-item') === before - 1, (await count('.history-item')) + ' vs ' + before);
check('delete toast', (await toastText()).includes('已删除'));

// 17. 导出 / 导入
const dl = await Promise.all([page.waitForEvent('download'), click('[data-action="export"]')]);
const dlPath = await dl[0].path();
const exported = JSON.parse(fs.readFileSync(dlPath, 'utf8'));
check('export app', exported.app === '肥鱼星盘' && Array.isArray(exported.records) && exported.records.length === before - 1);
check('export filename', dl[0].suggestedFilename().startsWith('肥鱼星盘记录-') && dl[0].suggestedFilename().endsWith('.json'), dl[0].suggestedFilename());
const importPayload = { app: '肥鱼星盘', version: 1, records: [
  { id: 'imp-1', createdAt: 1700000000000, inputs: { name: '导入甲', gender: '男', date: '2000-01-01', time: '12:00', timeAccuracy: 'exact', tzOffset: 0, dst: 'no', city: '伦敦', lat: 51.5074, lon: -0.1278, topics: ['财富'] }, summary: { name: '导入甲', line: '太阳摩羯 · 月亮天蝎 · 上升白羊' } },
  { id: 'imp-bad', inputs: { date: 'bad' } },
  exported.records[0]
] };
fs.writeFileSync(path.join(shots, 'xp_import.json'), JSON.stringify(importPayload));
await page.locator('#import-file').setInputFiles(path.join(shots, 'xp_import.json'));
await page.waitForTimeout(250);
check('import toast', (await toastText()).includes('新增 1 条') && (await toastText()).includes('跳过重复 1 条') && (await toastText()).includes('忽略无效 1 条'), await toastText());
check('imported record listed', (await page.locator('.history-item').allTextContents()).some(t => t.includes('导入甲')));
await page.locator('.history-item', { hasText: '导入甲' }).first().click();
await page.waitForTimeout(120);
check('imported record opens', (await txt('.xp-name')) === '导入甲' && (await txt('.xp-summary')).includes('伦敦'));

// 18. 布局：320 / 375 / 414 无横向滚动，触控 ≥44
for (const w of [320, 375, 414]) {
  await page.setViewportSize({ width: w, height: 800 });
  await page.waitForTimeout(120);
  if (await count('[data-action="back-form"]')) { await click('[data-action="back-form"]'); await page.waitForTimeout(100); }
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  check('no h-scroll form @' + w, sw <= w, 'scrollWidth=' + sw);
  await click('[data-action="compute"]');
  await page.waitForTimeout(150);
  const sw2 = await page.evaluate(() => document.documentElement.scrollWidth);
  check('no h-scroll result @' + w, sw2 <= w, 'scrollWidth=' + sw2);
  if (w === 320) await shot('09-result-320.png', true);
  if (w === 414) await shot('10-result-414.png', true);
  await click('[data-action="back-form"]');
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

// 19. 无外部请求 / 无 JS 错误
const external = requests.filter(u => !u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:'));
check('no external requests', external.length === 0, external.join(', '));
check('no js errors', errors.length === 0, errors.join(' | '));

const failed = results.filter(r => !r.ok);
console.log('\nTOTAL ' + results.length + ' | PASS ' + (results.length - failed.length) + ' | FAIL ' + failed.length);
if (failed.length) console.log(failed.map(f => ' - ' + f.name + ' :: ' + f.detail).join('\n'));
await browser.close();
process.exit(failed.length ? 1 : 0);
