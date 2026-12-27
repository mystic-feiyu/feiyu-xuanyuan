const fs = require('fs');
const path = require('path');
const dir = __dirname;
const out = process.argv[2] || path.join(dir, '肥鱼星盘.html');
const base = fs.readFileSync(path.join(dir, 'liuyao_base.css'), 'utf8');
const appCss = fs.readFileSync(path.join(dir, 'xp_app.css'), 'utf8');
const lunar = fs.readFileSync(path.join(dir, 'lunar.min.js'), 'utf8');
const astro = fs.readFileSync(path.join(dir, 'astro.js'), 'utf8');
const core = fs.readFileSync(path.join(dir, 'xp_core.js'), 'utf8');
const app = fs.readFileSync(path.join(dir, 'xp_app.js'), 'utf8');
const shell = fs.readFileSync(path.join(dir, 'xp_shell.html'), 'utf8');
const iconPath = path.join(process.env.USERPROFILE || process.env.HOME, '.capy', 'work', 'ly-build', 'whale', 'icon-128.png');
const favicon = fs.readFileSync(iconPath).toString('base64');

for (const [name, src] of [['lunar', lunar], ['astro', astro], ['core', core], ['app', app]]) {
  if (/<\/script/i.test(src)) throw new Error(name + ' contains </script');
}

const js = [lunar, astro, core, app].join('\n;\n');
let html = shell
  .replace('__FAVICON__', () => favicon)
  .replace('/*__CSS__*/', () => base + '\n' + appCss)
  .replace('/*__JS__*/', () => js);
fs.writeFileSync(out, html);
console.log('built', out, fs.statSync(out).size, 'bytes');
