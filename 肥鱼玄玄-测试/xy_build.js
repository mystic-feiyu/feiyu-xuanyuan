const fs = require('fs');
const path = require('path');
const dir = __dirname;
const out = path.resolve(process.argv[2] || path.join(dir, '..', '肥鱼玄玄.html'));

/* 输入解析：全部输入优先取本项目内文件；后面的候选路径只是历史位置兜底（Capy 临时工作目录被清理后项目仍可独立构建）。 */
function pick(name, cands) {
  for (var i = 0; i < cands.length; i++) {
    if (fs.existsSync(cands[i])) return cands[i];
  }
  throw new Error('missing input ' + name + ', tried:\n  ' + cands.join('\n  '));
}

var STANDALONE = path.join(dir, '..', '独立版（六爻·择日·星盘）');
var WORK_LY_TEST = 'C:/Users/Pondsi/.capy/work/ly-test';
var WORK_WHALE = 'C:/Users/Pondsi/.capy/work/ly-build/whale';
var OLD_WORKTREE = 'C:/Users/Pondsi/.capy/worktrees/jam_01MAPSX52BX5SC6YRVQ4S8WMJX';

const baseCssPath = pick('liuyao_base.css', [path.join(dir, 'liuyao_base.css'), path.join(WORK_LY_TEST, 'liuyao_base.css')]);
const baseCss = fs.readFileSync(baseCssPath, 'utf8');
const rootStart = baseCss.indexOf(':root');
const rootEnd = baseCss.indexOf('}', rootStart) + 1;
if (rootStart < 0 || rootEnd <= rootStart) throw new Error('root block not found');
const rootBlock = baseCss.slice(rootStart, rootEnd);

const shellCss = fs.readFileSync(path.join(dir, 'xy_shell.css'), 'utf8');
const shellJs = fs.readFileSync(path.join(dir, 'xy_shell.js'), 'utf8');
const shellHtml = fs.readFileSync(path.join(dir, 'xy_shell.html'), 'utf8');

const liuyaoPath = pick('肥鱼六爻.html', [path.join(dir, '肥鱼六爻.html'), path.join(OLD_WORKTREE, '六爻起卦记录器.html')]);
const liuyao = fs.readFileSync(liuyaoPath, 'utf8');
const zrPath = pick('肥鱼择日.html', [path.join(dir, '肥鱼择日.html'), path.join(STANDALONE, '肥鱼择日.html'), path.join(OLD_WORKTREE, '肥鱼择日.html')]);
const zr = fs.readFileSync(zrPath, 'utf8');
const xpPath = pick('肥鱼星盘.html', [path.join(dir, '肥鱼星盘.html'), path.join(STANDALONE, '肥鱼星盘.html'), path.join(OLD_WORKTREE, '肥鱼星盘.html')]);
const xp = fs.readFileSync(xpPath, 'utf8');

const lunar = fs.readFileSync(pick('lunar.min.js', [path.join(dir, 'lunar.min.js'), path.join(WORK_LY_TEST, 'lunar.min.js')]), 'utf8');
const astro = fs.readFileSync(path.join(dir, 'astro.js'), 'utf8');
const people = fs.readFileSync(path.join(dir, 'fy_people.js'), 'utf8');
const xpCore = fs.readFileSync(path.join(dir, 'xp_core.js'), 'utf8');
const ptCore = fs.readFileSync(path.join(dir, 'pt_core.js'), 'utf8');

const iconPath = pick('icon-128.png', [path.join(dir, 'icon-128.png'), path.join(WORK_WHALE, 'icon-128.png')]);
const favicon = fs.readFileSync(iconPath).toString('base64');
const chibiPath = pick('chibi-front-460.webp', [path.join(dir, 'chibi-front-460.webp')]);
const chibi = fs.readFileSync(chibiPath).toString('base64');

function injectHideTopbar(html) {
  const style = '<style>.topbar{display:none!important}</style>';
  if (!html.includes('</head>')) throw new Error('no </head>');
  return html.replace('</head>', style + '\n</head>');
}

function escapeForScriptText(html) {
  return html.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
}

const lSrc = escapeForScriptText(injectHideTopbar(liuyao));
const zSrc = escapeForScriptText(injectHideTopbar(zr));
const xSrc = escapeForScriptText(injectHideTopbar(xp));
for (const [name, src] of [['liuyao', lSrc], ['zr', zSrc], ['xp', xSrc]]) {
  if (/<\/script/i.test(src)) throw new Error(name + ' escape failed');
  if (/<!--/.test(src)) throw new Error(name + ' comment escape failed');
}

for (const [name, src] of [['lunar', lunar], ['astro', astro], ['people', people], ['xpCore', xpCore], ['ptCore', ptCore], ['shellJs', shellJs]]) {
  if (/<\/script/i.test(src)) throw new Error(name + ' contains </script');
}

const js = [lunar, astro, people, xpCore, ptCore, shellJs].join('\n;\n');

let html = shellHtml
  .replace('__FAVICON__', () => favicon)
  .replace('/*__SHELL_CSS__*/', () => rootBlock + '\n' + shellCss)
  .replace('__CHIBI__', () => chibi)
  .replace('__LIUYAO__', () => lSrc)
  .replace('__ZR__', () => zSrc)
  .replace('__XP__', () => xSrc)
  .replace('/*__SHELL_JS__*/', () => js);

fs.writeFileSync(out, html);
console.log('built', out, fs.statSync(out).size, 'bytes');
