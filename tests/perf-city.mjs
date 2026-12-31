// 使用与开摊相同的换图路径。等街景、菜品和三位地方食客到齐，再开始采样。
export async function prepareCity(page) {
  const wuhan = process.argv.includes('--wuhan');
  await page.evaluate(async wuhan => {
    window.battleSave = () => restore(wuhan ? '{"wins":1,"cityId":"wuhan"}' : null);
    if (!wuhan) return;
    const map = new Image();
    map.src = './wuhan/market.jpg';
    await map.decode();
    G.setPlaza(map);
    selectKitchen(battleSave());
  }, wuhan);
  if (wuhan) {
    await page.waitForFunction(() => G.plazaBaked && G.combat &&
      G.dishSprites.slice(0, 6).every(p => p.naturalWidth && p.src.includes('/wh_')) &&
      [0, 1, 7].every(i => G.guestPacks[i].flash && G.guestPacks[i].base.src.includes('/wh_')));
    console.log('武汉江汉路地图、食客与六道地方菜已加载');
  }
}
