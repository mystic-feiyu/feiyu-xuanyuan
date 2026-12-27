// 肥鱼六爻 · 解卦提示词测试：提示词里必须写出排好的卦象（本卦/变卦/互卦/动爻/六爻阴阳），不能只让用户看见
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

await page.goto(pathToFileURL(HTML).href);
await page.waitForTimeout(300);
if (await page.locator('[data-action="onboard-confirm"]').count()) {
  await page.locator('[data-action="onboard-confirm"]').first().click();
  await page.waitForTimeout(200);
}

const promptOf = (rec) => page.evaluate((r) => window.__LY__.buildPromptText(r), rec);
const meta = () => page.evaluate(() => window.__LY__.newMeta());
const baseMeta = await meta();

// 1) 金钱卦 A 口径：山雷颐 → 天雷无妄，四爻、五爻动（与截图同一卦）
const coinRec = { id: 't-coin', createdAt: Date.now(), method: 'coin', mode: 'A', lines: [2, 1, 1, 3, 3, 2], numbers: null, otherText: '', note: '', meta: baseMeta };
let p = await promptOf(coinRec);
check('coin 提示词含本卦 山雷颐', p.includes('本卦：山雷颐（上艮 · 下震）'));
check('coin 提示词含变卦 天雷无妄', p.includes('变卦：天雷无妄（上乾 · 下震）'));
check('coin 提示词含互卦 坤为地', p.includes('互卦：坤为地（上坤 · 下坤）'));
check('coin 提示词含动爻 四爻五爻', p.includes('动爻：四爻（老阴 × → 变阳）、五爻（老阴 × → 变阳）'));
check('coin 提示词含六爻阴阳明细', p.includes('初爻：阳（少阳）') && p.includes('四爻：阴（老阴 × 动 → 变阳）') && p.includes('上爻：阳（少阳）'));
check('coin 提示词要求直接采用不重排', p.includes('直接采用，不要重排、不要重摇'));

// 2) 金钱卦 A 口径：无动爻（山雷颐静卦）
const stillRec = { ...coinRec, id: 't-still', lines: [2, 1, 1, 1, 1, 2] };
p = await promptOf(stillRec);
check('无动爻：本卦变卦同为山雷颐', p.includes('本卦：山雷颐') && p.includes('变卦：山雷颐'));
check('无动爻：写明无动爻', p.includes('动爻：无动爻（之卦同本卦）'));

// 3) 金钱卦 B 口径：同一卦（山雷颐 → 天雷无妄，四爻五爻动）应得到相同卦象
const coinB = { ...coinRec, id: 't-coin-b', mode: 'B', lines: [1, 2, 2, 0, 0, 1] };
p = await promptOf(coinB);
check('B 口径同卦同结果', p.includes('本卦：山雷颐') && p.includes('变卦：天雷无妄') && p.includes('动爻：四爻（老阴 × → 变阳）、五爻（老阴 × → 变阳）'));
check('B 口径不再要求 AI 自己换算排卦', !p.includes('请先换算') && p.includes('工具已按此换算并排好卦'));

// 4) 时间卦：提示词含排卦结果段
const timeRec = { id: 't-time', createdAt: Date.UTC(2026, 10, 15, 15, 23), method: 'time', mode: 'A', lines: null, numbers: null, otherText: '', note: '', meta: baseMeta };
const timeReading = await page.evaluate((r) => { const x = window.__LY__.getReading(r); return { ben: x.ben.name, bian: x.bian.name, moving: x.movingNames }; }, timeRec);
p = await promptOf(timeRec);
check('时间卦提示词含本卦', p.includes('本卦：' + timeReading.ben + '（上'));
check('时间卦提示词含变卦', p.includes('变卦：' + timeReading.bian + '（上'));
check('时间卦提示词含互卦与六爻', p.includes('互卦：') && p.includes('六爻（由初爻到上爻'));

// 5) 数字卦：1、2、3 → 天泽履 → 乾为天，三爻动，互卦 风火家人
const numRec = { id: 't-num', createdAt: Date.now(), method: 'number', mode: 'A', lines: null, numbers: [1, 2, 3], otherText: '', note: '', meta: baseMeta };
p = await promptOf(numRec);
check('数字卦提示词含本卦 天泽履', p.includes('本卦：天泽履（上乾 · 下兑）'));
check('数字卦提示词含变卦 乾为天', p.includes('变卦：乾为天（上乾 · 下乾）'));
check('数字卦提示词含互卦 风火家人', p.includes('互卦：风火家人（上巽 · 下离）'));
check('数字卦提示词含动爻 三爻', p.includes('动爻：三爻（老阴 × → 变阳）'));

// 6) 其他方式：同样带排卦结果
const otherRec = { ...coinRec, id: 't-other', method: 'other', otherText: '报数起卦' };
p = await promptOf(otherRec);
check('其他方式提示词含本卦与六爻', p.includes('本卦：山雷颐') && p.includes('六爻（由初爻到上爻'));

check('无 JS 报错', errors.length === 0, errors.join(' ; '));

await browser.close();
const pass = results.filter(r => r.ok).length;
console.log('TOTAL ' + results.length + ' | PASS ' + pass + ' | FAIL ' + (results.length - pass));
if (pass !== results.length) process.exit(1);
