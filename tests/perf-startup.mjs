import { chromium } from 'playwright';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

// 构建三端后在本地运行。全新上下文，计入更新弹窗、启动输入和首帧资源解码。
const browser = await chromium.launch();
try {
  const results = [];
  for (const root of ['dist', 'dist-wx-preview', 'dist-tt-preview']) {
    const samples = [];
    for (let i = 0; i < 5; i++) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      await page.route('http://local/**', (route) => {
        const path = new URL(route.request().url()).pathname;
        return route.fulfill({ path: resolve(root, path === '/' ? 'index.html' : '.' + path) });
      });
      await page.addInitScript(() => {
        const proto = CanvasRenderingContext2D.prototype;
        const draw = proto.drawImage;
        const maps = new WeakSet();
        proto.drawImage = function (img, ...args) {
          draw.call(this, img, ...args);
          if (img.src?.endsWith('/plaza_map.jpg') || maps.has(img)) {
            if (this.canvas.isConnected) window.mapDrawn = true;
            else maps.add(this.canvas);
          }
          if (this.canvas.isConnected && img.src?.endsWith('/cart.png')) window.cartDrawn = true;
        };
      });
      await page.goto('http://local/', { waitUntil: 'domcontentloaded' });
      await page.keyboard.press('Escape');
      await page.keyboard.press('Enter');
      await page.keyboard.down('d');
      await page.waitForFunction(
        () => {
          const game = window.__wxGame?.game ?? window.__nightMarket?.getGame();
          return game?.time > 0 && game.player.x > 0 && window.mapDrawn && window.cartDrawn;
        },
        null,
        { timeout: 4000 },
      );
      samples.push(Math.round(await page.evaluate(() => performance.now())));
      assert.deepEqual(errors, []);
      await page.close();
    }
    samples.sort((a, b) => a - b);
    console.log(root, '启动到可移动且地图和摊车已绘制，毫秒', samples);
    results.push({ root, samples });
  }
  for (const { root, samples } of results) {
    assert.ok(samples[2] < 500 && samples[4] < 1000, root + ' 启动超时，请检查首屏贴图和同步初始化');
  }
} finally {
  await browser.close();
}
