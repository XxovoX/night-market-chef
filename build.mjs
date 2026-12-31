import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const distDir = join(process.cwd(), 'dist');
const spritesSrc = join(process.cwd(), 'assets', 'resources', 'sprites');
const spritesDist = join(distDir, 'sprites');
const audioSrc = join(process.cwd(), 'assets', 'resources', 'audio');
const audioDist = join(distDir, 'audio');
const fontsSrc = join(process.cwd(), 'assets', 'resources', 'fonts');
const fontsDist = join(distDir, 'fonts');
const zipPath = join(distDir, 'night-market-chef-web-mobile.zip');

mkdirSync(distDir, { recursive: true });
mkdirSync(spritesDist, { recursive: true });

const audioFiles = readdirSync(audioSrc);
const samples = Object.fromEntries(audioFiles
  .filter(name => name.startsWith('sfx_') && name.endsWith('.m4a'))
  .map(name => ['./audio/' + name, readFileSync(join(audioSrc, name), 'base64')]));

await build({
  define: { __PACKED_SFX__: JSON.stringify(samples) },
  entryPoints: ['web.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  // 小工具容器最低基线为 Android 8.1 / Chrome(WebView) 61，对应 ES2017。
  target: ['es2017', 'chrome61'],
  outfile: join(distDir, 'app.js'),
});

if (existsSync(spritesSrc)) {
  cpSync(spritesSrc, spritesDist, { recursive: true });
}
if (existsSync(audioSrc)) {
  mkdirSync(audioDist, { recursive: true });
  for (const name of audioFiles) {
    if (!samples['./audio/' + name]) cpSync(join(audioSrc, name), join(audioDist, name));
  }
}
if (existsSync(fontsSrc)) {
  mkdirSync(fontsDist, { recursive: true });
  cpSync(fontsSrc, fontsDist, { recursive: true });
}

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
  const entries = ['index.html', 'app.js'];
  if (existsSync(spritesDist)) entries.push('sprites');
  for (const name of audioFiles) if (!samples['./audio/' + name]) entries.push('audio/' + name);
  if (existsSync(fontsDist)) entries.push('fonts');
  rmSync(zipPath, { force: true });
  execFileSync('zip', ['-q', '-r', 'night-market-chef-web-mobile.zip', ...entries], { cwd: distDir });
  const sizeKb = (statSync(zipPath).size / 1024).toFixed(1);
  console.log(`构建完成：dist/index.html + dist/app.js + sprites + audio + fonts，离线包 dist/night-market-chef-web-mobile.zip (${sizeKb} KB)`);
} catch {
  console.log('构建完成：dist/index.html + dist/app.js + sprites + audio + fonts（未检测到 zip 命令，已跳过压缩包生成）');
}
