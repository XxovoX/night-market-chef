// 每组同种子对跑。stack 固定分配拾取卡，natural 只拿实际发到的卡。首领战不再计入发育期。
import { build } from 'esbuild';
import assert from 'node:assert/strict';
const built = await build({
  entryPoints: ['assets/scripts/game.ts'],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2020',
});
const { Game, restore, MAX_MOD_LEVEL } = await import(
  'data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64')
);
const [profile = 'stack', runs = '16', diff = '0'] = process.argv.slice(2);
assert.ok(['stack', 'natural'].includes(profile) && Number.isInteger(+runs) && +runs > 0 && ['0', '1', '2'].includes(diff));
const stages = [60, 180, 300];
function play(i, seek) {
  const weapon = i % 8,
    chef = Math.floor(i / 8) % 2 ? 4 : 0;
  let state = 298721 + i * 17333;
  Math.random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const save = restore(null);
  save.chefs.fill(true);
  save.unlocked.fill(true);
  save.book.fill(true);
  save.mods.fill(MAX_MOD_LEVEL);
  const samples = [];
  let drops = 0,
    pickups = 0,
    swept = 0,
    peakSweep = 0;
  const game = new Game(
    save,
    (event) => {
      if (event === 'pickup_xp') samples.push(game.clock);
    },
    undefined,
    undefined,
    weapon,
    +diff,
    chef,
  );
  const add = game.loot.add.bind(game.loot);
  game.loot.add = (kind, ...args) => {
    if (kind === 3) drops++;
    return add(kind, ...args);
  };
  const collect = game.collectMagnet.bind(game);
  game.collectMagnet = () => {
    const count = game.loot.items.filter((q) => q.kind === 0 && !q.wait && q.life > 0 && q.magnetic).length;
    pickups++;
    swept += count;
    peakSweep = Math.max(peakSweep, count);
    collect();
  };
  const phases = [];
  const reached = {};
  let first,
    stacked,
    dx = 0,
    dy = 0;
  for (const end of stages) {
    const start = game.clock;
    let loose = 0,
      checks = 0,
      frames = 0,
      radii = 0;
    samples.length = 0;
    drops = pickups = swept = peakSweep = 0;
    let autoFrames = 0,
      catFrames = 0;
    const from = game.level;
    while (!game.result && game.clock < end - 1e-6) {
      if (game.nightEvent) game.choose(game.choices[0]);
      if (game.choices.length) {
        reached[game.level] ??= game.clock;
        const candy = game.passives[7];
        let id;
        if (profile === 'stack' && game.hexRound && game.level === 2) id = 27;
        if (profile === 'stack' && !game.hexRound && !game.chest && candy < 3 && game.level >= 4 + candy * 2) id = 15;
        if (id !== undefined) game.choices = [id];
        const choices = game.choices;
        id ??=
          choices.find((x) => x >= 16 && x <= 23) ??
          choices.find((x) => x >= 41 && x < 57) ??
          choices.find((x) => x === weapon) ??
          choices.find((x) => x < 8) ??
          choices[0];
        game.choose(id);
        if (!stacked && game.hasHex(27) && game.passives[7] === 3) stacked = game.clock;
        continue;
      }
      const p = game.player;
      if (frames % 6 === 0) {
        const a = game.clock * 1.08 + i * 2.4;
        dx = 246 * Math.cos(a) - p.x;
        dy = 246 * Math.sin(a) + 85 - p.y;
        if (seek) {
          let best = Infinity;
          const harvest = game.loot.items.filter((q) => q.kind === 0 && !q.wait && q.life > 0).length >= 6;
          for (const q of game.loot.items) {
            if ((q.kind !== 0 && !(harvest && q.kind === 3)) || q.wait || q.life <= 0 || Math.abs(q.x - p.x) > 370) continue;
            const dist = Math.hypot(q.x - p.x, q.y - p.y);
            const score = q.kind === 3 ? dist / 1000 : dist / Math.sqrt(q.power);
            if (dist < 460 && score < best) {
              best = score;
              dx = q.x - p.x;
              dy = q.y - p.y;
            }
          }
        }
        const len = Math.max(1, Math.hypot(dx, dy));
        dx /= len;
        dy /= len;
        if (
          game.dashCd <= 0 &&
          game.guests.items.some((e) => e.life > 0 && e.leave <= 0 && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 125 ** 2)
        )
          game.dash(dx, dy);
      }
      game.tick(1 / 30, dx, dy);
      if (game.cat > 0) catFrames++;
      if (game.magnet > 0 || game.cat > 0) autoFrames++;
      frames++;
      if (!first && game.level >= 2) first = game.clock;
      if (frames % 15 === 0) {
        checks++;
        radii += game.xpPickupRadius;
        loose += game.loot.items.filter((q) => q.life > 0 && q.kind === 0 && !q.wait).length;
      }
    }
    // 以局内时钟统计连吸，过滤同帧及过密触发。只反映拾取事件，不代表扬声器播放次数。
    let last = -Infinity,
      chain = 0,
      peak = 0,
      beats = 0,
      linked = 0;
    for (const t of samples) {
      if (t - last < 0.034) continue;
      chain = t - last < 0.46 ? chain + 1 : 1;
      if (chain > 1) linked++;
      peak = Math.max(peak, chain);
      last = t;
      beats++;
    }
    if (game.clock >= end - 1e-6)
      phases.push({
        end,
        radius: radii / checks,
        lv: game.level,
        levels: game.level - from,
        loose: loose / checks,
        magnet: autoFrames / frames,
        cat: catFrames / frames,
        drops,
        pickups,
        swept,
        peakSweep,
        beats,
        linked,
        peak,
        count: samples.length,
        seconds: game.clock - start,
      });
  }
  return { profile, difficulty: +diff, i, seek, chef, weapon, first, stacked, reached, phases };
}
for (let i = 0; i < +runs; i++) for (const seek of [false, true]) console.log(JSON.stringify(play(i, seek)));
