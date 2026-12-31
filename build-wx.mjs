/**
 * 微信小游戏工程与浏览器同构预览构建脚本：
 * - esbuild 打包 wx/main.ts -> dist-wx/game.js（小游戏入口）
 * - 生成 dist-wx/game.json / project.config.json，复制贴图/音频，字体 woff2 转 ttf 供 wx.loadFont 使用
 * - 同步产出 dist-wx-preview/（index.html + app.js + 资源）用于浏览器同构验收
 * 用法：node build-wx.mjs   （可用环境变量 WX_APPID 指定小游戏 AppID；未指定时读取 local/wx-appid，缺省用微信开发者工具的小游戏游客测试号 wx6ac3f5090a6b99c5）
 */
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const resDir = join(root, 'assets', 'resources');
const outDir = join(root, 'dist-wx');
const prevDir = join(root, 'dist-wx-preview');
const localId = join(root, 'local', 'wx-appid');
const appid = process.env.WX_APPID || (existsSync(localId) && readFileSync(localId, 'utf8').trim()) || 'wx6ac3f5090a6b99c5';
if (!/^wx[0-9a-f]{16}$/i.test(appid)) throw Error('请检查 WX_APPID 或本机 local/wx-appid');

for (const d of [outDir, prevDir]) {
  mkdirSync(d, { recursive: true });
}

const localCloud = join(root, 'local', 'wx-cloud-env');
const cloudEnv = process.env.WX_CLOUD_ENV || (existsSync(localCloud) && readFileSync(localCloud, 'utf8').trim()) || '';
const ads = {};
for (const scene of ['revive', 'reroll', 'double_coins']) {
  const id = process.env['WX_AD_' + scene.toUpperCase()]?.trim();
  if (!id) continue;
  if (!/^adunit-[a-z0-9]+$/i.test(id)) throw Error('微信广告位编号格式错误 ' + scene);
  ads[scene] = id;
}
if (!ads.revive) console.warn('未配置 WX_AD_REVIVE，微信端不展示广告续摊');
await build({ entryPoints: ['wx/open-data.ts'], bundle: true, minify: true, format: 'iife',
  target: ['es2017'], outfile: join(outDir, 'openData', 'index.js') });

// 1. 打包（同一份 bundle：微信端与浏览器预览端渲染路径完全一致）
await build({
  entryPoints: [join(root, 'wx', 'main.ts')],
  define: { __WX_CLOUD_ENV__: JSON.stringify(cloudEnv), __WX_ADS__: JSON.stringify(ads) },
  bundle: true,
  minify: true,
  format: 'iife',
  // 覆盖 iOS JavaScriptCore / Android V8 小游戏运行时，语法降到 ES2017 更稳妥
  target: ['es2017'],
  outfile: join(outDir, 'game.js'),
});
const bundled = execFileSync('cp', [join(outDir, 'game.js'), join(prevDir, 'app.js')]);
void bundled;

// 2. 复制贴图与音频
for (const sub of ['sprites', 'audio']) {
  const src = join(resDir, sub);
  if (!existsSync(src)) continue;
  for (const d of [outDir, prevDir]) {
    const dst = join(d, sub);
    rmSync(dst, { recursive: true, force: true });
    cpSync(src, dst, { recursive: true });
  }
}

// 3. 字体：微信端转 ttf（wx.loadFont 不支持 woff2）；预览端直接拷贝 woff2
const nextFontDir = join(outDir, 'fonts');
const prevFontDir = join(prevDir, 'fonts');
mkdirSync(nextFontDir, { recursive: true });
mkdirSync(prevFontDir, { recursive: true });
const fontPairs = [
  ['smiley-sans-subset.woff2', 'smiley-sans.ttf', 'smiley-sans.woff2'],
  ['geist-latin.woff2', 'geist.ttf', 'geist.woff2'],
  ['geist-mono-latin.woff2', 'geist-mono.ttf', 'geist-mono.woff2'],
];
for (const [woff, ttf, prevWoff] of fontPairs) {
  const src = join(resDir, 'fonts', woff);
  if (!existsSync(src)) continue;
  const dstTtf = join(nextFontDir, ttf);
  let need = !existsSync(dstTtf) || statSync(dstTtf).mtimeMs < statSync(src).mtimeMs;
  if (need) {
    try {
      execFileSync(
        'python3',
        [
          '-c',
          'import sys;from fontTools.ttLib import TTFont;f=TTFont(sys.argv[1]);f.flavor=None;f.save(sys.argv[2])',
          src,
          dstTtf,
        ],
        { stdio: 'pipe' }
      );
      need = false;
    } catch (err) {
      console.log(`字体转换跳过（缺少 fontTools？）：${woff} -> ${ttf}`);
    }
  }
  cpSync(src, join(prevFontDir, prevWoff));
}

