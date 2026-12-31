// 通过实际入口和暂停按钮验证重试、画质持久化和后台恢复。只读绘制状态。
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const browser = await chromium.launch();
try {
  for (const root of ['dist', 'dist-wx-preview', 'dist-tt-preview']) {
    for (const width of [390, 1280]) {
      const low = width === 1280;
      const page = await browser.newPage({
        viewport: { width, height: low ? 800 : 844 },
        deviceScaleFactor: 2,
        colorScheme: low ? 'light' : 'dark',
      });
      page.setDefaultTimeout(6000);
      const errors = [];
      const counts = {};
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route('http://local/**', (r) => {
        const path = new URL(r.request().url()).pathname;
        const file = path.split('/').pop().replace(/\.webp$/, '.png');
        const n = (counts[file] = (counts[file] ?? 0) + 1);
        if (
          file === 'guest_vip.png' ||
          (file === 'guest_worker.png' && n <= 2) ||
          (['plaza_map.jpg', 'cart.png', 'home_bg.jpg'].includes(file) && n === 1)
        )
          return r.abort();
        return r.fulfill({ path: resolve(root, path === '/' ? 'index.html' : '.' + path) });
      });
      await page.addInitScript((low) => {
        Object.defineProperty(navigator, 'deviceMemory', { value: low ? 2 : 8 });
        Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8 });
        const canvases = [];
        const create = document.createElement.bind(document);
        document.createElement = (tag, ...args) => {
          const el = create(tag, ...args);
          if (tag === 'canvas') canvases.push(new WeakRef(el));
          return el;
        };
        window.large = () =>
          canvases.some((ref) => {
            const c = ref.deref();
            return c && !c.isConnected && c.width * c.height >= 512 * 512;
          });
        window.game = () => window.__wxGame?.game ?? window.__nightMarket?.getGame();
        window.screenWidth = () => document.querySelector('canvas').width;
        window.paused = () =>
          window.__wxGame?.paused ?? !document.querySelector('#pause-overlay').classList.contains('hidden');
        window.saved = () => JSON.parse(localStorage.getItem('night_market_chef_prefs_v1') || '{}');
        window.visibility = (hidden) => {
          Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
          document.dispatchEvent(new Event('visibilitychange'));
        };
        const proto = CanvasRenderingContext2D.prototype;
        // 三端桌面预览模拟缺少可选矩阵接口的宿主，手机预览走完整路径。
        if (low) {
          proto.getTransform = undefined;
          proto.transform = undefined;
        }
        const draw = proto.drawImage;
        const maps = new WeakSet();
        proto.drawImage = function (img, ...args) {
          draw.call(this, img, ...args);
          if (img.src?.endsWith('plaza_map.jpg') || maps.has(img)) {
            if (this.canvas.isConnected) window.mapDrawn = true;
            else maps.add(this.canvas);
          }
          if (this.canvas.isConnected && img.src?.endsWith('/cart.png')) window.cartDrawn = true;
          if (/guest_worker\.(png|webp)$/.test(img.src)) window.worker = true;
        };
      }, low);
      await page.goto('http://local/');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Enter');
      await page.keyboard.down('d');
      await page.waitForFunction(() => game()?.player.x > 0);
      const initial = await page.evaluate(() => {
        visibility(true);
        return [game().time, game().height, screenWidth()];
      });
      await page.waitForFunction(() => !large());
      await page.waitForTimeout(650);
      assert.deepEqual(
        await page.evaluate(() => [game().time, large(), paused()]),
        [initial[0], false, true],
        '隐藏时不能继续游戏或重新分配图集',
      );
      await page.evaluate(() => visibility(false));
      await page.waitForFunction(() => large() && window.mapDrawn && window.cartDrawn && window.worker);
      assert.equal(await page.evaluate(() => game().time), initial[0]);
      assert.equal(counts['guest_worker.png'], 3, '丢失两次的食客必须恢复');
      assert.equal(counts['guest_vip.png'], 3, '持续失败必须停止重试');
      assert.ok(counts['home_bg.jpg'] >= 2, '首页背景没有重试');
      const tap = async () => {
        if (root === 'dist') {
          await page.locator('#btn-quality').click();
        } else {
          // 画质是三列设置中最左侧的按钮。
          await page.waitForFunction(() => __wxGame.ui.hot.some((h) => h.clip && h.x === h.clip.x && h.w < h.clip.w / 3));
          const [x, y] = await page.evaluate(() => {
            const h = __wxGame.ui.hot.find((h) => h.clip && h.x === h.clip.x && h.w < h.clip.w / 3);
            const rect = document.querySelector('canvas').getBoundingClientRect();
            if (h.clip && h.y + h.h > h.clip.y + h.clip.h) throw Error('画质按钮被遮挡');
            return [
              rect.left + ((h.x + h.w / 2) * rect.width) / 750,
              rect.top + ((h.y + h.h / 2) * rect.width) / 750,
            ];
          });
          await page.mouse.click(x, y);
        }
      };
      await tap();
      await page.waitForFunction(() => saved().smooth === true);
      if (!low) await page.waitForFunction(() => screenWidth() === 410);
      assert.equal(await page.evaluate(() => game().height), initial[1]);
      const reduced = await page.evaluate(() => screenWidth());
      assert.equal(reduced, low ? (root === 'dist' ? 472 : 504) : 410);
      await page.keyboard.up('d');
      await page.keyboard.press('Enter');
      await page.waitForFunction((t) => game().time > t + 0.15, initial[0]);
      await page.evaluate(() => {
        game().choices = [0, 1, 2];
        visibility(true);
        visibility(false);
      });
      await page.waitForFunction(() => large());
      assert.deepEqual(
        await page.evaluate(() => [paused(), ...game().choices]),
        [false, 0, 1, 2],
        '选卡不能叠加暂停',
      );
      await page.reload();
      await page.keyboard.press('Enter');
      await page.waitForFunction((w) => game()?.time > 0 && screenWidth() === w, reduced);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => paused());
      await tap();
      await page.waitForFunction(() => saved().smooth === false);
      await page.waitForFunction((w) => screenWidth() === w, low ? reduced : 585);
      await page.evaluate(() => {
        if (window.__wxGame) __wxGame.goHome();
        else document.getElementById('btn-home-pause').click();
      });
      await page.waitForFunction(() => !game() && !large());
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => game()?.time > 0 && large());
      assert.deepEqual(errors, []);
      console.log(root, width, '重试、后台释放与恢复、选卡、手动流畅与重开、自动判定通过');
      await page.close();
    }
  }

  // 武汉地图慢于用户操作。打开选菜页后旧开摊请求应作废，已下载的地图仍可用于下一次开摊。
  for (const root of ['dist', 'dist-wx-preview', 'dist-tt-preview']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    let downloads = 0;
    await page.route('http://local/**', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/wuhan/market.jpg') {
        downloads++;
        await gate;
      }
      await route.fulfill({ path: resolve(root, path === '/' ? 'index.html' : '.' + path) });
    });
    await page.addInitScript(() => {
      localStorage.setItem('night_market_chef_save_v1', JSON.stringify({ wins: 1, cityId: 'wuhan' }));
      window.game = () => window.__wxGame?.game ?? window.__nightMarket?.getGame();
      const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        ...src, set(url) {
          if (url.endsWith('/wuhan/market.jpg')) this.addEventListener('load', () => { window.mapReady = true; });
          src.set.call(this, url);
        },
      });
    });
    await page.goto('http://local/', { waitUntil: 'domcontentloaded' });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    if (root === 'dist') await page.click('#btn-starter-pick');
    else await page.evaluate(() => __wxGame.openModal('starter'));
    release();
    await page.waitForFunction(() => window.mapReady);
    assert.ok(await page.evaluate(() => !game() && (window.__wxGame
      ? __wxGame.modal === 'starter'
      : !document.querySelector('#starter-overlay').classList.contains('hidden'))),
      root + ' 地图加载完成不能打断选菜');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => game()?.marketMap && game().clock > 0);
    assert.equal(downloads, 1, '取消开摊不能重复下载武汉地图');
    await page.close();
    console.log(root, '慢加载选菜与重新开摊通过');
  }

  // 直接运行打包的小游戏入口，模拟宿主回调。画布仍使用浏览器实现。
  for (const host of ['wx', 'tt']) {
    const page = await browser.newPage();
    const errors = [];
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('http://local/**', (r) => {
      const p = new URL(r.request().url()).pathname;
      return p === '/'
        ? r.fulfill({ contentType: 'text/html', body: '<body></body>' })
        : r.fulfill({ path: resolve('dist-' + host, '.' + p) });
    });
    await page.goto('http://local/');
    await page.evaluate((name) => {
      const info = () => ({
        windowWidth: 390,
        windowHeight: 844,
        pixelRatio: 2,
        memorySize: 4096,
        benchmarkLevel: 30,
      });
      const proto = CanvasRenderingContext2D.prototype;
      if (name === 'wx') proto.getTransform = undefined;
      else
        proto.getTransform = () => {
          throw Error('模拟宿主未实现矩阵读取');
        };
      const shows = [];
      const fonts = {};
      const screens = [];
      const noop = () => {};
      const sidebar = { launch_from: 'homepage', location: 'sidebar_card' };
      const key = 'night_market_chef_save_v1';
      localStorage.setItem(key, JSON.stringify({ market: { seen: Date.now() - 3600000 } }));
      window.readStall = () => JSON.parse(localStorage.getItem(key));
      window.sidebarEnter = () => shows.forEach((f) => f(sidebar));
      window[name] = {
        getLaunchOptionsSync: () => sidebar,
        createCanvas() {
          const c = document.createElement('canvas');
          screens.push(c);
          return c;
        },
        getDeviceInfo: info,
        getWindowInfo: info,
        getSystemInfoSync: info,
        createImage: () => new Image(),
        getStorageSync: () => '',
        setStorageSync: noop,
        loadFont(path) {
          fonts[path] = (fonts[path] || 0) + 1;
          return fonts[path] === 1 ? '' : 'sans-serif';
        },
        onTouchStart: noop,
        onTouchMove: noop,
        onTouchEnd: noop,
        onTouchCancel: noop,
        onShow(fn) {
          shows.push(fn);
        },
        onHide(fn) {
          window.hide = fn;
        },
        onMemoryWarning(fn) {
          window.pressure = fn;
        },
        onKeyDown(fn) {
          window.down = fn;
        },
        onKeyUp(fn) {
          window.up = fn;
        },
      };
      window.show = () => shows.forEach((f) => f({}));
      window.press = (key) => {
        down({ key });
        up({ key });
      };
      window.widthOfGame = () => screens[0].width;
      window.atlas = (edge) => screens.slice(1).some((c) => c.width === edge && c.height === edge);
      window.fonts = fonts;
      localStorage.setItem('night_market_chef_prefs_v1', JSON.stringify({ muted: true }));
    }, host);
    await page.addScriptTag({ url: 'http://local/game.js' });
    await page.waitForFunction(() => window.pressure && atlas(1024));
    const rewards = await page.evaluate(() => {
      const state = () => [readStall().coins, readStall().market.tickets];
      const start = state();
      sidebarEnter();
      return [start, state()];
    });
    const expected = host === 'tt' ? [40, 1] : [0, 0];
    assert.deepEqual(rewards, [expected, expected], '离线一小时从抖音侧边栏回访应加赏一次，重复回调不能重复入账');
    await page.evaluate(() => {
      press('escape');
      press('enter');
      pressure({ level: 10 });
    });
    await page.waitForFunction(() => widthOfGame() === 410 && atlas(512) && !atlas(1024));
    await page.evaluate(() => {
      hide();
      pressure({ level: 10 });
      hide();
    });
    await page.waitForTimeout(350);
    assert.deepEqual(await page.evaluate(() => [atlas(512), atlas(1024), Object.values(fonts)]), [
      false,
      false,
      [2, 2, 2],
    ]);
    await page.evaluate(() => {
      show();
      show();
    });
    await page.waitForFunction(() => widthOfGame() === 410 && atlas(512));
    assert.deepEqual(errors, []);
    await page.close();
    console.log(host, '模拟宿主内存告警、字体重试、重复隐藏与返回通过');
  }
} finally {
  await browser.close();
}
