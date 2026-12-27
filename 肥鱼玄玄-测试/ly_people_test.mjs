import { chromium } from 'playwright-core';
import { pathToFileURL, fileURLToPath } from 'url';
import fs from 'fs';
import path from 'path';

const here = path.dirname(fileURLToPath(import.meta.url));
function pick(cands) {
  for (const c of cands) { try { fs.accessSync(c); return c; } catch (e) {} }
  throw new Error('missing input: ' + cands.join(' | '));
}

const HTML = pick([path.join(here, '肥鱼六爻.html'), 'C:/Users/Pondsi/.capy/worktrees/jam_01MAPSX52BX5SC6YRVQ4S8WMJX/六爻起卦记录器.html']);
const url = pathToFileURL(HTML).href;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const shots = 'C:/Users/Pondsi/.capy/work/ly-test/shots-ly-people';
fs.mkdirSync(shots, { recursive: true });

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? 'PASS' : 'FAIL') + ' | ' + name + (detail ? ' | ' + detail : ''));
}

const browser = await chromium.launch({ executablePath: EDGE, headless: true });
const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, locale: 'zh-CN' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
const txt = async (sel) => (await page.locator(sel).first().textContent() || '').trim();
const count = async (sel) => await page.locator(sel).count();
const click = async (sel) => { await page.locator(sel).first().click(); await page.waitForTimeout(100); };
const shot = async (name) => { await page.screenshot({ path: path.join(shots, name) }); };

await page.goto(url);
await page.waitForTimeout(300);
if (await count('[data-action="onboard-confirm"]')) await click('[data-action="onboard-confirm"]');
check('fab exists', await count('.asker-fab') === 1);
check('fab text 记录', (await txt('.asker-fab')) === '记录');
const fabBox = await page.locator('.asker-fab').boundingBox();
check('fab bottom-right', fabBox && fabBox.x + fabBox.width > 375 - 40 && fabBox.y + fabBox.height > 812 - 110, JSON.stringify(fabBox));
check('fab small', fabBox && fabBox.height <= 44 && fabBox.width <= 90, JSON.stringify(fabBox));
await shot('01-cast-fab.png');

// 1. 新建提问人 → 写入共享库
await click('.asker-fab');
check('modal title 记录 · 提问人', (await txt('#modal-title')) === '记录 · 提问人');
check('modal desc mentions 互通', (await txt('.modal-desc')).includes('互通'));
check('empty list', await count('.asker-empty') === 1);
await click('[data-action="asker-new"]');
await page.locator('#asker-name').fill('张三');
await click('[data-action="asker-form-choice"][data-field="gender"][data-value="男"]');
await page.locator('#asker-birth').fill('1988-03-15 14:20');
check('asker modal has place fields', await count('#asker-city') === 1 && await count('#asker-residence') === 1);
await page.locator('#asker-city').fill('上海');
await page.locator('#asker-residence').fill('北京');
await page.waitForTimeout(100);
await click('[data-action="asker-save"]');
await page.waitForTimeout(900);
let shared = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_v1') || '[]'));
check('shared has 张三', shared.length === 1 && shared[0].name === '张三' && shared[0].gender === '男', JSON.stringify(shared[0] || {}));
check('shared birthRaw', shared[0].birthRaw === '1988-03-15 14:20');
check('shared city and residence', shared[0].city === '上海' && shared[0].residence === '北京', JSON.stringify({ c: shared[0].city, r: shared[0].residence }));
check('shared updatedAt', typeof shared[0].updatedAt === 'number' && shared[0].updatedAt > 0);

// 2. 再加几个，检查首字母排序
for (const [name, birth] of [['李四', '1992-07-01 09:00'], ['阿宝', '1995-01-01 10:00'], ['王五', '1990-05-12 08:30'], ['Zoe', '1999-09-09 09:09']]) {
  await click('.asker-fab');
  await click('[data-action="asker-new"]');
  await page.locator('#asker-name').fill(name);
  await page.locator('#asker-birth').fill(birth);
  await page.waitForTimeout(80);
  await click('[data-action="asker-save"]');
  await page.waitForTimeout(200);
}
await page.waitForTimeout(900);
shared = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_v1') || '[]'));
check('shared has 5', shared.length === 5, String(shared.length));
await click('.asker-fab');
const letters = await page.locator('.asker-group-letter').allTextContents();
check('letters sorted A L W Z', letters.join(',') === 'A,L,W,Z', letters.join(','));
const names = await page.locator('.asker-item-name').allTextContents();
check('names sorted by initial', names.join(',') === '阿宝,李四,王五,张三,Zoe', names.join(','));
await shot('02-askers-sorted.png');

