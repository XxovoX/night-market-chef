// 走实际换图路径，确认地图、菜品和地方食客就绪后再采样。
export async function prepareCity(page) {
  const cityId = process.argv.includes('--chengdu') ? 'chengdu' : process.argv.includes('--wuhan') ? 'wuhan' : 'hangzhou';
  await page.evaluate(async cityId => {
    window.battleSave = () => restore(cityId === 'hangzhou' ? null :
      JSON.stringify({ wins: 1, wuhanClears: [cityId === 'chengdu'], cityId }));
    if (battleSave().cityId !== cityId) throw Error('压测存档未解锁指定城市');
    if (cityId === 'hangzhou') return;
    const map = new Image();
    map.src = cityId === 'wuhan' ? './wuhan/market.jpg' : './sprites/cd_stage.png';
    await map.decode();
    G.setPlaza(map);
    selectKitchen(battleSave());
  }, cityId);
  if (cityId === 'hangzhou') return;
  await page.waitForFunction(cityId => {
    const cd = cityId === 'chengdu', prefix = cd ? '/cd_' : '/wh_';
    return G.plazaBaked && G.combat && (!cd || G.jade?.naturalWidth) &&
      G.dishSprites.slice(0, cd ? 4 : 6).every(p => p.naturalWidth && p.src.includes(prefix)) &&
      (cd ? [7] : [0, 1, 7]).every(i => G.guestPacks[i].flash && G.guestPacks[i].base.src.includes(prefix));
  }, cityId);
  console.log(cityId === 'chengdu' ? '成都锦里戏台、两张脸谱和四道地方菜已加载' : '武汉江汉路地图、食客与六道地方菜已加载');
}
