import { build } from 'esbuild'
import assert from 'node:assert/strict'

const src = await build({entryPoints:['assets/scripts/game.ts'],bundle:true,format:'esm',write:false})
const { Game, restore, HEX_INDEX } = await import('data:text/javascript;base64,'+Buffer.from(src.outputFiles[0].text).toString('base64'))

// 首领剩余耐心高于普通命中，低于本次命中触发的额外爆香，只有内层命中应发奖。
for (const nested of [false,true]) {
  const save = restore(null)
  const game = new Game(save,()=>{},()=>{},()=>{},0,0,0)
  game.spawn(7)
  game.boss.hp = nested ? 80 : 1
  if (nested) {
    game.hexes[HEX_INDEX[35]] = true
    game.bossPopDmg = 1399
  }
  game.hit(game.boss,0,12)
  assert.equal(game.result,'夜市销冠','首领连锁投喂未触发结算，请核对触发条件')
  assert.equal(game.fed,1,'首领被重复计数，请在内层命中结算后停止外层投喂')
  assert.equal(save.totalFed,game.fed)
  assert.equal(save.coins,game.coins,'通关小票与实际入账不一致，请检查同帧重复发奖')
  assert.equal(save.wins,1)
  assert.ok(save.coins>0)
  assert.ok(game.claimDoubleCoins())
  assert.equal(game.claimDoubleCoins(),false)
  assert.equal(save.coins,game.coins)
}

// 攻击阶段或拾取招财铃时通关，本帧待吸取的金币不能再改变小票。
for (const duringPickup of [false, true]) {
  const save = restore(null)
  const game = new Game(save,()=>{},()=>{},()=>{},0,0,0)
  game.spawn(7)
  const boss = game.boss
  game.bossPhase = 2
  Object.assign(boss, {hp: 1, x: game.player.x + 100, y: game.player.y})
  if (duringPickup) {
    const bell = game.loot.add(5, game.player.x, game.player.y)
    Object.assign(bell, {magnetic: false, label: 'cat_bell'})
  }
  game.attack = () => { if (!duringPickup) game.hit(boss,0,12) }
  const coin = game.loot.add(1, game.player.x, game.player.y)
  Object.assign(coin, {power: 15, wait: 1, pullDelay: 0})
  game.tick(1/60,0,0)
  assert.equal(game.result,'夜市销冠')
  assert.equal(save.coins,game.coins,'结算后仍在吸取金币，请停止本帧的拾取')
  assert.equal(coin.life > 0,true)
}
console.log('普通命中、连锁命中、翻倍与同帧拾取结算通过')