// 3. 编辑 → 同步
await page.locator('.asker-item', { hasText: '李四' }).locator('[data-action="asker-edit"]').click();
await page.waitForTimeout(100);
await page.locator('#asker-name').fill('李四改');
await click('[data-action="asker-save"]');
await page.waitForTimeout(900);
shared = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_v1') || '[]'));
check('edit synced', shared.some(p => p.name === '李四改') && !shared.some(p => p.name === '李四'), shared.map(p => p.name).join(','));

// 4. 删除 → 同步 + 墓碑
await click('.asker-fab');
await page.locator('.asker-item', { hasText: '阿宝' }).locator('[data-action="asker-delete"]').click();
await page.waitForTimeout(100);
await click('[data-action="asker-delete-confirm"]');
await page.waitForTimeout(900);
shared = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_v1') || '[]'));
const tomb = await page.evaluate(() => JSON.parse(localStorage.getItem('fy_people_del_v1') || '[]'));
check('delete synced', !shared.some(p => p.name === '阿宝'), shared.map(p => p.name).join(','));
check('tombstone added', tomb.length === 1 && tomb[0].id, JSON.stringify(tomb));

// 5. 外部（星盘/玄玄）新增人物 → 六爻刷新后可见
await page.evaluate(() => {
  const list = JSON.parse(localStorage.getItem('fy_people_v1') || '[]');
  list.push({ id: 'xp-1', name: '陈星盘', gender: '女', birthRaw: '1991-08-08 08:08', birthTime: null, birthYearOnly: false, birthCalendar: '公历', birthLeap: false, relation: '', city: '上海', tzOffset: 8, dst: 'no', lat: 31.2304, lon: 121.4737, createdAt: 100, updatedAt: 100 });
  localStorage.setItem('fy_people_v1', JSON.stringify(list));
});
await page.reload();
await page.waitForTimeout(400);
if (await count('[data-action="onboard-confirm"]')) await click('[data-action="onboard-confirm"]');
await click('.asker-fab');
const names2 = await page.locator('.asker-item-name').allTextContents();
check('external person visible in liuyao', names2.includes('陈星盘'), names2.join(','));
const letters2 = await page.locator('.asker-group-letter').allTextContents();
check('letters include C', letters2.includes('C'), letters2.join(','));
await shot('03-askers-after-sync.png');

// 6. 外部删除（墓碑）→ 六爻刷新后不可见
await page.evaluate(() => {
  const list = JSON.parse(localStorage.getItem('fy_people_v1') || '[]').filter(p => p.id !== 'xp-1');
  localStorage.setItem('fy_people_v1', JSON.stringify(list));
  const t = JSON.parse(localStorage.getItem('fy_people_del_v1') || '[]');
  t.push({ id: 'xp-1', at: Date.now() + 1000 });
  localStorage.setItem('fy_people_del_v1', JSON.stringify(t));
});
await page.reload();
await page.waitForTimeout(400);
if (await count('[data-action="onboard-confirm"]')) await click('[data-action="onboard-confirm"]');
await click('.asker-fab');
const names3 = await page.locator('.asker-item-name').allTextContents();
check('external delete respected', !names3.includes('陈星盘'), names3.join(','));
const localAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('ly_askers_v1') || '[]'));
check('local askers cleaned', !localAfter.some(p => p.id === 'xp-1'), localAfter.map(p => p.name).join(','));

// 7. 选用提问人流程仍可用（解卦信息里）
await click('[data-action="asker-close"]');
check('modal closed', await count('.modal') === 0);
check('no js errors', errors.length === 0, errors.join(' | '));

const failed = results.filter(r => !r.ok);
console.log('\nTOTAL ' + results.length + ' | PASS ' + (results.length - failed.length) + ' | FAIL ' + failed.length);
if (failed.length) console.log(failed.map(f => ' - ' + f.name + ' :: ' + f.detail).join('\n'));
await browser.close();
process.exit(failed.length ? 1 : 0);
