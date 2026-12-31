/**
 * 抖音小游戏工程与浏览器同构预览构建脚本：
 * - esbuild 打包 wx/main.ts -> dist-tt/game.js（抖音小游戏原生 Canvas 2D 入口）
 * - 生成 dist-tt/game.json / project.config.json，复制贴图/音频，字体 woff2 转 ttf 供 tt.loadFont 使用
 * - 同步产出 dist-tt-preview/（index.html + app.js + 资源）
 * 用法：node build-tt.mjs （可用环境变量 TT_APPID 指定抖音小游戏 AppID；未指定时读取 local/tt-appid，缺省用占位测试号）
 */
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const resDir = join(root, 'assets', 'resources');
const outDir = join(root, 'dist-tt');
const prevDir = join(root, 'dist-tt-preview');
const localId = join(root, 'local', 'tt-appid');
const appid = process.env.TT_APPID || (existsSync(localId) && readFileSync(localId, 'utf8').trim()) || 'tt0000000000000000';
if (!/^tt[0-9a-z]+$/i.test(appid)) throw Error('请检查 TT_APPID 或本机 local/tt-appid');

for (const d of [outDir, prevDir]) {
  mkdirSync(d, { recursive: true });
}

const ads = {};
for (const scene of ['revive', 'reroll', 'double_coins']) {
  const id = process.env['TT_AD_' + scene.toUpperCase()]?.trim();
  if (!id) continue;
  ads[scene] = id;
}
if (!ads.revive) console.warn('未配置 TT_AD_REVIVE，抖音端不展示广告续摊');

// 1. 打包
await build({
  entryPoints: [join(root, 'wx', 'main.ts')],
  define: {
    __TT_BUILD__: "true",
    __WX_CLOUD_ENV__: JSON.stringify(''),
    __WX_ADS__: JSON.stringify({}),
    __TT_ADS__: JSON.stringify(ads),
  },
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2017'],
  outfile: join(outDir, 'game.js'),
});
execFileSync('cp', [join(outDir, 'game.js'), join(prevDir, 'app.js')]);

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

// 3. 字体：抖音端转 ttf（tt.loadFont 需要 ttf）；预览端拷贝 woff2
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
  const wxTtf = join(root, 'dist-wx', 'fonts', ttf);
  const need = !existsSync(dstTtf) || statSync(dstTtf).mtimeMs < statSync(src).mtimeMs;
  if (need) {
    let converted = false;
    for (const py of ['python3', '/opt/homebrew/bin/python3']) {
      try {
        execFileSync(
          py,
          [
            '-c',
            'import sys;from fontTools.ttLib import TTFont;f=TTFont(sys.argv[1]);f.flavor=None;f.save(sys.argv[2])',
            src,
            dstTtf,
          ],
          { stdio: 'pipe' }
        );
        converted = true;
        break;
      } catch {}
    }
    if (!converted && existsSync(wxTtf)) {
      cpSync(wxTtf, dstTtf);
      converted = true;
    }
    if (!converted) {
      console.log(`字体转换跳过（缺少 fontTools？）：${woff} -> ${ttf}`);
    }
  }
  cpSync(src, join(prevFontDir, prevWoff));
}

// 4. 抖音小游戏配置
const district = join(outDir, 'wuhan');
for (const dir of [outDir, prevDir]) {
  cpSync(join(resDir, 'wuhan'), join(dir, 'wuhan'), { recursive: true });
}
writeFileSync(join(district, 'game.js'), "'use strict';\n");
const gameJson = {
  subPackages: [{ name: 'wuhan', root: 'wuhan/' }],
  deviceOrientation: 'portrait',
  showStatusBar: false,
  networkTimeout: { request: 10000, connectSocket: 10000, uploadFile: 10000, downloadFile: 10000 },
};
writeFileSync(join(outDir, 'game.json'), JSON.stringify(gameJson, null, 2) + '\n', 'utf8');

const projectConfig = {
  appid,
  projectname: 'night-market-chef-tt',
  compileType: 'game',
  setting: {
    urlCheck: false,
    es6: false,
    postcss: false,
    minified: true,
    newFeature: true,
  },
};
writeFileSync(join(outDir, 'project.config.json'), JSON.stringify(projectConfig, null, 2) + '\n', 'utf8');

// 5. 浏览器同构预览页
const previewHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover" />
  <link rel="icon" href="data:," />
  <title>真香幸存者 · 抖音端同构预览</title>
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
console.log(`抖音小游戏工程已生成：dist-tt/（主包 ${fmt(total)}，game.js ${fmt(gameJs)}，AppID=${appid}）`);
console.log('  ├─ game.js / game.json / project.config.json');
console.log('  ├─ sprites/ · audio/ · fonts/*.ttf');
if (total > 4 * 1024 * 1024) {
  console.log('警告：主包超过抖音小游戏 4MB 首包限制，请拆分分包或压缩资源');
  process.exitCode = 1;
}