// 4. 微信小游戏配置
const district = join(outDir, 'wuhan');
for (const dir of [outDir, prevDir]) {
  cpSync(join(resDir, 'wuhan'), join(dir, 'wuhan'), { recursive: true });
}
writeFileSync(join(district, 'game.js'), "'use strict';\n");
const gameJson = {
  subpackages: [{ name: 'wuhan', root: 'wuhan/' }],
  openDataContext: 'openData',
  deviceOrientation: 'portrait',
  showStatusBar: false,
  networkTimeout: { request: 10000, connectSocket: 10000, uploadFile: 10000, downloadFile: 10000 },
};
writeFileSync(join(outDir, 'game.json'), JSON.stringify(gameJson, null, 2) + '\n', 'utf8');

const projectConfig = {
  description: '真香幸存者 · 微信小游戏（原生 Canvas 2D 客户端）',
  packOptions: { ignore: [], include: [] },
  setting: {
    urlCheck: false,
    es6: false,
    enhance: false,
    postcss: false,
    minified: true,
    newFeature: false,
    coverView: true,
    nodeModules: false,
    autoAudits: false,
    uglifyFileName: false,
    checkInvalidKey: true,
    checkSiteMap: false,
    uploadWithSourceMap: false,
    compileHotReLoad: false,
    useMultiFrameRuntime: false,
    useApiHook: false,
    useApiHostProcess: false,
    babelSetting: { ignore: [], disablePlugins: [], outputPath: '' },
    useIsolateContext: false,
    useCompilerModule: false,
    userConfirmedUseCompilerModuleSwitch: false,
  },
  libVersion: '3.10.2',
  compileType: 'game',
  appid,
  projectname: 'night-market-chef-wx',
  editorSetting: { tabIndent: 'insertSpaces', tabSize: 2 },
};
writeFileSync(join(outDir, 'project.config.json'), JSON.stringify(projectConfig, null, 2) + '\n', 'utf8');
writeFileSync(join(outDir, 'project.private.config.json'), JSON.stringify({ projectname: 'night-market-chef-wx', setting: { compileHotReLoad: false } }, null, 2) + '\n', 'utf8');

// 5. 浏览器同构预览页
const previewHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover" />
  <link rel="icon" href="data:," />
  <title>真香幸存者 · 微信端同构预览</title>
</head>
<body>
  <script src="./app.js"></script>
</body>
</html>
`;
writeFileSync(join(prevDir, 'index.html'), previewHtml, 'utf8');

function dirSize(dir) {
  let total = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) total += dirSize(p);
    else total += st.size;
  }
  return total;
}
function fmt(bytes) {
  return (bytes / 1024).toFixed(1) + ' KB';
}

const extra = dirSize(district);
const total = dirSize(outDir) - extra;
console.log('武汉分包 ' + fmt(extra));
if (extra > 4 * 1024 * 1024) throw Error('武汉分包超过 4MB，请按场景拆分');
const gameJs = statSync(join(outDir, 'game.js')).size;
console.log(`微信小游戏工程已生成：dist-wx/（主包 ${fmt(total)}，game.js ${fmt(gameJs)}，AppID=${appid}）`);
console.log('  ├─ game.js / game.json / project.config.json');
console.log('  ├─ sprites/ · audio/ · fonts/*.ttf');
console.log('浏览器同构预览：dist-wx-preview/（index.html + app.js + 资源）');
if (total > 4 * 1024 * 1024) {
  console.log('警告：主包超过微信小游戏 4MB 首包限制，请拆分分包或压缩资源');
  process.exitCode = 1;
}
