import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

export async function checkWuhanMap({ Game, restore }) {
  const run = () => new Game({ ...restore(null), cityId: 'wuhan', clears: [true, false, false] });
  assert.equal(new Game(restore(null)).marketMap, undefined);
  const g = run();
  const map = g.marketMap;
  assert.ok(map, '武汉开局应装入江滩夜市');
  const step = (clock, axis) => {
    const game = run();
    game.clock = clock;
    game.tick(1 / 60, axis);
    return game.player.x;
  };
  const base = step(1, 1);
  assert.equal(step(18, 0), 0);
  assert.equal(step(18, -1), -base);
  assert.ok(step(18, 1) > base && step(42, -1) < -base);
  assert.equal(step(24, 1), base);

  const enter = (x, y) => {
    Object.assign(g.player, { x, y });
    g.tick(1 / 60);
  };
  enter(-620, -215);
  assert.equal(g.player.x, 620);
  assert.ok(g.dashInvuln > 0);
  enter(0, 0);
  enter(620, -215);
  assert.equal(g.player.x, 620, '码头冷却时不可立即折返');
  g.clock += 13;
  g.tick(1 / 60);
  assert.equal(g.player.x, 620, '原地等待不应自动上船');
  enter(0, 0);
  enter(620, -215);
  assert.equal(g.player.x, -620);

  enter(255, 285);
  assert.ok(map.readyAt.every(t => t === 0), '满耐心不消耗面摊');
  g.hp -= 20;
  enter(-255, 285);
  assert.equal(g.hp, g.max - 15);
  enter(0, 0);
  enter(-255, 285);
  assert.equal(g.hp, g.max - 15);
  g.clock += 46;
  g.tick(1 / 60);
  assert.equal(g.hp, g.max - 15, '不离开摊位不能反复获得补给');
  enter(255, 285);
  assert.equal(g.hp, g.max - 10, '各摊位独立计时');
  g.hp = g.max - 1;
  enter(820, 55);
  assert.equal(g.hp, g.max);
  assert.ok(run().marketMap.readyAt.every(t => t === 0));

  for (const [name, width, height] of [['home', 941, 1672], ['market', 1536, 1024]]) {
    const jpg = readFileSync('assets/resources/wuhan/' + name + '.jpg');
    // 尺寸不变仍可能被二次有损转码。按本次验收图的亮度、色度量化步长总和设上限。
    let offset = 0;
    for (const [id, limit] of [592, 891].entries()) {
      const marker = jpg.indexOf(Buffer.from([0xff, 0xdb, 0, 67, id]), offset);
      assert.ok(marker >= 0 && marker < jpg.indexOf(Buffer.from([0xff, 0xda])),
        '武汉' + name + '编码格式变更，请复核底图、取景及量化表');
      offset = marker + 5;
      const steps = jpg.subarray(offset, offset + 64).reduce((sum, step) => sum + step, 0);
      assert.ok(steps <= limit, '武汉' + name + '压缩精度低于验收图。请恢复原版图片，按分包单独核算首包');
    }
    const frame = jpg.indexOf(Buffer.from([0xff, 0xc0]));
    assert.ok(frame > 0 && jpg.readUInt16BE(frame + 5) >= height && jpg.readUInt16BE(frame + 7) >= width,
      '武汉' + name + '需保留原图分辨率，请用分包控制首包体积');
  }
  const bundle = await build({ entryPoints: ['web/city-art.ts'], bundle: true, write: false, format: 'esm' });
  const { cityArt } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
  const packages = [];
  const messages = [];
  const art = cityArt(() => ({ set src(url) { this.url = url; this.onload(); } }),
    { loadSubpackage(options) { packages.push(options); } }, message => messages.push(message));
  const settle = () => new Promise(resolve => setImmediate(resolve));
  let starts = 0;
  const start = () => starts++;
  art.select('hangzhou');
  assert.equal(packages.length, 0);
  art.select('wuhan');
  art.waitForMap(start);
  art.select('hangzhou');
  packages[0].success();
  await settle();
  assert.equal(starts, 0);
  assert.equal(art.home, undefined, '返回杭州后旧回调不得覆盖当前首页');
  art.select('wuhan');
  art.waitForMap(start);
  packages[1].fail();
  await settle();
  assert.match(messages.at(-1), /重试/);
  assert.equal(starts, 0);
  art.waitForMap(start);
  art.waitForMap(start);
  assert.equal(packages.length, 3);
  packages[2].success();
  await settle();
  assert.equal(starts, 1);
  assert.equal(art.market.url, './wuhan/market.jpg');
  assert.equal(art.home.url, './wuhan/home.jpg');
  art.select('hangzhou');
  assert.equal(art.market, undefined);

  // 分包卡住、切城再返回、图片晚到均不可挟持后一次开摊。
  const timers = [];
  const original = globalThis.setTimeout;
  const cancel = globalThis.clearTimeout;
  try {
    globalThis.setTimeout = callback => { timers.push(callback); return 1; };
    globalThis.clearTimeout = () => {};
    art.select('wuhan');
    art.waitForMap(start);
    timers[0]();
    assert.match(messages.at(-1), /重试/);
    art.waitForMap(start);
    assert.equal(packages.length, 5, '分包无回调后必须允许重新下载');
    packages[3].success();
    await settle();
    assert.equal(art.market, undefined);
    art.select('hangzhou');
    art.select('wuhan');
    art.waitForMap(start);
    packages[4].fail();
    await settle();
    assert.equal(starts, 1);
    art.cancelStart();
    packages[5].success();
    await settle();
    assert.equal(starts, 1, '进入选菜页后不能被旧请求带入战斗');
    assert.equal(art.waitForMap(start), false, '取消开摊应保留已加载的地图');

    const images = [];
    const slow = cityArt(() => { const image = {}; images.push(image); return image; });
    slow.select('wuhan');
    slow.waitForMap(start);
    await settle();
    timers.at(-1)();
    slow.waitForMap(start);
    await settle();
    for (const image of images.slice(0, 2)) image.onload();
    await settle();
    assert.equal(slow.market, undefined);
    for (const image of images.slice(2)) image.onload();
    await settle();
    assert.equal(starts, 2);
    assert.equal(slow.market, images[3]);
  } finally {
    globalThis.setTimeout = original;
    globalThis.clearTimeout = cancel;
  }
  art.select('hangzhou');
  art.select('wuhan');
  art.waitForMap(start);
  art.select('chengdu');
  art.waitForMap(start);
  await settle();
  packages.at(-1).success();
  await settle();
  assert.equal(art.market.url, './sprites/cd_stage.png');
  assert.equal(art.home.url, './sprites/cd_home.png');
  assert.equal(starts, 3, '武汉迟到的回调不得覆盖成都或重复开摊');
}
