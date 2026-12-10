// Run inside the existing PC/mobile browser tests with the settings panel open.
(() => {
  const read = () => window.WebGLBigWorld ? WebGLBigWorld.getHeroState().skinId : WebGLInkStage.getHeroSkin();
  const ids = ['mist','lotus','sun','ember','bamboo'];
  const initial = read();
  for (const id of [...ids,initial]) {
    const el = document.querySelector('hero-wardrobe button[data-skin="'+id+'"]');
    if (!el || !el.offsetWidth || el.scrollWidth > el.clientWidth + 1) return 'button: '+id;
    el.click();
    if (read() !== id || localStorage.getItem('swordidle.hero-skin.v1') !== id ||
        el.getAttribute('aria-pressed') !== 'true') return 'model: '+id+' got '+read();
  }
  return 'ok';
})()
