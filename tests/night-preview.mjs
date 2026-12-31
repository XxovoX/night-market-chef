// 用各端真实按钮走完突发、胜利、续局、再次击败首领和主动收摊。只快进战斗时间。
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

mkdirSync('local/night', { recursive: true });
const browser = await chromium.launch();
try {
  for (const root of ['dist', 'dist-wx-preview', 'dist-tt-preview']) for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 800 }, colorScheme: width === 390 ? 'dark' : 'light' });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('http://local/**', r => {
      const path = new URL(r.request().url()).pathname;
      return r.fulfill({ path: resolve(root, path === '/' ? 'index.html' : '.' + path) });
    });
    const shot = name => page.screenshot({ path: 'local/night/' + root + '-' + width + '-' + name + '.png' });
    const tap = async (selector, key) => {
      if (root === 'dist') return page.locator(selector).click();
      const [x, y] = await page.evaluate(key => {
        const hot = __wxGame.ui.hot;
        const rect = document.querySelector('canvas').getBoundingClientRect();
        const h = key === 'play' ? hot.find(h => h.h === 80 && h.x > 375) :
          key === 'stop' ? hot.filter(h => h.h === 84).at(-1) :
          hot.filter(h => h.h >= 480 && h.w < 300)[key];
        if (!h) throw Error(JSON.stringify(hot.map(({x,y,w,h}) => [x,y,w,h])));
        return [rect.left + (h.x + h.w / 2) * rect.width / 750, rect.top + (h.y + h.h / 2) * rect.width / 750];
      }, key);
      await page.mouse.click(x, y);
    };
    try {
      await page.goto('http://local/');
      await page.evaluate(() => { window.game = () => window.__wxGame?.game ?? window.__nightMarket?.getGame(); });
      await page.keyboard.press('Escape');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => game()?.clock > 0);
      await page.evaluate(() => {
        const g = game();
        g.firstRun = false;
        g.choices = [4, 3, 1];
      });
      await page.waitForTimeout(460);
      await shot('build');
      await tap('#choice-list button:nth-child(1)', 0);
      await page.waitForFunction(() => game().bond);
      await page.waitForTimeout(400);
      await shot('bond');
      for (const t of [75, 120, 255]) {
        await page.evaluate(t => {
          const g = game();
          g.guests.items.length = g.loot.items.length = 0;
          g.time = g.clock = t - 0.08;
          g.challenge = undefined;
          g.spawnIn = 999;
        }, t);
        await page.waitForFunction(() => game()?.nightEvent);
        await page.waitForTimeout(500);
        await shot('event' + t);
        const index = t === 255 ? 0 : 1;
        await tap('#choice-list button:nth-child(' + (index + 1) + ')', index);
        await page.waitForFunction(() => !game().nightEvent);
      }
      await page.evaluate(() => {
        const g = game();
        g.weapons = [6, 6, 6, 0, 0, 0, 0, 0];
        g.time = g.clock = 299.95;
        g.hp = g.max = 200;
      });
      await page.waitForFunction(() => game().boss);
      await page.evaluate(() => {
        const g = game();
        g.bossPhase = 2;
        g.boss.age = 3;
        g.boss.hp = g.boss.maxHp / 5;
        g.boss.x = g.player.x + 185;
        g.boss.y = g.player.y + 145;
        g.bossBulletCd = 0.64;
      });
      await page.waitForFunction(() => game().volleyAim !== undefined);
      await shot('rage');
      await page.evaluate(() => {
        const g = game();
        g.boss.hp = 1;
        g.hit(g.boss, 0, 100);
      });
      await page.waitForFunction(() => window.__wxGame ? __wxGame.modal === 'receipt' : document.querySelector('#btn-endless')?.offsetHeight);
      await page.waitForTimeout(350);
      await shot('win');
      const records = () => page.evaluate(() => ['save', 'rank'].map(k => localStorage.getItem('night_market_chef_' + k + '_v1')));
      const before = await records();
      await tap('#btn-endless', 'play');
      await page.waitForFunction(() => game()?.endlessRound === 1 && game().clock > 0.2);
      await shot('endless');
      await page.evaluate(() => { game().endlessLeft = 0.05; });
      await page.waitForFunction(() => game().boss);
      await page.evaluate(() => {
        const g = game();
        g.boss.hp = 1;
        g.hit(g.boss, 0, 100);
      });
      await page.waitForFunction(() => game().endlessRound === 2);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(420);
      await tap('#btn-settle-pause', 'stop');
      await page.waitForFunction(() => game().result === '提前打烊');
      await page.waitForTimeout(460);
      await shot('end');
      assert.deepEqual(await records(), before);
      assert.deepEqual(errors, []);
      console.log(root, width, '通宵第2轮收摊，存档与原榜未变');
    } catch (e) {
      console.error(errors, await page.evaluate(() => [game()?.clock,game()?.choices,game()?.result,window.__wxGame?.modal]));
      await shot('failed');
      throw e;
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
