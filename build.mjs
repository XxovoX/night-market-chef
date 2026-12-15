import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const distDir = join(process.cwd(), 'dist');
const zipPath = join(process.cwd(), 'dist', 'night-market-chef-web-mobile.zip');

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
  execFileSync('zip', ['-q', '-r', 'night-market-chef-web-mobile.zip', 'index.html', 'app.js'], { cwd: distDir });
  const sizeKb = (statSync(zipPath).size / 1024).toFixed(1);
  console.log(`构建完成：dist/index.html + dist/app.js，离线包 dist/night-market-chef-web-mobile.zip (${sizeKb} KB)`);
} catch {
  console.log('构建完成：dist/index.html + dist/app.js（未检测到 zip 命令，已跳过压缩包生成）');
}
