// 肥鱼玄玄 · 提示词隐私测试：提示词里不得出现真实姓名（E9 姓名学豁免：分析对象就是姓名本身）
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const PT = require('./pt_core.js');

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail: detail || '' });
  console.log((cond ? 'PASS' : 'FAIL') + ' | ' + name + (detail ? ' | ' + detail : ''));
}

const NAMES = ['王小明', '李小红'];
const EXTRA = { extraNames: NAMES };

function baseValues(tool) {
  const v = {};
  (tool.fields || []).forEach(f => {
    if (/name/i.test(f.key)) v[f.key] = '王小明';
    else if (f.type === 'text' && !/birth|when|date|time/i.test(f.key)) v[f.key] = '想问王小明和李小红的事';
    else if (f.type === 'date') v[f.key] = '1990-05-12';
    else if (f.type === 'time') v[f.key] = '08:30';
  });
  return v;
}

// 1) W8 数字命理：姓名本地参与计算，但提示词里只有代号
let r = PT.runTool(PT.TOOL_MAP['w8'], { name: '王小明', spelling: '拼音', date: '1990-05-12', focus: ['性格'] }, EXTRA);
check('w8 提示词无真实姓名', !r.prompt.includes('王小明'));
check('w8 提示词含代号', r.prompt.includes('求测人甲'));
check('w8 计算结果仍在', r.prompt.includes('生命道路数'));

// 2) E9 姓名学：豁免，姓名保留
r = PT.runTool(PT.TOOL_MAP['e9'], { task: '分析现有姓名', name: '王小明', gender: '男' });
check('e9 保留姓名（分析对象本身）', r.prompt.includes('王小明'));

// 3) 双人合盘：自由文本里提到的姓名也被替换，代号按出现顺序编号
r = PT.runTool(PT.TOOL_MAP['e2'], { birthA: '1990-05-12 08:30', birthB: '1992-08-08 20:00', trouble: '王小明和李小红最近总吵架' }, EXTRA);
check('e2 自由文本姓名被替换', !r.prompt.includes('王小明') && !r.prompt.includes('李小红'));
check('e2 甲乙两个代号都出现', r.prompt.includes('求测人甲') && r.prompt.includes('求测人乙'));

// 4) 全部 23 个工具扫描：除 e9 外任何提示词都不得出现姓名
let leaks = [];
let codeHits = 0;
PT.TOOLS.forEach(t => {
  const rr = PT.runTool(t, baseValues(t), EXTRA);
  if (t.id === 'e9') return;
  if (rr.prompt.includes('王小明') || rr.prompt.includes('李小红')) leaks.push(t.id + ':' + (rr.prompt.match(/.{0,18}(王小明|李小红).{0,10}/) || [''])[0]);
  if (rr.prompt.includes('求测人甲')) codeHits++;
});
check('22 个非豁免工具提示词无姓名', leaks.length === 0, leaks.join(' ; '));
check('多个工具正常使用了代号', codeHits >= 3, '含代号工具数 ' + codeHits);

const pass = results.filter(r => r.ok).length;
console.log('TOTAL ' + results.length + ' | PASS ' + pass + ' | FAIL ' + (results.length - pass));
if (pass !== results.length) process.exit(1);
