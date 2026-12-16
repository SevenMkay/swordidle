import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = (process.argv[2] || 'http://43.140.225.11').replace(/\/$/, '');
const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];
const executablePath = EDGE_CANDIDATES.find((p) => fs.existsSync(p));

async function auditViewport(browser, label, pathUrl, viewport, isMobile) {
  const ctx = await browser.newContext({ viewport, isMobile, hasTouch: isMobile });
  const page = await ctx.newPage();
  const consoleErrors = [];
  const consoleWarns = [];
  const pageErrors = [];
  const failedReqs = [];

  page.on('console', (msg) => {
    const t = msg.type();
    if (t === 'error') consoleErrors.push(msg.text());
    else if (t === 'warning') consoleWarns.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err?.stack || err)));
  page.on('response', (res) => {
    if (res.status() >= 400) failedReqs.push({ status: res.status(), url: res.url() });
  });

  const t0 = Date.now();
  await page.goto(BASE + pathUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.waitForTimeout(3500);
  const loadMs = Date.now() - t0;

  // Handle guest login or cinema intro if present on a fresh session
  const authVisible = await page.evaluate(() => {
    const ov = document.querySelector('#auth-overlay');
    return Boolean(ov && !ov.hidden && getComputedStyle(ov).display !== 'none');
  });
  if (authVisible) {
    const freshBtn = await page.$('#btn-auth-fresh, [data-auth-guest], #btn-auth-guest');
    if (freshBtn) {
      await freshBtn.click().catch(() => {});
      await page.waitForTimeout(2500);
    }
  }

  // If cinema intro is active, check it exists cleanly then skip into playable state
  const cinemaRunning = await page.evaluate(() => Boolean(window.InkIntroCinema?.isPlaying?.()));
  if (cinemaRunning) {
    await page.click('#inc-skip-btn').catch(() => {});
    await page.waitForTimeout(800);
    await page.click('#inc-skip-btn').catch(() => {});
    await page.waitForTimeout(1600);
  }

  // Dismiss newbie guide if auto-popped so we can inspect HUD + drawers
  const guideAutoPopped = await page.evaluate(() => {
    const g1 = document.querySelector('#guide8-focus-overlay');
    const g2 = document.querySelector('#m-newbie-guide-ov');
    return {
      pcGuideVisible: Boolean(g1 && !g1.hidden),
      mobileGuideVisible: Boolean(g2 && !g2.hidden),
    };
  });
  await page.click('[data-g8f-act="later"], [data-mng-act="later"]').catch(() => {});
  await page.waitForTimeout(400);

  // Measure FPS over 1.5s & layout health
  const metrics = await page.evaluate(async () => {
    let frames = 0;
    const start = performance.now();
    await new Promise((resolve) => {
      function step(now) {
        frames++;
        if (now - start >= 1500) resolve();
        else requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
    const fps = Math.round((frames / ((performance.now() - start) / 1000)) * 10) / 10;
    const docEl = document.documentElement;
    const horizOverflowPx = Math.max(0, docEl.scrollWidth - docEl.clientWidth);
    const bodyOverflowPx = Math.max(0, document.body.scrollWidth - window.innerWidth);
    const canvas = document.querySelector('canvas');
    const canvasRect = canvas ? canvas.getBoundingClientRect().toJSON() : null;
    const loaderHidden = (() => {
      const l = document.querySelector('#moyu-loader');
      return !l || l.hidden || getComputedStyle(l).display === 'none' || getComputedStyle(l).opacity === '0';
    })();
    return {
      title: document.title,
      fps,
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
      horizOverflowPx,
      bodyOverflowPx,
      canvasRect,
      loaderHidden,
      domNodes: document.querySelectorAll('*').length,
      hasInkWiki: Boolean(window.InkWiki),
      hasInkIntroCinema: Boolean(window.InkIntroCinema),
      cinemaVer: window.InkIntroCinema?.__ver || null,
      worldReady: typeof window.WebGLBigWorld?.isReady === 'function' ? Boolean(window.WebGLBigWorld.isReady()) : null,
    };
  });

  // Smoke-click major navigation tabs / drawers & check for errors or overflow
  const tabResults = [];
  const selectors = isMobile
    ? [
        { name: '修行', sel: '.nav-item[data-tab="cultivate"]' },
        { name: '洞府', sel: '.nav-item[data-tab="dongfu"]' },
        { name: '行囊', sel: '.nav-item[data-tab="bag"]' },
        { name: '历练', sel: '.nav-item[data-tab="adventure"]' },
        { name: '设置', sel: '#btn-open-settings' },
      ]
    : [
        { name: '修行', sel: '.web-drawer-tab[data-drawer="cultivate"]' },
        { name: '洞府', sel: '.web-drawer-tab[data-drawer="dongfu"]' },
        { name: '行囊', sel: '.web-drawer-tab[data-drawer="bag"]' },
        { name: '历练', sel: '.web-drawer-tab[data-drawer="adventure"]' },
        { name: '宗门', sel: '.web-drawer-tab[data-drawer="sect"]' },
        { name: '排行', sel: '.web-drawer-tab[data-drawer="rank"]' },
        { name: '设置', sel: '.web-drawer-tab[data-drawer="settings"]' },
        { name: '百科', sel: 'button.web-drawer-tab:has-text("百科"), #btn-pc-wiki' },
      ];

  for (const item of selectors) {
    const errBefore = pageErrors.length + consoleErrors.length;
    const el = await page.$(item.sel);
    if (!el) {
      tabResults.push({ name: item.name, found: false });
      continue;
    }
    await el.click().catch(() => {});
    await page.waitForTimeout(450);
    const check = await page.evaluate((sel) => {
      const dr = document.querySelector('#web-drawer, #ink-wiki-overlay');
      const overflow = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const activeTextLen = (document.querySelector('#web-drawer-body, .tab-pane.is-active, #ink-wiki-body')?.innerText || '').trim().length;
      return { overflow, activeTextLen, selector: sel };
    }, item.sel);
    tabResults.push({
      name: item.name,
      found: true,
      newErrors: (pageErrors.length + consoleErrors.length) - errBefore,
      ...check,
    });
    if (item.name === '典籍') {
      await page.click('#wk-close-btn').catch(() => {});
      await page.waitForTimeout(200);
    }
  }

  await ctx.close();
  return {
    label,
    url: BASE + pathUrl,
    loadMs,
    authVisible,
    cinemaRunning,
    guideAutoPopped,
    metrics,
    tabResults,
    pageErrors,
    consoleErrors,
    consoleWarnCount: consoleWarns.length,
    failedReqs,
  };
}

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});

try {
  const pc = await auditViewport(browser, 'PC_1440x900', '/web.html', { width: 1440, height: 900 }, false);
  const mobile = await auditViewport(browser, 'Mobile_390x844', '/?mode=mobile', { width: 390, height: 844 }, true);
  console.log(JSON.stringify({ pc, mobile }, null, 2));
} finally {
  await browser.close();
}
