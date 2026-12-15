import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const distDir = join(process.cwd(), 'dist');
const spritesSrc = join(process.cwd(), 'assets', 'resources', 'sprites');
const spritesDist = join(distDir, 'sprites');
const zipPath = join(distDir, 'night-market-chef-web-mobile.zip');

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: ['web.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  outfile: join(distDir, 'app.js'),
});

if (existsSync(spritesSrc)) {
  cpSync(spritesSrc, spritesDist, { recursive: true });
}

const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover" />
  <title>夜市颠勺王</title>
</head>
<body>
  <div id="app"></div>
  <script src="./app.js"></script>
</body>
</html>
`;

writeFileSync(join(distDir, 'index.html'), html, 'utf8');

try {
  const entries = existsSync(spritesDist) ? ['index.html', 'app.js', 'sprites'] : ['index.html', 'app.js'];
  execFileSync('zip', ['-q', '-r', 'night-market-chef-web-mobile.zip', ...entries], { cwd: distDir });
  const sizeKb = (statSync(zipPath).size / 1024).toFixed(1);
  console.log(`构建完成：dist/index.html + dist/app.js + sprites，离线包 dist/night-market-chef-web-mobile.zip (${sizeKb} KB)`);
} catch {
  console.log('构建完成：dist/index.html + dist/app.js + sprites（未检测到 zip 命令，已跳过压缩包生成）');
}
