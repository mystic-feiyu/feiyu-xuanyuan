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
  path.join(here, '..', '独立版（六爻·择日·星盘）', '肥鱼择日.html'),
  path.join(here, '肥鱼择日.html'),
  'C:/Users/Pondsi/.capy/work/ly-test/肥鱼择日.html'
]);
const url = pathToFileURL(HTML).href;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? 'PASS' : 'FAIL') + ' | ' + name + (detail ? ' | ' + detail : ''));
}
const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const context = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: 'zh-CN' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
const txt = async (sel) => (await page.locator(sel).first().textContent() || '').trim();
const count = async (sel) => await page.locator(sel).count();
const click = async (sel) => { await page.locator(sel).first().click(); await page.waitForTimeout(100); };

await page.goto(url);
await page.waitForTimeout(300);
if (await count('[data-action="onboard-confirm"]')) await click('[data-action="onboard-confirm"]');
check('person pick exists', await count('#zr-person-pick') === 1);
check('person pick default empty', (await page.locator('#zr-person-pick').inputValue()) === '');
check('save person button exists', await count('[data-action="save-person"]') === 1);

// 预置人物（模拟六爻/星盘）
await page.evaluate(() => {
  localStorage.setItem('fy_people_v1', JSON.stringify([
    { id: 'p-w', name: '王五', gender: '男', birthRaw: '1990-05-12 08:30', birthCalendar: '公历', birthLeap: false, relation: '', city: '北京', residence: '杭州', tzOffset: 8, dst: 'no', lat: 39.9042, lon: 116.4074, createdAt: 1, updatedAt: 1 },
    { id: 'p-a', name: '阿宝', gender: '女', birthRaw: '1995-01-01 10:00', birthCalendar: '农历', birthLeap: false, relation: '', city: '', tzOffset: null, dst: 'no', lat: null, lon: null, createdAt: 2, updatedAt: 2 }
  ]));
});
await page.reload();
await page.waitForTimeout(300);
if (await count('[data-action="onboard-confirm"]')) await click('[data-action="onboard-confirm"]');
const opts = await page.locator('#zr-person-pick option').allTextContents();
check('people listed sorted', opts[1].includes('阿宝') && opts[2].includes('王五'), opts.join(' | '));
await page.locator('#zr-person-pick').selectOption('p-w');
await page.waitForTimeout(150);
check('apply person name', (await page.locator('#zr-pname').inputValue()) === '王五');
check('apply person birth', (await page.locator('#zr-birth').inputValue()) === '1990-05-12 08:30');
check('apply person gender', (await txt('.zr-seg-btn.active')) === '男');
check('apply person preview bazi', (await txt('#zr-person-preview')).includes('庚午 辛巳 丁丑 甲辰'), await txt('#zr-person-preview'));
await click('[data-action="compute"]');
await page.waitForTimeout(300);
const pwAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_v1') || '[]').find(p => p.id === 'p-w'));
check('zr compute keeps residence', !!pwAfter && pwAfter.residence === '杭州' && pwAfter.city === '北京', JSON.stringify(pwAfter && { c: pwAfter.city, r: pwAfter.residence }));
await click('[data-action="back-form"]');
await page.waitForTimeout(150);
await page.locator('#zr-person-pick').selectOption('p-a');
await page.waitForTimeout(150);
check('apply lunar person', (await page.locator('#zr-birth').inputValue()) === '1995-01-01 10:00' && (await page.locator('[data-action="pick-calendar"].active').textContent()) === '农历');
check('lunar person preview', (await txt('#zr-person-preview')).includes('农历'), await txt('#zr-person-preview'));
await page.locator('#zr-person-pick').selectOption('');
await page.waitForTimeout(150);
check('deselect person clears name', (await page.locator('#zr-pname').inputValue()) === '', await page.locator('#zr-pname').inputValue());
check('deselect person clears birth', (await page.locator('#zr-birth').inputValue()) === '', await page.locator('#zr-birth').inputValue());
check('deselect person resets calendar', (await page.locator('[data-action="pick-calendar"].active').textContent()) === '公历', await page.locator('[data-action="pick-calendar"].active').textContent());
check('deselect person resets gender', (await txt('.zr-seg-btn.active')) === '保密', await txt('.zr-seg-btn.active'));
check('deselect person clears preview', !(await txt('#zr-person-preview')).includes('庚午'), await txt('#zr-person-preview'));
check('deselect person keeps pick empty', (await page.locator('#zr-person-pick').inputValue()) === '');

// 手动填写 → 存入人物库
await page.locator('.zr-seg-btn', { hasText: '女' }).first().click();
await page.waitForTimeout(80);
await page.locator('#zr-pname').fill('新人物');
await page.locator('#zr-birth').fill('1988-08-08 08:08');
await page.waitForTimeout(100);
await click('[data-action="save-person"]');
check('save toast', (await txt('#toast')).includes('已存入人物库：新人物'), await txt('#toast'));
let shared = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_v1') || '[]'));
check('saved to shared', shared.length === 3 && shared.some(p => p.name === '新人物' && p.birthRaw === '1988-08-08 08:08'), shared.map(p => p.name).join(','));
check('saved gender kept from form', shared.find(p => p.name === '新人物').gender === '女');

// 排盘自动存入
await page.locator('#zr-pname').fill('自动存');
await page.locator('#zr-birth').fill('1991-09-09 09:09');
await page.waitForTimeout(100);
await click('[data-action="compute"]');
await page.waitForTimeout(300);
shared = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_v1') || '[]'));
check('compute auto-saved', shared.some(p => p.name === '自动存'), shared.map(p => p.name).join(','));
check('no js errors', errors.length === 0, errors.join(' | '));

const failed = results.filter(r => !r.ok);
console.log('\nTOTAL ' + results.length + ' | PASS ' + (results.length - failed.length) + ' | FAIL ' + failed.length);
if (failed.length) console.log(failed.map(f => ' - ' + f.name + ' :: ' + f.detail).join('\n'));
await browser.close();
process.exit(failed.length ? 1 : 0);
