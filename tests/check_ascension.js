// Exercise the actual game entry, both orders of the island route, and a free retreat.
(async () => {
  const $ = selector => document.querySelector(selector);
  const assert = (ok, msg) => { if (!ok) throw Error(msg); };
  const wait = async predicate => {
    const deadline = performance.now() + 12000;
    while (!predicate()) {
      if (performance.now() > deadline) throw Error('Timed out: ' + predicate);
      await new Promise(requestAnimationFrame);
    }
  };
  const sites = InkAscension.sites;
  assert(sites.length === 10 && new Set(sites.map(s => s.domain)).size === 10, 'expected ten domains');
  assert(sites.every((s,i) => InkAscension.resolve(i) === s && InkAscension.resolve(s.id) === s &&
    InkDomains.byId[s.domain] && Math.hypot(s.x, s.z) > 40), 'missing realm or urban terrace');
  const pc = !!$('#btn-warp-terrace');
  const open = pc ? $('#btn-warp-terrace') : $('[data-rl-act="terrace"]');
  assert(open, 'missing terrace entry');
  open.click();
  await wait(() => $('#ascension-field'));
  const engine = $('#ascension-field').dataset.engine;
  const eyes = [...document.querySelectorAll('.af-eye')];
  assert(eyes.length === 2, 'expected two seals');
  const next = $('[data-next]');
  for (const eye of pc ? eyes.reverse() : eyes) {
    const {left, right} = eye.getBoundingClientRect();
    assert(left >= 0 && right <= innerWidth, 'clipped seal');
    eye.click();
    await wait(() => !next.disabled);
    assert(eye.disabled, 'seal was not lit');
  }
  next.click();
  await wait(() => next.textContent.includes('试演') || next.textContent.includes('挑战'));
  next.click();
  await wait(() => TribulationTrial.isActive());
  assert(!$('.tt-exit').hidden && $('#trib-trial-modal').classList.contains('tt-in-field'), 'wrong trial mode');
  $('.tt-exit').click();
  await wait(() => !$('#ascension-field') && !TribulationTrial.isActive());
  assert($('#trib-trial-modal').hidden, 'trial did not close');
  return engine;
})()
