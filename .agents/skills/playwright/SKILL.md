---
name: playwright
description: >-
  Drive a real Chromium/Edge browser via Playwright to perform end-to-end QA,
  visual layout checks, responsive viewport overflow detection, console/network
  error auditing, and interactive smoke tests on web games and web apps.
  Activate when asked to test live pages, verify UI flows, inspect rendering
  issues, or run Playwright automation.
---

# Playwright Live Browser QA & Automation Skill

Use this skill to run real browser verification against live or local URLs using `playwright-core` with the installed system Microsoft Edge binary (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`), avoiding redundant Chromium downloads.

## Standard Procedure

1. **Verify Runtime**:
   - Check that `scripts/node_modules/playwright-core` is installed under `.agents/skills/playwright/scripts/`.
   - Launch Edge via `chromium.launch({ channel: 'msedge', headless: true })` (or explicit `executablePath`).
2. **Capture Telemetry on Every Run**:
   - Attach listeners for `page.on('console', ...)` (filter `error` & `warning`), `page.on('pageerror', ...)`, and `page.on('response', ...)` (capture HTTP status `>= 400`).
   - Measure initial load time, first render readiness, and approximate `requestAnimationFrame` FPS over 2–3 seconds.
3. **Test Both Viewports**:
   - **PC Desktop (`1440×900`)**: Test `/web.html` — check HUD overlap, canvas bounds, bottom skill bar, right nav rail, opening every main drawer (`修行 / 洞府 / 行囊 / 历练 / 设置 / 宗门 / 排行 / 典籍`), horizontal overflow (`scrollWidth > clientWidth`), and clickable element occlusion.
   - **Mobile Lightweight (`390×844`)**: Test `/` (`index.html`) — check safe-area bottom nav, card-mode battle layout, bag grid + bottom dock, tab switching, font readability, and zero horizontal scroll.
4. **Interactive Smoke Verification**:
   - Wait for `#moyu-loader` to disappear; handle guest entry if `#auth-overlay` is visible.
   - Exercise real clicks (never only static HTML checks), inspect computed bounding boxes (`getBoundingClientRect()`), and verify state transitions cleanly without uncaught exceptions.
5. **Report Format**:
   - Group findings by **P0 (Blocker/Crash/Error)**, **P1 (Layout Overlap / Broken Flow)**, and **P2 (Polish / Perf)** with exact URL, viewport, selector, console trace, and concrete fix recommendations.

## Reusable Helper Script
- Run [audit_game.mjs](./scripts/audit_game.mjs) via:
  `node .agents/skills/playwright/scripts/audit_game.mjs http://43.140.225.11`
