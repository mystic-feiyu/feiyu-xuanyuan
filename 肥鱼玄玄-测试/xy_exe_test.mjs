import { chromium } from 'playwright-core';
const b = await chromium.connectOverCDP('http://127.0.0.1:9226');
const ctx = b.contexts()[0];
const page = ctx.pages().find(p => p.url().includes('xuanyuan.local')) || ctx.pages()[0];
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.waitForTimeout(700);
await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
await page.reload();
await page.waitForTimeout(900);
const out = {};
const txt = async (sel) => (await page.locator(sel).first().textContent() || '').trim();
out.url = page.url();
out.title = await page.title();
out.h1 = await txt('#xy-title');
out.cards = await page.locator('.xy-card[data-mod] .xy-card-title').allTextContents();
out.addTile = await page.locator('.xy-card-add').count();
out.toolCards = await page.locator('.xy-tool-card').count();
out.fab = await page.locator('#xy-fab').isVisible();
await page.screenshot({ path: 'shots-xy/exe-01-home.png' });
// 模块右键/长按菜单
await page.locator('.xy-card[data-mod]').first().click({ button: 'right' });
await page.waitForTimeout(200);
out.modSheet = (await txt('#xy-modal-title'));
out.modSheetActions = await page.locator('.xy-sheet-actions .btn').allTextContents();
await page.locator('[data-action="modal-close"]').click();
await page.waitForTimeout(150);

// 六爻
await page.locator('.xy-card[data-open="liuyao"]').click();
await page.waitForTimeout(900);
out.liuyaoTitle = await txt('#xy-title');
const lf = page.frameLocator('#xy-frame');
if (await lf.locator('[data-action="onboard-confirm"]').count()) { await lf.locator('[data-action="onboard-confirm"]').click(); await page.waitForTimeout(250); }
out.liuyaoChoices = await lf.locator('.choice').count();
for (let i = 0; i < 6; i++) { await lf.locator('.choice[data-n="2"]').click(); await page.waitForTimeout(70); }
await lf.locator('[data-action="reveal"]').click();
await page.waitForTimeout(350);
out.liuyaoHex = (await lf.locator('.hex-card .hex-name').allTextContents()).map(s => s.trim());
out.pill = await txt('#xy-pill');
// 六爻里加提问人
await lf.locator('.asker-fab').click();
await page.waitForTimeout(250);
out.lyModalTitle = (await lf.locator('#modal-title').textContent()).trim();
await lf.locator('[data-action="asker-new"]').click();
await page.waitForTimeout(150);
await lf.locator('#asker-name').fill('桌面测试');
await lf.locator('#asker-birth').fill('1990-05-12 08:30');
await page.waitForTimeout(100);
await lf.locator('[data-action="asker-save"]').click();
await page.waitForTimeout(900);
await page.screenshot({ path: 'shots-xy/exe-02-liuyao.png' });
await page.locator('#xy-back').click();
await page.waitForTimeout(300);
out.backHome = await page.locator('#xy-home').isVisible();

// 择日
await page.locator('.xy-card[data-open="zr"]').click();
await page.waitForTimeout(900);
out.zrTitle = await txt('#xy-title');
const zf = page.frameLocator('#xy-frame');
if (await zf.locator('[data-action="onboard-confirm"]').count()) { await zf.locator('[data-action="onboard-confirm"]').click(); await page.waitForTimeout(250); }
out.zrEvents = await zf.locator('.zr-event-btn').count();
out.zrPeopleOpts = await zf.locator('#zr-person-pick option').allTextContents();
await zf.locator('[data-action="compute"]').click();
await page.waitForTimeout(700);
out.zrSlots = await zf.locator('.zr-slot-card').count();
await page.screenshot({ path: 'shots-xy/exe-03-zr.png' });
await page.locator('#xy-back').click();
await page.waitForTimeout(300);

// 星盘
await page.locator('.xy-card[data-open="xp"]').click();
await page.waitForTimeout(900);
out.xpTitle = await txt('#xy-title');
const xf = page.frameLocator('#xy-frame');
if (await xf.locator('[data-action="onboard-confirm"]').count()) { await xf.locator('[data-action="onboard-confirm"]').click(); await page.waitForTimeout(250); }
out.xpPeopleOpts = await xf.locator('#xp-person option').allTextContents();
await xf.locator('#xp-person').selectOption({ label: out.xpPeopleOpts.find(t => t.includes('桌面测试')) });
await page.waitForTimeout(250);
out.xpApplied = (await xf.locator('#xp-name').inputValue()) + ' / ' + (await xf.locator('#xp-date').inputValue()) + ' ' + (await xf.locator('#xp-time').inputValue());
await xf.locator('[data-action="compute"]').click();
await page.waitForTimeout(400);
out.xpSummary = (await xf.locator('.xp-summary-line b').first().textContent()).trim();
out.xpRows = await xf.locator('.xp-table .xp-row').count();
await page.screenshot({ path: 'shots-xy/exe-04-xp.png' });
await page.locator('#xy-back').click();
await page.waitForTimeout(300);

// 提示词工具 E1
await page.locator('.xy-tool-card[data-tool="e1"]').click();
await page.waitForTimeout(250);
out.toolTitle = await txt('#xy-title');
await page.locator('[data-tool-field="birth"]').fill('2001-04-23 04:50');
await page.locator('[data-tool-field="lon"]').fill('109.94');
await page.locator('[data-action="tool-run"]').click();
await page.waitForTimeout(400);
out.e1Data = (await txt('#xy-tool-data')).slice(0, 80);
out.e1PromptLen = (await page.locator('#xy-prompt-text').inputValue()).length;
await page.screenshot({ path: 'shots-xy/exe-05-tool.png' });
await page.locator('#xy-back').click();
await page.waitForTimeout(250);

// 记录
await page.locator('#xy-fab').click();
await page.waitForTimeout(300);
out.peopleTitle = await txt('#xy-title');
out.peopleNames = await page.locator('.xy-person-name').allTextContents();
out.peopleLetters = await page.locator('.xy-letter').allTextContents();
await page.screenshot({ path: 'shots-xy/exe-06-people.png' });
out.errors = errors;
console.log(JSON.stringify(out, null, 1));
await b.close();
