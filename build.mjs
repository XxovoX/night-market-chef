import { build } from 'esbuild';
import sharp from 'sharp';
import { chengduArt } from './chengdu-art.mjs';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const distDir = join(process.cwd(), 'dist');
const spritesSrc = join(process.cwd(), 'assets', 'resources', 'sprites');
const spritesDist = join(distDir, 'sprites');
const audioSrc = join(process.cwd(), 'assets', 'resources', 'audio');
const fontsSrc = join(process.cwd(), 'assets', 'resources', 'fonts');
const fontsDist = join(distDir, 'fonts');
const zipPath = join(distDir, 'night-market-chef-web-mobile.zip');

mkdirSync(distDir, { recursive: true });

const samples = Object.fromEntries(readdirSync(audioSrc)
  .filter(name => name.endsWith('.m4a'))
  .map(name => ['./audio/' + name, readFileSync(join(audioSrc, name), 'base64')]));

const bundle = await build({
  write: false,
  define: { __PACKED_AUDIO__: JSON.stringify(samples) },
  entryPoints: ['web.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  // 小工具容器最低基线为 Android 8.1 / Chrome(WebView) 61，对应 ES2017。
  target: ['es2017', 'chrome61'],
  outfile: join(distDir, 'app.js'),
});

// 仅打包网页实际使用的贴图。原画无损转换，新增动作帧按手机显示尺寸单独导出。
let script = bundle.outputFiles[0].text;
const pngs = new Set(script.match(/\.\/sprites\/(?:icons\/[\w-]+|ui\/[\w-]+|combat|impact|cart_\d|guest_\w+|prop_barrel|wh_\w+|poses_\w+|cd_\w+)\.png/g));
rmSync(spritesDist, { recursive: true, force: true });
cpSync(spritesSrc, spritesDist, { recursive: true });
// 街道路砖已由城市大地图替代。
if (!script.includes('street_tile.jpg')) rmSync(join(spritesDist, 'street_tile.jpg'), {force: true});
const poses = { './sprites/poses_guests.png': 52, './sprites/poses_special.png': 72, './sprites/poses_chefs.png': 84 };
for (const src of pngs) {
  const original = join(distDir, src);
  const webp = src.replace(/\.png$/, '.webp');
  if (chengduArt[src]) {
    const svg = src.replace(/\.png$/, '.svg');
    writeFileSync(join(distDir, svg), chengduArt[src]);
    script = script.replaceAll(src, svg);
    rmSync(original);
    continue;
  }
  const cell = poses[src];
  if (cell) {
    const {width, height} = await sharp(original).metadata();
    if (width !== height * 2 || width % 6) throw Error(src + ' 应为六列三行动作图');
    await sharp(original).resize(cell * 6, cell * 3).webp({quality: 72, alphaQuality: 50, effort: 6}).toFile(join(distDir, webp));
    script = script.replaceAll(src, webp);
    rmSync(original);
    continue;
  }
  const encoded = await sharp(original).webp({ lossless: true, effort: 5 }).toBuffer();
  if (encoded.length >= statSync(original).size) continue;
  // 透明像素的隐藏 RGB 允许被编码器清空，其余颜色和透明度必须逐像素一致。
  const decode = input => sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const before = await decode(original);
  const after = await decode(encoded);
  if (before.info.width !== after.info.width || before.info.height !== after.info.height)
    throw Error(src + ' 转换后尺寸变化，请保留原图');
  const a = before.data, b = after.data;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] !== b[i + 3] || (a[i + 3] && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2])))
      throw Error(src + ' 转换后颜色变化，请保留原图');
  }
  writeFileSync(join(distDir, webp), encoded);
  script = script.replaceAll(src, webp);
  rmSync(original);
}
writeFileSync(join(distDir, 'app.js'), script);
if (existsSync(fontsSrc)) {
  mkdirSync(fontsDist, { recursive: true });
  cpSync(fontsSrc, fontsDist, { recursive: true });
}

cpSync(join(process.cwd(), 'assets', 'resources', 'wuhan'), join(distDir, 'wuhan'), { recursive: true });
const buildVer = Date.now().toString(36);
const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover" />
  <link rel="icon" href="data:," />
  <link rel="preload" as="image" href="./sprites/home_bg.jpg" />
  <link rel="preload" as="image" href="./sprites/plaza_map.jpg" />
  <link rel="preload" as="image" href="./sprites/cart.png" />
  <title>真香幸存者</title>
</head>
<body>
  <div id="app"></div>
  <script src="./app.js?v=${buildVer}"></script>
</body>
</html>
`;

writeFileSync(join(distDir, 'index.html'), html, 'utf8');

try {
  const entries = ['index.html', 'app.js', 'wuhan'];
  if (existsSync(spritesDist)) entries.push('sprites');
  if (existsSync(fontsDist)) entries.push('fonts');
  rmSync(zipPath, { force: true });
  execFileSync('zip', ['-9', '-q', '-r', 'night-market-chef-web-mobile.zip', ...entries], { cwd: distDir });
  if (statSync(zipPath).size > 3.5 * 1024 * 1024) {
    console.error('离线包超过 3.5 MB，请检查新增资源');
    process.exitCode = 1;
  }
  const sizeKb = (statSync(zipPath).size / 1024).toFixed(1);
  console.log(`构建完成：dist/index.html + dist/app.js（含离线音频）+ sprites + fonts，离线包 dist/night-market-chef-web-mobile.zip (${sizeKb} KB)`);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  console.log('构建完成：dist/index.html + dist/app.js（含离线音频）+ sprites + fonts（未检测到 zip 命令，已跳过压缩包生成）');
}
