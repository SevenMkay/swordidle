// Both clients expose these controls through the settings page.
(() => {
  const sky = window.InkWeather;
  if (!sky) return 'missing InkWeather';
  const weather = document.querySelector('[data-sky="weather"]');
  const style = document.querySelector('[data-sky="style"]');
  if (weather?.options.length !== 14 || style?.options.length !== 5) return 'weather/style option count';
  const old = sky.get();
  for (const [el, value] of [[weather, 'snow'], [style, 'jade']]) {
    el.value = value;
    el.dispatchEvent(new Event('change', {bubbles:true}));
  }
  const saved = JSON.parse(localStorage.getItem('swordidle.weather.v1'));
  if (saved?.weather !== 'snow' || saved.style !== 'jade') return 'weather settings were not saved';
  sky.set({weather:'unknown',style:'__proto__',intensity:2,wind:-4});
  const state = sky.get();
  if (state.weather !== 'snow' || state.style !== 'jade' || state.intensity !== 1 || state.wind !== -1.5) return 'invalid configuration accepted';
  sky.set(old, true);
  weather.value=old.weather;
  style.value=old.style;
  return 'ok';
})()
