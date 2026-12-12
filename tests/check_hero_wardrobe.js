// Exercise the renderer with the current account wardrobe API. No purchases or saves.
(() => {
  const read = () => window.WebGLBigWorld ? WebGLBigWorld.getHeroState().skinId : WebGLInkStage.getHeroSkin();
  const wardrobe = window.HeroWardrobe;
  const ids = wardrobe.skins.map(skin => skin.id);
  const previous = { owned: wardrobe.owned, equipped: wardrobe.current.id };
  if (read() !== previous.equipped) return 'initial model: ' + read();

  wardrobe.syncFromWorld({xx: {wardrobe: {owned: ids, equipped: previous.equipped}}});
  try {
    for (const id of ids) {
      const button = document.querySelector('hero-wardrobe button[data-skin="' + id + '"]');
      if (!button?.offsetWidth) return 'button: ' + id;
      if (!wardrobe.select(id) || read() !== id || button.getAttribute('aria-pressed') !== 'true') {
        return 'model: ' + id + ' got ' + read();
      }
    }
  } finally {
    wardrobe.syncFromWorld({xx: {wardrobe: previous}});
  }
  return 'ok';
})()
