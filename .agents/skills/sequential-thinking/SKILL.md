---
name: sequential-thinking
description: >-
  Structured step-by-step sequential thinking framework for deep architectural
  audits, complex root-cause debugging, concurrency/state-sync verification,
  security/exploit analysis, and multi-stage optimization planning. Activate
  when analyzing intricate cross-file systems or high-uncertainty problems.
---

# Sequential Thinking — Structured Multi-Step Analysis Skill

Use this skill to decompose complex engineering problems into explicit, auditable reasoning steps before drawing conclusions or proposing code changes.

## Reasoning Protocol

1. **Explicit Numbered Thought Chain**:
   - Structure investigation as `Thought 1/N`, `Thought 2/N`, ...
   - Each thought must state: **Focus**, **Evidence Read (file + line)**, **Finding/Hypothesis**, and **Next Question**.
2. **Hypothesis -> Verification -> Revision**:
   - Never assume a bug or bottleneck exists from intuition alone. Form a concrete hypothesis, verify it directly in source code or logs, and explicitly record `[Confirmed]` or `[Revised / Falsified]`.
   - When evidence contradicts an earlier assumption, log a `[Revision of Thought k]` explaining what changed.
3. **Cross-Layer Invariant Checks**:
   - **State Sync**: Verify frontend optimistic state vs backend authoritative state (`server/app.py`, `server/xx_engine.py`, `server/sect_rank.py`, `frontend/web-world.js`, `frontend/sword-idle.js`).
   - **Concurrency & Persistence**: Check threading locks, atomic JSON writes, multi-session races, and offline catch-up consistency.
   - **Performance & Memory**: Audit render-loop allocations (`webgl-big-world.js`), DOM thrashing (`renderDrawer` / `renderAll`), and polling payload sizes.
   - **Exploit / Edge-Case Safety**: Check negative quantities, double-claim races, lock bypasses, and stale references.
4. **Prioritized Synthesis**:
   - Conclude with a crisp, ranked engineering plan (`P0 Critical`, `P1 High`, `P2 Medium`) listing exact file paths, line numbers, root cause, minimal safe fix, and verification criteria.
